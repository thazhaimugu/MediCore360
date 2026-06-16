using Shared.CL.Models;

namespace Shared.CL.Repositories.Interfaces;

public interface IAuditLogRepository
{
    Task<(IEnumerable<AuditLog> Logs, int TotalCount)> GetPagedAsync(
        int page,
        int pageSize,
        int? userId = null,
        string? category = null);

    Task AddAsync(AuditLog auditLog);
}
