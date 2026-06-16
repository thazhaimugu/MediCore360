using System.ComponentModel.DataAnnotations;

namespace IAM.API.DTOs;

public class UpdateMyNameRequest
{
    [Required, MaxLength(200)]
    public string Name { get; set; } = string.Empty;
}
