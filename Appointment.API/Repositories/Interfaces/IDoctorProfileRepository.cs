using Appointment.API.Models;

namespace Appointment.API.Repositories.Interfaces;

public interface IDoctorProfileRepository
{
    Task<IEnumerable<DoctorProfile>> GetAllAsync(string? specialization = null);
    Task<DoctorProfile?> GetByIdAsync(int doctorId);
    Task<DoctorProfile?> GetByUserIdAsync(int userId);
    Task<DoctorProfile> CreateAsync(DoctorProfile profile);
    Task<DoctorProfile> UpdateAsync(DoctorProfile profile);
    Task<bool> SoftDeleteAsync(int doctorId);
}
