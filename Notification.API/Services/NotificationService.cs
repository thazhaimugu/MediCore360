using Notification.API.DTOs;
using Notification.API.Enums;
using Notification.API.Repositories.Interfaces;
using Notification.API.Services.Interfaces;
using Shared.CL.Exceptions;
using NotificationEntity = Notification.API.Models.Notification;

namespace Notification.API.Services;

public class NotificationService : INotificationService
{
    private readonly INotificationRepository _repository;

    public NotificationService(INotificationRepository repository)
    {
        _repository = repository;
    }

    public async Task<IEnumerable<NotificationResponse>> GetAllAsync(int skip, int take)
    {
        IEnumerable<NotificationEntity> notifications = await _repository.GetAllAsync(skip, take);
        return notifications.Select(ToResponse);
    }

    public async Task<IEnumerable<NotificationResponse>> GetMyNotificationsAsync(
        int userId,
        bool? isRead,
        NotificationCategory? category,
        int skip,
        int take)
    {
        IEnumerable<NotificationEntity> notifications = await _repository.GetByUserIdAsync(userId, isRead, category, skip, take);
        return notifications.Select(ToResponse);
    }

    public async Task<int> GetUnreadCountAsync(int userId)
    {
        return await _repository.GetUnreadCountByUserIdAsync(userId);
    }

    public async Task<NotificationResponse> GetByIdAsync(int id)
    {
        NotificationEntity? notification = await _repository.GetByIdAsync(id);
        if (notification is null)
        {
            throw new NotFoundException(nameof(NotificationEntity), id);
        }
        return ToResponse(notification);
    }

    public async Task<NotificationResponse> CreateAsync(CreateNotificationRequest request)
    {
        NotificationEntity notification = new NotificationEntity
        {
            UserId = request.UserId,
            Title = request.Title,
            Message = request.Message,
            Category = request.Category,
            Status = NotificationStatus.Unread,
            IsRead = false,
            RelatedEntityType = request.RelatedEntityType,
            RelatedEntityId = request.RelatedEntityId
        };

        await _repository.AddAsync(notification);
        await _repository.SaveChangesAsync();
        return ToResponse(notification);
    }

    public async Task<NotificationResponse> MarkAsReadAsync(int id, int userId)
    {
        NotificationEntity? notification = await _repository.GetByIdAsync(id);
        if (notification is null)
        {
            throw new NotFoundException(nameof(NotificationEntity), id);
        }

        if (notification.UserId != userId)
        {
            throw new DomainException("You can only mark your own notifications as read.");
        }

        if (!notification.IsRead)
        {
            notification.IsRead = true;
            notification.Status = NotificationStatus.Read;
            notification.ReadAt = DateTime.UtcNow;
            await _repository.UpdateAsync(notification);
            await _repository.SaveChangesAsync();
        }

        return ToResponse(notification);
    }

    public async Task MarkAllReadAsync(int userId)
    {
        await _repository.MarkAllReadAsync(userId);
        await _repository.SaveChangesAsync();
    }

    public async Task DeleteAsync(int id)
    {
        NotificationEntity? notification = await _repository.GetByIdAsync(id);
        if (notification is null)
        {
            throw new NotFoundException(nameof(NotificationEntity), id);
        }

        await _repository.SoftDeleteAsync(notification);
        await _repository.SaveChangesAsync();
    }

    private static NotificationResponse ToResponse(NotificationEntity n)
    {
        return new NotificationResponse
        {
            NotificationId = n.NotificationId,
            UserId = n.UserId,
            Title = n.Title,
            Message = n.Message,
            Category = n.Category,
            Status = n.Status,
            IsRead = n.IsRead,
            ReadAt = n.ReadAt,
            RelatedEntityType = n.RelatedEntityType,
            RelatedEntityId = n.RelatedEntityId,
            CreatedAtUtc = n.CreatedAtUtc
        };
    }
}
