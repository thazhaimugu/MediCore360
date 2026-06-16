using IAM.API.DTOs;
using Shared.CL.DTOs;

namespace IAM.API.Services.Interfaces;

public interface IUserService
{
    Task<PagedResponse<UserResponse>> GetAllUsersAsync(int page, int pageSize);
    Task<PagedResponse<UserResponse>> GetPendingUsersAsync(int page, int pageSize);
    Task<UserResponse> GetUserByIdAsync(int userId);
    Task<StaffCountsResponse> GetStaffCountsAsync();
    Task<IEnumerable<UserLookupItem>> GetLookupAsync();
    Task<UserResponse> UpdateMyNameAsync(int userId, string newName);
    Task<UserResponse> ApproveUserAsync(int userId, int adminId, string adminName, string adminEmail);
    Task DeleteUserAsync(int userId, int adminId, string adminName, string adminEmail);
}
