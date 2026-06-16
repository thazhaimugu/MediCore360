using System.ComponentModel;
using System.ComponentModel.DataAnnotations;

namespace IAM.API.DTOs;

public class LoginRequest
{
    [Required(ErrorMessage = "Email is required.")]
    [EmailAddress(ErrorMessage = "Invalid email address.")]
    [DefaultValue("admin@gmail.com")]
    public string Email { get; set; } = string.Empty;

    [Required(ErrorMessage = "Password is required.")]
    [DefaultValue("Admin@123")]
    public string Password { get; set; } = string.Empty;
}
