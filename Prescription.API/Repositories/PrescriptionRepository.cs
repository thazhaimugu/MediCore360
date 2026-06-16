using Microsoft.EntityFrameworkCore;
using Prescription.API.Data;
using Prescription.API.Enums;
using Prescription.API.Repositories.Interfaces;
using Shared.CL.Exceptions;

namespace Prescription.API.Repositories;

public class PrescriptionRepository : IPrescriptionRepository
{
    private readonly PrescriptionDbContext _context;

    public PrescriptionRepository(PrescriptionDbContext context)
    {
        _context = context;
    }

    public async Task<IEnumerable<Models.Prescription>> GetAllAsync(
        int? patientId,
        int? doctorId,
        PrescriptionStatus? status)
    {
        IQueryable<Models.Prescription> query = _context.Prescriptions.AsQueryable();

        if (patientId.HasValue)
        {
            query = query.Where(p => p.PatientId == patientId.Value);
        }

        if (doctorId.HasValue)
        {
            query = query.Where(p => p.DoctorId == doctorId.Value);
        }

        if (status.HasValue)
        {
            query = query.Where(p => p.Status == status.Value);
        }

        return await query.OrderByDescending(p => p.Date).ToListAsync();
    }

    public async Task<Models.Prescription?> GetByIdAsync(int id)
    {
        return await _context.Prescriptions
            .FirstOrDefaultAsync(p => p.PrescriptionId == id);
    }

    public async Task<Models.Prescription> AddAsync(Models.Prescription prescription)
    {
        _context.Prescriptions.Add(prescription);
        await _context.SaveChangesAsync();
        return prescription;
    }

    public async Task<Models.Prescription> UpdateAsync(Models.Prescription prescription)
    {
        _context.Prescriptions.Update(prescription);
        await _context.SaveChangesAsync();
        return prescription;
    }

    public async Task SoftDeleteAsync(int id)
    {
        Models.Prescription? prescription = await _context.Prescriptions.FindAsync(id);
        if (prescription is null)
        {
            throw new NotFoundException(nameof(Models.Prescription), id);
        }

        prescription.IsDeleted = true;
        await _context.SaveChangesAsync();
    }
}
