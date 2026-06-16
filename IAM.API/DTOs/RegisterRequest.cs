using System.ComponentModel;
using System.ComponentModel.DataAnnotations;
using Shared.CL.Enums;

namespace IAM.API.DTOs;

public class RegisterRequest
{
    [Required(ErrorMessage = "Name is required.")]
    [MaxLength(200, ErrorMessage = "Name cannot exceed 200 characters.")]
    [DefaultValue("Dr. John Smith")]
    public string Name { get; set; } = string.Empty;

    [Required(ErrorMessage = "Email is required.")]
    [EmailAddress(ErrorMessage = "Invalid email address.")]
    [DefaultValue("doctor@medicore.com")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Password is required.")]
    [RegularExpression(
        @"^(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$",
        ErrorMessage = "Password must be at least 8 characters and include at least one uppercase letter, one digit, and one special character (@$!%*?&).")]
    [DefaultValue("Doctor@123")]
    public string Password { get; set; } = string.Empty;

    [Required(ErrorMessage = "Confirm password is required.")]
    [Compare(nameof(Password), ErrorMessage = "Passwords do not match.")]
    [DefaultValue("Doctor@123")]
    public string ConfirmPassword { get; set; } = string.Empty;

    [Required(ErrorMessage = "Role is required.")]
    [DefaultValue(UserRole.Doctor)]
    public UserRole Role { get; set; }

    [Required(ErrorMessage = "Date of birth is required.")]
    [DefaultValue("1985-06-15")]
    public DateTime DateOfBirth { get; set; }

    [MaxLength(20, ErrorMessage = "Phone cannot exceed 20 characters.")]
    [DefaultValue("+1-555-000-0001")]
    public string? Phone { get; set; }
}
