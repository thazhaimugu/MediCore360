using IAM.API.Models;
using Shared.CL.Enums;

namespace IAM.API.Repositories.Interfaces;

public interface IUserRepository
{
    Task<User?> GetByIdAsync(int userId);
    Task<User?> GetByEmailAsync(string email);
    Task<(IEnumerable<User> Users, int TotalCount)> GetAllPagedAsync(int page, int pageSize);
    Task<(IEnumerable<User> Users, int TotalCount)> GetPendingAsync(int page, int pageSize);
    Task<IDictionary<UserRole, int>> GetActiveCountsByRoleAsync();
    Task<IEnumerable<User>> GetActiveLookupAsync();
    Task AddAsync(User user);
    Task UpdateAsync(User user);
}
