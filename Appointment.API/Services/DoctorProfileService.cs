using Appointment.API.DTOs;
using Appointment.API.Models;
using Appointment.API.Repositories.Interfaces;
using Appointment.API.Services.Interfaces;
using Shared.CL.Exceptions;

namespace Appointment.API.Services;

public class DoctorProfileService : IDoctorProfileService
{
    private readonly IDoctorProfileRepository _repo;

    public DoctorProfileService(IDoctorProfileRepository repo)
    {
        _repo = repo;
    }

    public async Task<IEnumerable<DoctorProfileResponse>> GetAllAsync(string? specialization = null)
    {
        IEnumerable<DoctorProfile> profiles = await _repo.GetAllAsync(specialization);
        return profiles.Select(ToResponse);
    }

    public async Task<DoctorProfileResponse> GetByIdAsync(int doctorId)
    {
        DoctorProfile? profile = await _repo.GetByIdAsync(doctorId);
        if (profile is null)
        {
            throw new NotFoundException("DoctorProfile", doctorId);
        }
        return ToResponse(profile);
    }

    public async Task<DoctorProfileResponse?> GetMyProfileAsync(int userId)
    {
        DoctorProfile? profile = await _repo.GetByUserIdAsync(userId);
        if (profile is null)
        {
            return null;
        }
        return ToResponse(profile);
    }

    public async Task<DoctorProfileResponse> UpsertMyProfileAsync(int userId, UpdateDoctorProfileRequest request)
    {
        DoctorProfile? existing = await _repo.GetByUserIdAsync(userId);

        if (existing is null)
        {
            DoctorProfile profile = new DoctorProfile
            {
                UserId = userId,
                Name = request.Name,
                Specialization = request.Specialization,
                Qualifications = request.Qualifications,
                ExperienceYears = request.ExperienceYears,
                Bio = request.Bio,
                ContactInfo = request.ContactInfo
            };
            DoctorProfile created = await _repo.CreateAsync(profile);
            return ToResponse(created);
        }

        existing.Name = request.Name;
        existing.Specialization = request.Specialization;
        existing.Qualifications = request.Qualifications;
        existing.ExperienceYears = request.ExperienceYears;
        existing.Bio = request.Bio;
        existing.ContactInfo = request.ContactInfo;

        DoctorProfile updated = await _repo.UpdateAsync(existing);
        return ToResponse(updated);
    }

    private static DoctorProfileResponse ToResponse(DoctorProfile p)
    {
        return new DoctorProfileResponse
        {
            DoctorId = p.DoctorId,
            UserId = p.UserId,
            Name = p.Name,
            Specialization = p.Specialization,
            Qualifications = p.Qualifications,
            ExperienceYears = p.ExperienceYears,
            Bio = p.Bio,
            ContactInfo = p.ContactInfo
        };
    }
}
