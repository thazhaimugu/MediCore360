namespace Shared.CL.Notifications;

public interface INotificationClient
{
    Task SendAsync(
        int userId,
        string title,
        string message,
        string category,
        string? relatedEntityType = null,
        int? relatedEntityId = null,
        CancellationToken cancellationToken = default);
}
