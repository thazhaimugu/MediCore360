using Shared.CL.Enums;

namespace IAM.API.DTOs;

public class UserResponse
{
    public int UserId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public UserRole Role { get; set; }
    public string RoleName => Role.ToString();
    public string? Phone { get; set; }
    public bool IsApproved { get; set; }
}
