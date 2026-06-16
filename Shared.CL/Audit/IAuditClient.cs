namespace Shared.CL.Audit;

public interface IAuditClient
{
    Task LogAsync(
        string action,
        string category,
        string actor,
        string target,
        int? userId = null,
        CancellationToken cancellationToken = default);
}
