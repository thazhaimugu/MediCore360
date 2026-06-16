using Microsoft.EntityFrameworkCore;
using Patient.API.Data;
using Patient.API.Repositories.Interfaces;

namespace Patient.API.Repositories;

public class PatientRepository : IPatientRepository
{
    private readonly PatientDbContext _context;

    public PatientRepository(PatientDbContext context)
    {
        _context = context;
    }

    public async Task<(IEnumerable<Models.Patient> Patients, int TotalCount)> SearchPagedAsync(
        int page, int pageSize, string? search = null)
    {
        IQueryable<Models.Patient> query = _context.Patients.AsNoTracking()
            .Where(p => !p.IsDeleted);

        if (!string.IsNullOrWhiteSpace(search))
        {
            string s = search.Trim();
            query = query.Where(p =>
                p.Name.Contains(s) ||
                (p.ContactInfo != null && p.ContactInfo.Contains(s)));
        }

        query = query.OrderBy(p => p.Name);

        int total = await query.CountAsync();
        List<Models.Patient> patients = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return (patients, total);
    }

    public async Task<Models.Patient?> GetByIdAsync(int id, bool includeRecords = false)
    {
        IQueryable<Models.Patient> query = _context.Patients;

        if (includeRecords)
        {
            query = query.Include(p => p.Records);
        }

        return await query.AsNoTracking().FirstOrDefaultAsync(p => p.PatientID == id);
    }

    public async Task<Models.Patient?> GetByUserIdAsync(int userId)
    {
        return await _context.Patients
            .AsNoTracking()
            .FirstOrDefaultAsync(p => p.UserId == userId);
    }

    public Task<int> CountAsync()
    {
        return _context.Patients.CountAsync();
    }

    public async Task AddAsync(Models.Patient patient)
    {
        await _context.Patients.AddAsync(patient);
        await _context.SaveChangesAsync();
    }

    public async Task UpdateAsync(Models.Patient patient)
    {
        // Use Entry().State instead of Update() so EF only marks scalar columns as Modified
        // and does NOT traverse the Records navigation property (which is empty on disconnected entities).
        _context.Entry(patient).State = EntityState.Modified;
        await _context.SaveChangesAsync();
    }

    public async Task SoftDeleteAsync(int id)
    {
        Models.Patient? patient = await _context.Patients.FirstOrDefaultAsync(p => p.PatientID == id);
        if (patient is null)
        {
            throw new KeyNotFoundException($"Patient {id} not found.");
        }

        patient.IsDeleted = true;
        _context.Entry(patient).State = EntityState.Modified;
        await _context.SaveChangesAsync();
    }
}
