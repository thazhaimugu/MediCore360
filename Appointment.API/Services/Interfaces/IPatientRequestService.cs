using Appointment.API.DTOs;
using Appointment.API.Enums;

namespace Appointment.API.Services.Interfaces;

public interface IPatientRequestService
{
    Task<IEnumerable<PatientRequestResponse>> GetAllAsync(int? patientId = null, PatientRequestStatus? status = null, string? specialization = null);
    Task<IEnumerable<PatientRequestResponse>> GetByDoctorAsync(int doctorId, PatientRequestStatus? status = null);
    Task<PatientRequestResponse> GetByIdAsync(int id);
    Task<PatientRequestResponse> CreateAsync(int patientId, CreatePatientRequestRequest request);
    Task<PatientRequestResponse> AssignAsync(int id, AssignPatientRequestRequest request);
    Task<PatientRequestResponse> CancelAsync(int id, CancelPatientRequestRequest request);
    Task<PatientRequestResponse> RespondAsync(int id, int doctorId, DoctorRespondRequest request);
}
