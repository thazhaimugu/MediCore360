using IAM.API.Models;
using Microsoft.EntityFrameworkCore;
using Shared.CL.Enums;

namespace IAM.API.Data;

public static class DbSeeder
{
    public static async Task SeedAdminAsync(UserDbContext db)
    {
        if (await db.Users.AnyAsync(u => u.Role == UserRole.Admin)) return;

        var admin = new User
        {
            Name = "System Admin",
            Email = "admin@medicore.com",
            PasswordHash = BCrypt.Net.BCrypt.HashPassword("Admin@123", workFactor: 4),
            Role = UserRole.Admin,
            IsApproved = true,
            ApprovedAt = DateTime.UtcNow
        };

        db.Users.Add(admin);
        await db.SaveChangesAsync();
    }
}
