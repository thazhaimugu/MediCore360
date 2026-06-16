using Microsoft.EntityFrameworkCore;
using NotificationEntity = Notification.API.Models.Notification;

namespace Notification.API.Data;

public class NotificationDbContext : DbContext
{
    public NotificationDbContext(DbContextOptions<NotificationDbContext> options) : base(options) { }

    public DbSet<NotificationEntity> Notifications => Set<NotificationEntity>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<NotificationEntity>(entity =>
        {
            entity.HasKey(n => n.NotificationId);

            entity.Property(n => n.Title)
                  .IsRequired()
                  .HasMaxLength(300);

            entity.Property(n => n.Message)
                  .IsRequired()
                  .HasMaxLength(2000);

            entity.Property(n => n.Category)
                  .IsRequired()
                  .HasConversion<string>()
                  .HasMaxLength(50);

            entity.Property(n => n.Status)
                  .IsRequired()
                  .HasConversion<string>()
                  .HasMaxLength(50);

            entity.Property(n => n.RelatedEntityType)
                  .HasMaxLength(50);

            entity.Property(n => n.UserId)
                  .IsRequired();

            entity.Property(n => n.IsRead)
                  .HasDefaultValue(false);

            entity.Property(n => n.IsDeleted)
                  .HasDefaultValue(false);

            entity.Property(n => n.CreatedAtUtc)
                  .HasDefaultValueSql("GETUTCDATE()");

            entity.HasIndex(n => n.UserId);
            entity.HasIndex(n => n.Status);
            entity.HasIndex(n => n.Category);
            entity.HasIndex(n => n.IsDeleted);

            entity.HasQueryFilter(n => !n.IsDeleted);
        });
    }
}
