using IAM.API.Models;
using Microsoft.EntityFrameworkCore;

namespace IAM.API.Data;

public class UserDbContext(DbContextOptions<UserDbContext> options) : DbContext(options)
{
    public DbSet<User> Users => Set<User>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<User>(entity =>
        {
            entity.HasKey(u => u.UserId);
            entity.Property(u => u.Name).IsRequired().HasMaxLength(200);
            entity.Property(u => u.Email).IsRequired().HasMaxLength(256);
            entity.HasIndex(u => u.Email).IsUnique();
            entity.Property(u => u.PasswordHash).IsRequired();
            entity.Property(u => u.Phone).HasMaxLength(20);
            entity.Property(u => u.Role).IsRequired();
            entity.Property(u => u.IsDeleted).HasDefaultValue(false);
            entity.Property(u => u.IsApproved).HasDefaultValue(false);
            entity.Property(u => u.ApprovedByUserId).IsRequired(false);
            entity.Property(u => u.ApprovedAt).IsRequired(false);
        });
    }
}
