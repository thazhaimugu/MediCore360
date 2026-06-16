using Appointment.API.Data;
using Appointment.API.Enums;
using Appointment.API.Models;
using Appointment.API.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Appointment.API.Repositories;

public class PatientRequestRepository : IPatientRequestRepository
{
    private readonly AppointmentDbContext _context;

    public PatientRequestRepository(AppointmentDbContext context)
    {
        _context = context;
    }

    public async Task<IEnumerable<PatientRequest>> GetAllAsync(
        int? patientId = null,
        PatientRequestStatus? status = null,
        string? specialization = null)
    {
        IQueryable<PatientRequest> query = _context.PatientRequests.AsNoTracking();

        if (patientId.HasValue)
        {
            query = query.Where(r => r.PatientId == patientId.Value);
        }

        if (status.HasValue)
        {
            query = query.Where(r => r.Status == status.Value);
        }

        if (!string.IsNullOrWhiteSpace(specialization))
        {
            query = query.Where(r => r.PreferredSpecialization != null
                && r.PreferredSpecialization.Contains(specialization));
        }

        return await query.OrderByDescending(r => r.CreatedAtUtc).ToListAsync();
    }

    public async Task<IEnumerable<PatientRequest>> GetByAssignedDoctorAsync(int doctorId, PatientRequestStatus? status = null)
    {
        IQueryable<PatientRequest> query = _context.PatientRequests.AsNoTracking()
            .Where(r => r.AssignedDoctorId == doctorId);

        if (status.HasValue)
        {
            query = query.Where(r => r.Status == status.Value);
        }

        return await query.OrderByDescending(r => r.CreatedAtUtc).ToListAsync();
    }

    public async Task<PatientRequest?> GetByIdAsync(int id)
    {
        return await _context.PatientRequests.AsNoTracking()
            .FirstOrDefaultAsync(r => r.PatientRequestId == id);
    }

    public async Task<PatientRequest> CreateAsync(PatientRequest request)
    {
        request.CreatedAtUtc = DateTime.UtcNow;
        _context.PatientRequests.Add(request);

        await _context.SaveChangesAsync();
        return request;
    }

    public async Task<PatientRequest> UpdateAsync(PatientRequest request)
    {
        _context.PatientRequests.Update(request);
        await _context.SaveChangesAsync();
        return request;
    }

    public async Task<bool> SoftDeleteAsync(int id)
    {
        PatientRequest? request = await _context.PatientRequests
            .FirstOrDefaultAsync(r => r.PatientRequestId == id);

        if (request is null)
        {
            return false;
        }

        request.IsDeleted = true;
        await _context.SaveChangesAsync();
        return true;
    }
}
