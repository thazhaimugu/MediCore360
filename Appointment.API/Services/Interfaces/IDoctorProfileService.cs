using Appointment.API.DTOs;

namespace Appointment.API.Services.Interfaces;

public interface IDoctorProfileService
{
    Task<IEnumerable<DoctorProfileResponse>> GetAllAsync(string? specialization = null);
    Task<DoctorProfileResponse> GetByIdAsync(int doctorId);

    Task<DoctorProfileResponse?> GetMyProfileAsync(int userId);
    Task<DoctorProfileResponse> UpsertMyProfileAsync(int userId, UpdateDoctorProfileRequest request);
}
