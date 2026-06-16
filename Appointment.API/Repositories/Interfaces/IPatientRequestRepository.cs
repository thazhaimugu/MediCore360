using Appointment.API.Enums;
using Appointment.API.Models;

namespace Appointment.API.Repositories.Interfaces;

public interface IPatientRequestRepository
{
    Task<IEnumerable<PatientRequest>> GetAllAsync(int? patientId = null, PatientRequestStatus? status = null, string? specialization = null);
    Task<IEnumerable<PatientRequest>> GetByAssignedDoctorAsync(int doctorId, PatientRequestStatus? status = null);
    Task<PatientRequest?> GetByIdAsync(int id);
    Task<PatientRequest> CreateAsync(PatientRequest request);
    Task<PatientRequest> UpdateAsync(PatientRequest request);
    Task<bool> SoftDeleteAsync(int id);
}
