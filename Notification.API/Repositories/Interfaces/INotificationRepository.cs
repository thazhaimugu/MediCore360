using Notification.API.Enums;
using NotificationEntity = Notification.API.Models.Notification;

namespace Notification.API.Repositories.Interfaces;

public interface INotificationRepository
{
    Task<IEnumerable<NotificationEntity>> GetAllAsync(int skip, int take);
    Task<IEnumerable<NotificationEntity>> GetByUserIdAsync(int userId, bool? isRead, NotificationCategory? category, int skip, int take);
    Task<int> GetUnreadCountByUserIdAsync(int userId);
    Task<NotificationEntity?> GetByIdAsync(int id);
    Task<NotificationEntity> AddAsync(NotificationEntity notification);
    Task UpdateAsync(NotificationEntity notification);
    Task SoftDeleteAsync(NotificationEntity notification);
    Task MarkAllReadAsync(int userId);
    Task<int> SaveChangesAsync();
}
