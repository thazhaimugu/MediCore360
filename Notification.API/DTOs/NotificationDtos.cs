using System.ComponentModel.DataAnnotations;
using Notification.API.Enums;

namespace Notification.API.DTOs;

public class CreateNotificationRequest
{
    [Required] public int UserId { get; set; }
    [Required, MaxLength(300)] public string Title { get; set; } = string.Empty;
    [Required, MaxLength(2000)] public string Message { get; set; } = string.Empty;
    [Required] public NotificationCategory Category { get; set; }
    [MaxLength(50)] public string? RelatedEntityType { get; set; }
    public int? RelatedEntityId { get; set; }
}

public class NotificationResponse
{
    public int NotificationId { get; set; }
    public int UserId { get; set; }
    public string Title { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;
    public NotificationCategory Category { get; set; }
    public NotificationStatus Status { get; set; }
    public bool IsRead { get; set; }
    public DateTime? ReadAt { get; set; }
    public string? RelatedEntityType { get; set; }
    public int? RelatedEntityId { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}
