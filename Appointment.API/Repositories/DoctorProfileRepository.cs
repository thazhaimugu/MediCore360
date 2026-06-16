using Appointment.API.Data;
using Appointment.API.Models;
using Appointment.API.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Appointment.API.Repositories;

public class DoctorProfileRepository : IDoctorProfileRepository
{
    private readonly AppointmentDbContext _context;

    public DoctorProfileRepository(AppointmentDbContext context)
    {
        _context = context;
    }

    public async Task<IEnumerable<DoctorProfile>> GetAllAsync(string? specialization = null)
    {
        IQueryable<DoctorProfile> query = _context.DoctorProfiles.AsNoTracking();

        if (!string.IsNullOrWhiteSpace(specialization))
        {
            query = query.Where(p => p.Specialization.Contains(specialization));
        }

        return await query.OrderBy(p => p.Name).ToListAsync();
    }

    public async Task<DoctorProfile?> GetByIdAsync(int doctorId)
    {
        return await _context.DoctorProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.DoctorId == doctorId);
    }

    public async Task<DoctorProfile?> GetByUserIdAsync(int userId)
    {
        return await _context.DoctorProfiles.AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == userId);
    }

    public async Task<DoctorProfile> CreateAsync(DoctorProfile profile)
    {
        _context.DoctorProfiles.Add(profile);
        await _context.SaveChangesAsync();
        return profile;
    }

    public async Task<DoctorProfile> UpdateAsync(DoctorProfile profile)
    {
        _context.DoctorProfiles.Update(profile);
        await _context.SaveChangesAsync();
        return profile;
    }

    public async Task<bool> SoftDeleteAsync(int doctorId)
    {
        DoctorProfile? profile = await _context.DoctorProfiles
            .FirstOrDefaultAsync(p => p.DoctorId == doctorId);

        if (profile is null)
        {
            return false;
        }

        profile.IsDeleted = true;
        await _context.SaveChangesAsync();
        return true;
    }
}
