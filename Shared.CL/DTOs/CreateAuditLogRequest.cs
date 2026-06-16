using System.ComponentModel.DataAnnotations;

namespace Shared.CL.DTOs;

public class CreateAuditLogRequest
{
    [Required]
    [MaxLength(500)]
    public string Action { get; set; } = string.Empty;

    [Required]
    [MaxLength(100)]
    public string Category { get; set; } = string.Empty;

    [MaxLength(200)]
    public string Actor { get; set; } = string.Empty;

    [MaxLength(500)]
    public string Target { get; set; } = string.Empty;

    public int? UserId { get; set; }
}
