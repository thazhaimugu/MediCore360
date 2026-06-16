using Appointment.API.DTOs;
using Appointment.API.Enums;
using Appointment.API.Repositories.Interfaces;
using Appointment.API.Services.Interfaces;
using Shared.CL.Exceptions;
using AppointmentModel = Appointment.API.Models.Appointment;

namespace Appointment.API.Services;

public class AppointmentService : IAppointmentService
{
    private readonly IAppointmentRepository _appointmentRepository;
    private readonly IDoctorAvailabilityRepository _availabilityRepository;
    private readonly IAppointmentNotifier _notifier;

    public AppointmentService(
        IAppointmentRepository appointmentRepository,
        IDoctorAvailabilityRepository availabilityRepository,
        IAppointmentNotifier notifier)
    {
        _appointmentRepository = appointmentRepository;
        _availabilityRepository = availabilityRepository;
        _notifier = notifier;
    }

    public async Task<IEnumerable<AppointmentResponse>> GetAllAsync(
        int? patientId = null,
        int? doctorId = null,
        AppointmentStatus? status = null,
        DateTime? dateFrom = null,
        DateTime? dateTo = null)
    {
        if (dateFrom.HasValue && dateTo.HasValue && dateFrom > dateTo)
        {
            throw new DomainException("dateFrom", "Start date must be before or equal to end date.");
        }

        IEnumerable<AppointmentModel> appointments = await _appointmentRepository.GetAllAsync(patientId, doctorId, status, dateFrom, dateTo);
        return appointments.Select(ToResponse);
    }

    public async Task<AppointmentResponse> GetByIdAsync(int id)
    {
        AppointmentModel? appointment = await _appointmentRepository.GetByIdAsync(id);
        if (appointment is null)
        {
            throw new NotFoundException("Appointment", id);
        }

        return ToResponse(appointment);
    }

    public async Task<AppointmentResponse> CreateAsync(CreateAppointmentRequest request)
    {
        if (request.Date.Date < DateTime.UtcNow.Date)
        {
            throw new DomainException("Date", "Appointment date cannot be in the past.");
        }

        if (request.DoctorAvailabilityId.HasValue)
        {
            Models.DoctorAvailability? availability = await _availabilityRepository.GetByIdAsync(request.DoctorAvailabilityId.Value);
            if (availability is null)
            {
                throw new NotFoundException("DoctorAvailability", request.DoctorAvailabilityId.Value);
            }

            if (availability.DoctorId != request.DoctorId)
            {
                throw new DomainException("DoctorAvailabilityId", "Availability slot does not belong to the specified doctor.");
            }

            if (!availability.IsActive || availability.BookedSlots >= availability.TotalSlots)
            {
                throw new DomainException("DoctorAvailabilityId", "No available slots remaining for this schedule.");
            }

            IEnumerable<TimeSpan> bookedTimes = await _appointmentRepository.GetBookedTimesAsync(request.DoctorId, request.Date);
            if (bookedTimes.Contains(request.Time))
            {
                throw new DomainException("Time", $"Doctor already has an appointment at {request.Time:hh\\:mm} on {request.Date:yyyy-MM-dd}.");
            }

            await _availabilityRepository.IncrementBookedSlotsAsync(request.DoctorAvailabilityId.Value);
        }
        else
        {
            IEnumerable<TimeSpan> bookedTimes = await _appointmentRepository.GetBookedTimesAsync(request.DoctorId, request.Date);
            if (bookedTimes.Contains(request.Time))
            {
                throw new DomainException("Time", $"Doctor already has an appointment at {request.Time:hh\\:mm} on {request.Date:yyyy-MM-dd}.");
            }
        }

        AppointmentModel appointment = new AppointmentModel
        {
            PatientId = request.PatientId,
            DoctorId = request.DoctorId,
            DoctorAvailabilityId = request.DoctorAvailabilityId,
            Date = request.Date,
            Time = request.Time,
            Status = AppointmentStatus.Scheduled
        };

        AppointmentModel created = await _appointmentRepository.CreateAsync(appointment);

        await _notifier.NotifyScheduledAsync(created);

        return ToResponse(created);
    }

