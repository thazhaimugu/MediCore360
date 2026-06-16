using System.ComponentModel;
using System.ComponentModel.DataAnnotations;

namespace IAM.API.DTOs;

public class ChangePasswordRequest
{
    [Required(ErrorMessage = "Current password is required.")]
    [DefaultValue("Admin@123")]
    public string CurrentPassword { get; set; } = string.Empty;

    [Required(ErrorMessage = "New password is required.")]
    [RegularExpression(
        @"^(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$",
        ErrorMessage = "Password must be at least 8 characters and include at least one uppercase letter, one digit, and one special character (@$!%*?&).")]
    [DefaultValue("Admin@456!")]
    public string NewPassword { get; set; } = string.Empty;

    [Required(ErrorMessage = "Confirm password is required.")]
    [Compare(nameof(NewPassword), ErrorMessage = "New password and confirm password do not match.")]
    [DefaultValue("Admin@456!")]
    public string ConfirmPassword { get; set; } = string.Empty;
}
