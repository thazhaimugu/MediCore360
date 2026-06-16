using Microsoft.EntityFrameworkCore;
using Shared.CL.Models;

namespace IAM.API.Data;

public class AuditLogDbContext(DbContextOptions<AuditLogDbContext> options) : DbContext(options)
{
    public DbSet<AuditLog> AuditLogs => Set<AuditLog>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<AuditLog>(entity =>
        {
            entity.Property(a => a.Action).IsRequired().HasMaxLength(500);
            entity.Property(a => a.Actor).HasMaxLength(200).HasDefaultValue(string.Empty);
            entity.Property(a => a.Target).HasMaxLength(500).HasDefaultValue(string.Empty);
            entity.Property(a => a.Category).HasMaxLength(100).HasDefaultValue(string.Empty);

            entity.HasIndex(a => a.UserId);
            entity.HasIndex(a => a.Timestamp);
            entity.HasIndex(a => a.Category);
        });
    }
}
