using Appointment.API.DTOs;

namespace Appointment.API.Services.Interfaces;

public interface IDoctorAvailabilityService
{
    Task<IEnumerable<DoctorAvailabilityResponse>> GetAllAsync(int? doctorId = null, DateTime? dateFrom = null, DateTime? dateTo = null, bool? activeOnly = null);
    Task<DoctorAvailabilityResponse> CreateAsync(int doctorId, CreateDoctorAvailabilityRequest request);
    Task<DoctorAvailabilityResponse> UpdateAsync(int id, UpdateDoctorAvailabilityRequest request, int? callerDoctorId = null);
    Task DeleteAsync(int id, int? callerDoctorId = null);
    Task<IEnumerable<AvailableSlotResponse>> GetAvailableSlotsAsync(int doctorId, DateTime date);
}
