using Appointment.API.DTOs;
using Appointment.API.Enums;
using Appointment.API.Models;
using Appointment.API.Repositories.Interfaces;
using Appointment.API.Services.Interfaces;
using Shared.CL.Exceptions;

namespace Appointment.API.Services;

public class PatientRequestService : IPatientRequestService
{
    private readonly IPatientRequestRepository _patientRequestRepository;
    private readonly IAppointmentNotifier _notifier;

    public PatientRequestService(
        IPatientRequestRepository patientRequestRepository,
        IAppointmentNotifier notifier)
    {
        _patientRequestRepository = patientRequestRepository;
        _notifier = notifier;
    }

    public async Task<IEnumerable<PatientRequestResponse>> GetAllAsync(
        int? patientId = null,
        PatientRequestStatus? status = null,
        string? specialization = null)
    {
        IEnumerable<PatientRequest> requests = await _patientRequestRepository.GetAllAsync(patientId, status, specialization);
        return requests.Select(ToResponse);
    }

    public async Task<IEnumerable<PatientRequestResponse>> GetByDoctorAsync(int doctorId, PatientRequestStatus? status = null)
    {
        IEnumerable<PatientRequest> requests = await _patientRequestRepository.GetByAssignedDoctorAsync(doctorId, status);
        return requests.Select(ToResponse);
    }

    public async Task<PatientRequestResponse> GetByIdAsync(int id)
    {
        PatientRequest? request = await _patientRequestRepository.GetByIdAsync(id);
        if (request is null)
        {
            throw new NotFoundException("PatientRequest", id);
        }
        return ToResponse(request);
    }

    public async Task<PatientRequestResponse> CreateAsync(int patientId, CreatePatientRequestRequest request)
    {
        PatientRequest patientRequest = new PatientRequest
        {
            PatientId = patientId,
            ProblemDescription = request.ProblemDescription,
            PreferredSpecialization = request.PreferredSpecialization,
            Status = PatientRequestStatus.Pending
        };

        PatientRequest created = await _patientRequestRepository.CreateAsync(patientRequest);
        return ToResponse(created);
    }

    public async Task<PatientRequestResponse> AssignAsync(int id, AssignPatientRequestRequest request)
    {
        PatientRequest? existing = await _patientRequestRepository.GetByIdAsync(id);
        if (existing is null)
        {
            throw new NotFoundException("PatientRequest", id);
        }

        if (existing.Status == PatientRequestStatus.Cancelled)
        {
            throw new DomainException("Status", "Cannot assign a cancelled request.");
        }

        if (existing.Status == PatientRequestStatus.Completed)
        {
            throw new DomainException("Status", "Cannot assign a completed request.");
        }

        existing.AssignedDoctorId = request.AssignedDoctorId;
        existing.AppointmentId = request.AppointmentId;
        existing.ReceptionistNotes = request.ReceptionistNotes;
        existing.Status = PatientRequestStatus.Assigned;

        PatientRequest updated = await _patientRequestRepository.UpdateAsync(existing);

        if (updated.AssignedDoctorId.HasValue)
        {
            await _notifier.NotifyRequestAssignedAsync(updated.PatientId, updated.AssignedDoctorId.Value, updated.PatientRequestId);
        }

        return ToResponse(updated);
    }

    public async Task<PatientRequestResponse> CancelAsync(int id, CancelPatientRequestRequest request)
    {
        PatientRequest? existing = await _patientRequestRepository.GetByIdAsync(id);
        if (existing is null)
        {
            throw new NotFoundException("PatientRequest", id);
        }

        if (existing.Status == PatientRequestStatus.Completed)
        {
            throw new DomainException("Status", "Cannot cancel a completed request.");
        }

        if (existing.Status == PatientRequestStatus.Cancelled)
        {
            throw new DomainException("Status", "Request is already cancelled.");
        }

        existing.Status = PatientRequestStatus.Cancelled;
        if (!string.IsNullOrWhiteSpace(request.Notes))
        {
            existing.ReceptionistNotes = request.Notes;
        }

        PatientRequest updated = await _patientRequestRepository.UpdateAsync(existing);
        return ToResponse(updated);
    }

    public async Task<PatientRequestResponse> RespondAsync(int id, int doctorId, DoctorRespondRequest request)
    {
        PatientRequest? existing = await _patientRequestRepository.GetByIdAsync(id);
        if (existing is null)
        {
            throw new NotFoundException("PatientRequest", id);
        }

        if (existing.AssignedDoctorId != doctorId)
        {
            throw new DomainException("DoctorId", "You are not assigned to this patient request.");
        }

        if (existing.Status == PatientRequestStatus.Cancelled)
        {
            throw new DomainException("Status", "Cannot respond to a cancelled request.");
        }

        if (existing.Status == PatientRequestStatus.Completed)
        {
            throw new DomainException("Status", "Request is already completed.");
        }

        existing.DoctorNotes = request.DoctorNotes;

        if (request.MarkAsCompleted)
        {
            existing.Status = PatientRequestStatus.Completed;
        }

        PatientRequest updated = await _patientRequestRepository.UpdateAsync(existing);

        await _notifier.NotifyRequestRespondedAsync(updated.PatientId, updated.PatientRequestId, request.MarkAsCompleted);

        return ToResponse(updated);
    }

    private static PatientRequestResponse ToResponse(PatientRequest r)
    {
        return new PatientRequestResponse
        {
            PatientRequestId = r.PatientRequestId,
            PatientId = r.PatientId,
            ProblemDescription = r.ProblemDescription,
            PreferredSpecialization = r.PreferredSpecialization,
            Status = r.Status,
            AssignedDoctorId = r.AssignedDoctorId,
            AppointmentId = r.AppointmentId,
            ReceptionistNotes = r.ReceptionistNotes,
            DoctorNotes = r.DoctorNotes,
            CreatedAtUtc = r.CreatedAtUtc
        };
    }
}