    public async Task<AppointmentResponse> CancelAsync(int id, CancelAppointmentRequest request)
    {
        AppointmentModel? existing = await _appointmentRepository.GetByIdAsync(id);
        if (existing is null)
        {
            throw new NotFoundException("Appointment", id);
        }

        if (existing.Status == AppointmentStatus.Cancelled)
        {
            throw new DomainException("Status", "Appointment is already cancelled.");
        }

        if (existing.Status == AppointmentStatus.Completed)
        {
            throw new DomainException("Status", "Cannot cancel a completed appointment.");
        }

        existing.Status = AppointmentStatus.Cancelled;
        existing.CancellationReason = request.CancellationReason;

        if (existing.DoctorAvailabilityId.HasValue)
        {
            await _availabilityRepository.DecrementBookedSlotsAsync(existing.DoctorAvailabilityId.Value);
        }

        AppointmentModel updated = await _appointmentRepository.UpdateAsync(existing);

        await _notifier.NotifyCancelledAsync(updated);

        return ToResponse(updated);
    }

    public async Task<AppointmentResponse> RescheduleAsync(int id, RescheduleAppointmentRequest request)
    {
        AppointmentModel? existing = await _appointmentRepository.GetByIdAsync(id)
            ?? throw new NotFoundException("Appointment", id);

        if (existing.Status != AppointmentStatus.Scheduled
            && existing.Status != AppointmentStatus.Confirmed
            && existing.Status != AppointmentStatus.Rescheduled)
        {
            throw new DomainException("Status", "Only Scheduled, Confirmed or Rescheduled appointments can be rescheduled.");
        }

        if (request.NewDate.Date < DateTime.UtcNow.Date)
            throw new DomainException("NewDate", "New appointment date cannot be in the past.");


        bool sameDateAndTime = existing.Date.Date == request.NewDate.Date && existing.Time == request.NewTime;
        if (!sameDateAndTime)
        {
            IEnumerable<TimeSpan> bookedTimes = await _appointmentRepository.GetBookedTimesAsync(existing.DoctorId, request.NewDate);
            if (bookedTimes.Contains(request.NewTime))
                throw new DomainException("NewTime", $"Doctor already has an appointment at {request.NewTime:hh\\:mm} on {request.NewDate:yyyy-MM-dd}.");
        }

        existing.Date = request.NewDate;
        existing.Time = request.NewTime;
        existing.Status = AppointmentStatus.Rescheduled;

        AppointmentModel updated = await _appointmentRepository.UpdateAsync(existing);

        await _notifier.NotifyScheduledAsync(updated);

        return ToResponse(updated);
    }

    public async Task<AppointmentResponse> CompleteAsync(int id, int doctorId)
    {
        AppointmentModel? existing = await _appointmentRepository.GetByIdAsync(id);
        if (existing is null)
        {
            throw new NotFoundException("Appointment", id);
        }

        if (existing.DoctorId != doctorId)
        {
            throw new DomainException("DoctorId", "You are not assigned to this appointment.");
        }

        if (existing.Status == AppointmentStatus.Completed)
        {
            throw new DomainException("Status", "Appointment is already completed.");
        }

        if (existing.Status == AppointmentStatus.Cancelled)
        {
            throw new DomainException("Status", "Cannot complete a cancelled appointment.");
        }

        existing.Status = AppointmentStatus.Completed;
        AppointmentModel updated = await _appointmentRepository.UpdateAsync(existing);
        return ToResponse(updated);
    }

    private static AppointmentResponse ToResponse(AppointmentModel a)
    {
        return new AppointmentResponse
        {
            AppointmentId = a.AppointmentId,
            PatientId = a.PatientId,
            DoctorId = a.DoctorId,
            Date = a.Date,
            Time = a.Time,
            Status = a.Status,
            CancellationReason = a.CancellationReason
        };
    }
}
