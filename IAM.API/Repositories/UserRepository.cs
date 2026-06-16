using IAM.API.Data;
using IAM.API.Models;
using IAM.API.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;
using Shared.CL.Enums;

namespace IAM.API.Repositories;

public class UserRepository : IUserRepository
{
    private readonly UserDbContext _context;

    public UserRepository(UserDbContext context)
    {
        _context = context;
    }

    public async Task<User?> GetByIdAsync(int userId)
    {
        return await _context.Users
            .FirstOrDefaultAsync(u => u.UserId == userId && !u.IsDeleted);
    }

    public async Task<User?> GetByEmailAsync(string email)
    {
        return await _context.Users
            .FirstOrDefaultAsync(u => u.Email == email);
    }

    public async Task<(IEnumerable<User> Users, int TotalCount)> GetPendingAsync(int page, int pageSize)
    {
        var query = _context.Users
            .Where(u => !u.IsDeleted && !u.IsApproved)
            .OrderBy(u => u.Name);

        int totalCount = await query.CountAsync();
        List<User> users = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return (users, totalCount);
    }

    public async Task<(IEnumerable<User> Users, int TotalCount)> GetAllPagedAsync(int page, int pageSize)
    {
        var query = _context.Users
            .Where(u => !u.IsDeleted && u.IsApproved)
            .OrderBy(u => u.Name);

        int totalCount = await query.CountAsync();
        List<User> users = await query
            .Skip((page - 1) * pageSize)
            .Take(pageSize)
            .ToListAsync();

        return (users, totalCount);
    }

    public async Task<IDictionary<UserRole, int>> GetActiveCountsByRoleAsync()
    {
        return await _context.Users
            .Where(u => !u.IsDeleted && u.IsApproved)
            .GroupBy(u => u.Role)
            .Select(g => new { g.Key, Count = g.Count() })
            .ToDictionaryAsync(g => g.Key, g => g.Count);
    }

    public async Task<IEnumerable<User>> GetActiveLookupAsync()
    {
        return await _context.Users
            .Where(u => !u.IsDeleted && u.IsApproved)
            .OrderBy(u => u.Name)
            .ToListAsync();
    }

    public async Task AddAsync(User user)
    {
        await _context.Users.AddAsync(user);
        await _context.SaveChangesAsync();
    }

    public async Task UpdateAsync(User user)
    {
        _context.Users.Update(user);
        await _context.SaveChangesAsync();
    }
}
