using Appointment.API.DTOs;
using Appointment.API.Models;
using Appointment.API.Repositories.Interfaces;
using Appointment.API.Services.Interfaces;
using Shared.CL.Exceptions;

namespace Appointment.API.Services;

public class DoctorAvailabilityService : IDoctorAvailabilityService
{
    private readonly IDoctorAvailabilityRepository _availabilityRepository;
    private readonly IAppointmentRepository _appointmentRepository;

    public DoctorAvailabilityService(
        IDoctorAvailabilityRepository availabilityRepository,
        IAppointmentRepository appointmentRepository)
    {
        _availabilityRepository = availabilityRepository;
        _appointmentRepository = appointmentRepository;
    }

    public async Task<IEnumerable<DoctorAvailabilityResponse>> GetAllAsync(
        int? doctorId = null,
        DateTime? dateFrom = null,
        DateTime? dateTo = null,
        bool? activeOnly = null)
    {
        if (dateFrom.HasValue && dateTo.HasValue && dateFrom > dateTo)
        {
            throw new DomainException("dateFrom", "Start date must be before or equal to end date.");
        }

        IEnumerable<DoctorAvailability> availabilities = await _availabilityRepository.GetAllAsync(doctorId, dateFrom, dateTo, activeOnly);
        return availabilities.Select(ToResponse);
    }

    public async Task<DoctorAvailabilityResponse> CreateAsync(int doctorId, CreateDoctorAvailabilityRequest request)
    {
        if (request.AvailableDate.Date < DateTime.UtcNow.Date)
        {
            throw new DomainException("AvailableDate", "Availability date cannot be in the past.");
        }

        if (request.StartTime >= request.EndTime)
        {
            throw new DomainException("StartTime", "Start time must be before end time.");
        }

        int slotCount = (int)((request.EndTime - request.StartTime).TotalMinutes / request.SlotDurationMinutes);
        if (slotCount < 1)
        {
            throw new DomainException("SlotDurationMinutes", "Slot duration produces zero slots for the given start/end time range.");
        }

        DoctorAvailability availability = new DoctorAvailability
        {
            DoctorId = doctorId,
            AvailableDate = request.AvailableDate.Date,
            StartTime = request.StartTime,
            EndTime = request.EndTime,
            SlotDurationMinutes = request.SlotDurationMinutes,
            TotalSlots = slotCount,
            BookedSlots = 0,
            IsActive = true
        };

        DoctorAvailability created = await _availabilityRepository.CreateAsync(availability);
        return ToResponse(created);
    }

    public async Task<DoctorAvailabilityResponse> UpdateAsync(int id, UpdateDoctorAvailabilityRequest request, int? callerDoctorId = null)
    {
        DoctorAvailability? existing = await _availabilityRepository.GetByIdAsync(id);
        if (existing is null)
        {
            throw new NotFoundException("DoctorAvailability", id);
        }

        if (callerDoctorId.HasValue && existing.DoctorId != callerDoctorId.Value)
        {
            throw new UnauthorizedAccessException("You can only modify your own availability slots.");
        }

        if (request.StartTime >= request.EndTime)
        {
            throw new DomainException("StartTime", "Start time must be before end time.");
        }

        int slotCount = (int)((request.EndTime - request.StartTime).TotalMinutes / request.SlotDurationMinutes);
        if (slotCount < 1)
        {
            throw new DomainException("SlotDurationMinutes", "Slot duration produces zero slots for the given start/end time range.");
        }

        if (slotCount < existing.BookedSlots)
        {
            throw new DomainException(
                "SlotDurationMinutes",
                $"New slot configuration produces only {slotCount} slots but {existing.BookedSlots} are already booked.");
        }

        existing.AvailableDate = request.AvailableDate.Date;
        existing.StartTime = request.StartTime;
        existing.EndTime = request.EndTime;
        existing.SlotDurationMinutes = request.SlotDurationMinutes;
        existing.TotalSlots = slotCount;
        existing.IsActive = request.IsActive;

        DoctorAvailability updated = await _availabilityRepository.UpdateAsync(existing);
        return ToResponse(updated);
    }

    public async Task DeleteAsync(int id, int? callerDoctorId = null)
    {
        DoctorAvailability? existing = await _availabilityRepository.GetByIdAsync(id);
        if (existing is null)
        {
            throw new NotFoundException("DoctorAvailability", id);
        }

        if (callerDoctorId.HasValue && existing.DoctorId != callerDoctorId.Value)
        {
            throw new UnauthorizedAccessException("You can only delete your own availability slots.");
        }

        if (existing.BookedSlots > 0)
        {
            throw new DomainException(
                "BookedSlots",
                $"Cannot delete a schedule with {existing.BookedSlots} booked appointment(s). "
                + "Set IsActive = false via PUT to stop new bookings instead.");
        }

        await _availabilityRepository.SoftDeleteAsync(id);
    }

    public async Task<IEnumerable<AvailableSlotResponse>> GetAvailableSlotsAsync(int doctorId, DateTime date)
    {
        DoctorAvailability? availability = await _availabilityRepository.GetByDoctorAndDateAsync(doctorId, date);
        if (availability is null)
        {
            throw new NotFoundException($"No active availability found for Doctor {doctorId} on {date:yyyy-MM-dd}.");
        }

        IEnumerable<TimeSpan> bookedTimesEnumerable = await _appointmentRepository.GetBookedTimesAsync(doctorId, date);
        HashSet<TimeSpan> bookedTimes = bookedTimesEnumerable.ToHashSet();

        List<AvailableSlotResponse> slots = new List<AvailableSlotResponse>();
        TimeSpan slotTime = availability.StartTime;
        while (slotTime < availability.EndTime)
        {
            slots.Add(new AvailableSlotResponse
            {
                Time = slotTime,
                IsBooked = bookedTimes.Contains(slotTime)
            });
            slotTime = slotTime.Add(TimeSpan.FromMinutes(availability.SlotDurationMinutes));
        }

        return slots;
    }

    private static DoctorAvailabilityResponse ToResponse(DoctorAvailability a)
    {
        return new DoctorAvailabilityResponse
        {
            DoctorAvailabilityId = a.DoctorAvailabilityId,
            DoctorId = a.DoctorId,
            AvailableDate = a.AvailableDate,
            StartTime = a.StartTime,
            EndTime = a.EndTime,
            SlotDurationMinutes = a.SlotDurationMinutes,
            TotalSlots = a.TotalSlots,
            BookedSlots = a.BookedSlots,
            AvailableSlots = a.TotalSlots - a.BookedSlots,
            IsActive = a.IsActive
        };
    }
}
