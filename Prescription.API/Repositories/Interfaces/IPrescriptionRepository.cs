using Prescription.API.Enums;

namespace Prescription.API.Repositories.Interfaces;

public interface IPrescriptionRepository
{
    Task<IEnumerable<Models.Prescription>> GetAllAsync(int? patientId, int? doctorId, PrescriptionStatus? status);
    Task<Models.Prescription?> GetByIdAsync(int id);
    Task<Models.Prescription> AddAsync(Models.Prescription prescription);
    Task<Models.Prescription> UpdateAsync(Models.Prescription prescription);
    Task SoftDeleteAsync(int id);
}
