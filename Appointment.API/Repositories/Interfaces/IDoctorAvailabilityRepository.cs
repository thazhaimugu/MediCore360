using Appointment.API.Models;

namespace Appointment.API.Repositories.Interfaces;

public interface IDoctorAvailabilityRepository
{
    Task<IEnumerable<DoctorAvailability>> GetAllAsync(int? doctorId = null, DateTime? dateFrom = null, DateTime? dateTo = null, bool? activeOnly = null);
    Task<DoctorAvailability?> GetByIdAsync(int id);
    Task<DoctorAvailability?> GetByDoctorAndDateAsync(int doctorId, DateTime date);
    Task<DoctorAvailability> CreateAsync(DoctorAvailability availability);
    Task<DoctorAvailability> UpdateAsync(DoctorAvailability availability);
    Task<bool> IncrementBookedSlotsAsync(int id);
    Task<bool> DecrementBookedSlotsAsync(int id);
    Task<bool> SoftDeleteAsync(int id);
}
