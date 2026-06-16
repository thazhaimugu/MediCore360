using IAM.API.Data;
using Microsoft.EntityFrameworkCore;
using Shared.CL.Models;
using Shared.CL.Repositories.Interfaces;

namespace IAM.API.Repositories;

public class AuditLogRepository : IAuditLogRepository
{
    private readonly AuditLogDbContext _context;

    public AuditLogRepository(AuditLogDbContext context)
    {
        _context = context;
    }

    public async Task<(IEnumerable<AuditLog> Logs, int TotalCount)> GetPagedAsync(
        int page, int pageSize, int? userId = null, string? category = null)
    {
        IQueryable<AuditLog> query = _context.AuditLogs.AsQueryable();

        if (userId.HasValue)
        {
            query = query.Where(a => a.UserId == userId.Value);
        }

        if (!string.IsNullOrWhiteSpace(category))
        {
            query = query.Where(a => a.Category == category);
        }

        query = query.OrderByDescending(a => a.Timestamp);

        int totalCount = await query.CountAsync();
        List<AuditLog> logs = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return (logs, totalCount);
    }

    public async Task AddAsync(AuditLog auditLog)
    {
        await _context.AuditLogs.AddAsync(auditLog);
        await _context.SaveChangesAsync();
    }
}
