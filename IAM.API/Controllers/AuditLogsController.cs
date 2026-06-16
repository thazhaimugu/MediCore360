using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Shared.CL.DTOs;
using Shared.CL.Models;
using Shared.CL.Repositories.Interfaces;

namespace IAM.API.Controllers;

[ApiController]
[Route("api/audit-logs")]
[Authorize]
public class AuditLogsController : ControllerBase
{
    private readonly IAuditLogRepository _auditLogRepository;

    public AuditLogsController(IAuditLogRepository auditLogRepository)
    {
        _auditLogRepository = auditLogRepository;
    }

    [HttpGet]
    [Authorize(Roles = "Admin,ComplianceOfficer")]
    public async Task<IActionResult> GetAll(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] int? userId = null,
        [FromQuery] string? category = null)
    {
        if (page < 1)
        {
            page = 1;
        }
        if (pageSize < 1 || pageSize > 100)
        {
            pageSize = 20;
        }

        (IEnumerable<AuditLog> logs, int totalCount) = await _auditLogRepository.GetPagedAsync(page, pageSize, userId, category);
        PagedResponse<AuditLog> result = PagedResponse<AuditLog>.Create(logs, totalCount, page, pageSize);
        return Ok(ApiResponse<PagedResponse<AuditLog>>.Ok(result, "Audit logs retrieved successfully."));
    }

    [HttpGet("user/{userId:int}")]
    [Authorize(Roles = "Admin,ComplianceOfficer")]
    public async Task<IActionResult> GetByUser(
        [FromRoute] int userId,
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20)
    {
        if (page < 1)
        {
            page = 1;
        }
        if (pageSize < 1 || pageSize > 100)
        {
            pageSize = 20;
        }

        (IEnumerable<AuditLog> logs, int totalCount) = await _auditLogRepository.GetPagedAsync(page, pageSize, userId);
        PagedResponse<AuditLog> result = PagedResponse<AuditLog>.Create(logs, totalCount, page, pageSize);
        return Ok(ApiResponse<PagedResponse<AuditLog>>.Ok(result, "Audit logs retrieved successfully."));
    }

    [HttpPost]
    public async Task<IActionResult> Create([FromBody] CreateAuditLogRequest request)
    {
        string? callerName = User.FindFirst(ClaimTypes.Name)?.Value;
        string? callerIdRaw = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        int? callerId = int.TryParse(callerIdRaw, out int parsed) ? parsed : null;

        AuditLog entry = new AuditLog
        {
            Action = request.Action,
            Category = request.Category,
            Actor = string.IsNullOrWhiteSpace(request.Actor) ? (callerName ?? string.Empty) : request.Actor,
            Target = request.Target ?? string.Empty,
            UserId = request.UserId ?? callerId,
            Timestamp = DateTime.UtcNow
        };

        await _auditLogRepository.AddAsync(entry);

        return Ok(ApiResponse<AuditLog>.Ok(entry, "Audit entry recorded."));
    }
}
