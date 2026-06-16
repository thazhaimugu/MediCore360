using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using IAM.API.DTOs;
using IAM.API.Models;
using IAM.API.Repositories.Interfaces;
using IAM.API.Services.Interfaces;
using Shared.CL.Enums;
using Shared.CL.Models;
using Shared.CL.Repositories.Interfaces;

namespace IAM.API.Services;

public class AuthService : IAuthService
{
    private readonly IUserRepository _userRepository;
    private readonly IAuditLogRepository _auditLogRepository;
    private readonly IPasswordHasher _passwordHasher;
    private readonly IJwtTokenService _jwtTokenService;
    private readonly IHttpClientFactory _httpClientFactory;

    public AuthService(
        IUserRepository userRepository,
        IAuditLogRepository auditLogRepository,
        IPasswordHasher passwordHasher,
        IJwtTokenService jwtTokenService,
        IHttpClientFactory httpClientFactory)
    {
        _userRepository = userRepository;
        _auditLogRepository = auditLogRepository;
        _passwordHasher = passwordHasher;
        _jwtTokenService = jwtTokenService;
        _httpClientFactory = httpClientFactory;
    }

    public async Task<AuthResponse> RegisterAsync(RegisterRequest request)
    {
        string email = request.Email.ToLowerInvariant();

        User? existingUser = await _userRepository.GetByEmailAsync(email);
        if (existingUser is not null)
        {
            throw new AuthException("A user with this email address already exists.");
        }

        bool isPatient = request.Role == UserRole.Patient;
        bool isDoctor = request.Role == UserRole.Doctor;
        bool isAdmin = request.Role == UserRole.Admin;

        User user = new User
        {
            Name = request.Name,
            Email = email,
            Role = request.Role,
            Phone = request.Phone,
            PasswordHash = _passwordHasher.Hash(request.Password),
            IsApproved = isPatient || isAdmin
        };

        await _userRepository.AddAsync(user);

        string auditAction;
        if (isPatient || isAdmin)
        {
            auditAction = "Account Created / Approved";
        }
        else
        {
            auditAction = "Account Created — Pending Approval";
        }
        await WriteAudit(
            userId: user.UserId,
            action: auditAction,
            actor: user.Name,
            target: $"{request.Role} — {user.Email}",
            category: "User");

        if (isPatient)
        {
            string tempJwt = _jwtTokenService.GenerateToken(user);
            FireAndForget(CreatePatientProfileAsync(tempJwt, user.Name, request.DateOfBirth, user.Phone, user.Email));
        }

        if (isDoctor)
        {
            string tempJwt = _jwtTokenService.GenerateToken(user);
            FireAndForget(CreateDoctorProfileAsync(tempJwt, user.Name, user.Phone));
        }

        return new AuthResponse
        {
            Token = string.Empty,
            ExpiresInMinutes = 0,
            User = MapToUserResponse(user)
        };
    }

    public async Task<AuthResponse> LoginAsync(LoginRequest request)
    {
        string email = request.Email.ToLowerInvariant();

        User? user = await _userRepository.GetByEmailAsync(email);
        if (user is null)
        {
            throw new AuthException("Invalid email or password.");
        }

        if (user.IsDeleted)
        {
            throw new AuthException("This account has been deactivated. Please contact an administrator.");
        }

        if (!user.IsApproved)
        {
            throw new AuthException("Your account is pending Admin approval. You will be notified once approved.");
        }

        if (!_passwordHasher.Verify(request.Password, user.PasswordHash))
        {
            throw new AuthException("Invalid email or password.");
        }

        await WriteAudit(
            userId: user.UserId,
            action: "User Logged In",
            actor: user.Name,
            target: $"{user.Role} — {user.Email}",
            category: "User");

        string jwt = _jwtTokenService.GenerateToken(user);

        return new AuthResponse
        {
            Token = jwt,
            ExpiresInMinutes = _jwtTokenService.GetExpiryMinutes(),
            User = MapToUserResponse(user)
        };
    }

    public async Task ChangePasswordAsync(int userId, ChangePasswordRequest request)
    {
        User? user = await _userRepository.GetByIdAsync(userId);
        if (user is null)
        {
            throw new AuthException("User not found.");
        }

        if (!_passwordHasher.Verify(request.CurrentPassword, user.PasswordHash))
        {
            throw new AuthException("Current password is incorrect.");
        }

        user.PasswordHash = _passwordHasher.Hash(request.NewPassword);
        await _userRepository.UpdateAsync(user);

        await WriteAudit(
            userId: user.UserId,
            action: "Password Changed",
            actor: user.Name,
            target: $"{user.Role} — {user.Email}",
            category: "User");
    }

    private async Task CreatePatientProfileAsync(
        string jwt, string name, DateTime? dateOfBirth, string? phone, string? email)
    {
        try
        {
            HttpClient client = _httpClientFactory.CreateClient("PatientApi");
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", jwt);

            string body = JsonSerializer.Serialize(new
            {
                name,
                dob = dateOfBirth,
                contactInfo = email,
                phone
            });

            await client.PutAsync(
                "api/patients/profile",
                new StringContent(body, Encoding.UTF8, "application/json"));
        }
        catch { }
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

            await client.PutAsync(
                "api/doctorprofiles/profile",
                new StringContent(body, Encoding.UTF8, "application/json"));
        }
        catch { }
    }

    private async Task WriteAudit(int userId, string action, string actor, string target, string category)
    {
        AuditLog log = new AuditLog
        {
            UserId = userId,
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

    private static UserResponse MapToUserResponse(User user)
    {
        return new UserResponse
        {
            UserId = user.UserId,
            Name = user.Name,
            Email = user.Email,
            Role = user.Role,
            Phone = user.Phone,
            IsApproved = user.IsApproved
        };
    }
}
