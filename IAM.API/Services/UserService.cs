using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using IAM.API.DTOs;
using IAM.API.Models;
using IAM.API.Repositories.Interfaces;
using IAM.API.Services.Interfaces;
using Shared.CL.DTOs;
using Shared.CL.Enums;
using Shared.CL.Exceptions;
using Shared.CL.Models;
using Shared.CL.Repositories.Interfaces;

namespace IAM.API.Services;

public class UserService : IUserService
{
    private readonly IUserRepository _userRepository;
    private readonly IAuditLogRepository _auditLogRepository;
    private readonly IJwtTokenService _jwtTokenService;
    private readonly IHttpClientFactory _httpClientFactory;

    public UserService(
        IUserRepository userRepository,
        IAuditLogRepository auditLogRepository,
        IJwtTokenService jwtTokenService,
        IHttpClientFactory httpClientFactory)
    {
        _userRepository = userRepository;
        _auditLogRepository = auditLogRepository;
        _jwtTokenService = jwtTokenService;
        _httpClientFactory = httpClientFactory;
    }

    public async Task<PagedResponse<UserResponse>> GetAllUsersAsync(int page, int pageSize)
    {
        (IEnumerable<User> users, int totalCount) = await _userRepository.GetAllPagedAsync(page, pageSize);
        IEnumerable<UserResponse> mapped = users.Select(ToResponse);
        return PagedResponse<UserResponse>.Create(mapped, totalCount, page, pageSize);
    }

    public async Task<PagedResponse<UserResponse>> GetPendingUsersAsync(int page, int pageSize)
    {
        (IEnumerable<User> users, int totalCount) = await _userRepository.GetPendingAsync(page, pageSize);
        IEnumerable<UserResponse> mapped = users.Select(ToResponse);
        return PagedResponse<UserResponse>.Create(mapped, totalCount, page, pageSize);
    }

    public async Task<StaffCountsResponse> GetStaffCountsAsync()
    {
        IDictionary<UserRole, int> counts = await _userRepository.GetActiveCountsByRoleAsync();
        return new StaffCountsResponse
        {
            Doctors       = counts.TryGetValue(UserRole.Doctor, out int d) ? d : 0,
            Nurses        = counts.TryGetValue(UserRole.Nurse, out int n) ? n : 0,
            Receptionists = counts.TryGetValue(UserRole.Receptionist, out int r) ? r : 0,
        };
    }

    public async Task<IEnumerable<UserLookupItem>> GetLookupAsync()
    {
        IEnumerable<User> users = await _userRepository.GetActiveLookupAsync();
        return users.Select(u => new UserLookupItem
        {
            UserId = u.UserId,
            Name = u.Name,
            Email = u.Email,
            Role = u.Role.ToString(),
        });
    }

    public async Task<UserResponse> GetUserByIdAsync(int userId)
    {
        User? user = await _userRepository.GetByIdAsync(userId);
        if (user is null)
        {
            throw new NotFoundException("User", userId);
        }
        return ToResponse(user);
    }

    public async Task<UserResponse> UpdateMyNameAsync(int userId, string newName)
    {
        User? user = await _userRepository.GetByIdAsync(userId);
        if (user is null)
        {
            throw new NotFoundException("User", userId);
        }

        user.Name = newName.Trim();
        await _userRepository.UpdateAsync(user);
        return ToResponse(user);
    }

    public async Task<UserResponse> ApproveUserAsync(int userId, int adminId, string adminName, string adminEmail)
    {
        User? user = await _userRepository.GetByIdAsync(userId);
        if (user is null)
        {
            throw new NotFoundException("User", userId);
        }

        if (user.IsApproved)
        {
            throw new InvalidOperationException("User is already approved.");
        }

        user.IsApproved = true;
        user.ApprovedByUserId = adminId;
        user.ApprovedAt = DateTime.UtcNow;

        await _userRepository.UpdateAsync(user);
        await WriteAudit(
            actingUserId: adminId,
            action: "Account Approved",
            actor: adminName,
            target: $"{user.Role} — {user.Email}",
            category: "User");

        if (user.Role == UserRole.Doctor)
        {
            string doctorJwt = _jwtTokenService.GenerateToken(user);
            FireAndForget(CreateDoctorProfileAsync(doctorJwt, user.Name, user.Phone));
        }

        return ToResponse(user);
    }

    public async Task DeleteUserAsync(int userId, int adminId, string adminName, string adminEmail)
    {
        User? user = await _userRepository.GetByIdAsync(userId);
        if (user is null)
        {
            throw new NotFoundException("User", userId);
        }

        user.IsDeleted = true;
        await _userRepository.UpdateAsync(user);
        await WriteAudit(
            actingUserId: adminId,
            action: "Account Deleted",
            actor: adminName,
            target: $"{user.Role} — {user.Email}",
            category: "User");
    }

    private async Task CreateDoctorProfileAsync(string jwt, string name, string? phone)
    {
        try
        {
            HttpClient client = _httpClientFactory.CreateClient("AppointmentApi");
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", jwt);

            string body = JsonSerializer.Serialize(new
            {
                name,
                specialization = "Not Specified",
                contactInfo = phone
            });

            await client.PostAsync(
                "api/doctorprofiles/profile",
                new StringContent(body, Encoding.UTF8, "application/json"));
        }
        catch { }
    }

    private async Task WriteAudit(int? actingUserId, string action, string actor, string target, string category)
    {
        AuditLog log = new AuditLog
        {
            UserId = actingUserId,
            Action = action,
            Actor = actor ?? string.Empty,
            Target = target ?? string.Empty,
            Category = category ?? string.Empty,
            Timestamp = DateTime.UtcNow
        };
        await _auditLogRepository.AddAsync(log);
    }

    // Drops the Task intentionally — call only when the work is best-effort and its outcome doesn't matter.
    private static void FireAndForget(Task task) { }

    private static UserResponse ToResponse(User u)
    {
        return new UserResponse
        {
            UserId = u.UserId,
            Name = u.Name,
            Email = u.Email,
            Role = u.Role,
            Phone = u.Phone,
            IsApproved = u.IsApproved
        };
    }
}
