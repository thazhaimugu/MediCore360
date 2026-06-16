using Microsoft.EntityFrameworkCore;
using Notification.API.Data;
using Notification.API.Enums;
using Notification.API.Repositories.Interfaces;
using NotificationEntity = Notification.API.Models.Notification;

namespace Notification.API.Repositories;

public class NotificationRepository : INotificationRepository
{
    private readonly NotificationDbContext _context;

    public NotificationRepository(NotificationDbContext context)
    {
        _context = context;
    }

    public async Task<IEnumerable<NotificationEntity>> GetAllAsync(int skip, int take)
    {
        return await _context.Notifications
            .OrderByDescending(n => n.CreatedAtUtc)
            .Skip(skip)
            .Take(take)
            .ToListAsync();
    }

    public async Task<IEnumerable<NotificationEntity>> GetByUserIdAsync(
        int userId,
        bool? isRead,
        NotificationCategory? category,
        int skip,
        int take)
    {
        IQueryable<NotificationEntity> query = _context.Notifications
            .Where(n => n.UserId == userId);

        if (isRead.HasValue)
        {
            query = query.Where(n => n.IsRead == isRead.Value);
        }

        if (category.HasValue)
        {
            query = query.Where(n => n.Category == category.Value);
        }

        return await query
            .OrderByDescending(n => n.CreatedAtUtc)
            .Skip(skip)
            .Take(take)
            .ToListAsync();
    }

    public async Task<int> GetUnreadCountByUserIdAsync(int userId)
    {
        return await _context.Notifications
            .CountAsync(n => n.UserId == userId && !n.IsRead);
    }

    public async Task<NotificationEntity?> GetByIdAsync(int id)
    {
        return await _context.Notifications
            .FirstOrDefaultAsync(n => n.NotificationId == id);
    }

    public async Task<NotificationEntity> AddAsync(NotificationEntity notification)
    {
        notification.CreatedAtUtc = DateTime.UtcNow;
        await _context.Notifications.AddAsync(notification);
        return notification;
    }

    public Task UpdateAsync(NotificationEntity notification)
    {
        _context.Notifications.Update(notification);
        return Task.CompletedTask;
    }

    public Task SoftDeleteAsync(NotificationEntity notification)
    {
        notification.IsDeleted = true;
        _context.Notifications.Update(notification);
        return Task.CompletedTask;
    }

    public async Task MarkAllReadAsync(int userId)
    {
        List<NotificationEntity> notifications = await _context.Notifications
            .Where(n => n.UserId == userId && !n.IsRead)
            .ToListAsync();

        DateTime now = DateTime.UtcNow;
        foreach (NotificationEntity n in notifications)
        {
            n.IsRead = true;
            n.Status = NotificationStatus.Read;
            n.ReadAt = now;
        }
    }

    public async Task<int> SaveChangesAsync()
    {
        return await _context.SaveChangesAsync();
    }
}
