using Notification.API.DTOs;
using Notification.API.Enums;

namespace Notification.API.Services.Interfaces;

public interface INotificationService
{
    Task<IEnumerable<NotificationResponse>> GetAllAsync(int skip, int take);
    Task<IEnumerable<NotificationResponse>> GetMyNotificationsAsync(int userId, bool? isRead, NotificationCategory? category, int skip, int take);
    Task<int> GetUnreadCountAsync(int userId);
    Task<NotificationResponse> GetByIdAsync(int id);
    Task<NotificationResponse> CreateAsync(CreateNotificationRequest request);
    Task<NotificationResponse> MarkAsReadAsync(int id, int userId);
    Task MarkAllReadAsync(int userId);
    Task DeleteAsync(int id);
}
