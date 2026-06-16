using Microsoft.EntityFrameworkCore;
using Patient.API.Data;
using Patient.API.Repositories.Interfaces;

namespace Patient.API.Repositories;

public class RecordRepository : IRecordRepository
{
    private readonly PatientDbContext _context;

    public RecordRepository(PatientDbContext context)
    {
        _context = context;
    }

    public async Task<IEnumerable<Models.Record>> GetByPatientAsync(int patientId)
    {
        return await _context.Records
            .AsNoTracking()
            .Where(r => r.PatientID == patientId)
            .OrderByDescending(r => r.Date)
            .ToListAsync();
    }

    public async Task<IEnumerable<Models.Record>> GetAllAsync(string? status, string? search)
    {
        IQueryable<Models.Record> query = _context.Records
            .AsNoTracking()
            .Include(r => r.Patient);

        if (!string.IsNullOrWhiteSpace(status))
        {
            query = query.Where(r => r.Status == status);
        }

        if (!string.IsNullOrWhiteSpace(search))
        {
            string s = search.Trim();
            query = query.Where(r =>
                EF.Functions.Like(r.Diagnosis, $"%{s}%") ||
                (r.Treatment != null && EF.Functions.Like(r.Treatment, $"%{s}%")) ||
                (r.Patient != null && EF.Functions.Like(r.Patient.Name, $"%{s}%")));
        }

        return await query
            .OrderByDescending(r => r.Date)
            .ToListAsync();
    }

    public async Task<Models.Record?> GetByIdAsync(int id)
    {
        return await _context.Records
            .Include(r => r.Patient)
            .AsNoTracking()
            .FirstOrDefaultAsync(r => r.RecordID == id);
    }

    public async Task AddAsync(Models.Record record)
    {
        await _context.Records.AddAsync(record);
        await _context.SaveChangesAsync();
    }

    public async Task UpdateAsync(Models.Record record)
    {
        _context.Records.Update(record);
        await _context.SaveChangesAsync();
    }
}
