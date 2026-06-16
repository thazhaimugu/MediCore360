using Prescription.API.DTOs;
using Prescription.API.Enums;

namespace Prescription.API.Services.Interfaces;

public interface IPrescriptionService
{
    Task<IEnumerable<PrescriptionResponse>> GetAllAsync(int? patientId, int? doctorId, PrescriptionStatus? status);
    Task<PrescriptionResponse> GetByIdAsync(int id);
    Task<PrescriptionResponse> CreateAsync(CreatePrescriptionRequest request);
    Task<PrescriptionResponse> CancelAsync(int id);
    Task<PrescriptionResponse> RenewAsync(int id, RenewPrescriptionRequest request);
}
