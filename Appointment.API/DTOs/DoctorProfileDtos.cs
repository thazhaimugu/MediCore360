using System.ComponentModel.DataAnnotations;

namespace Appointment.API.DTOs;

public class UpdateDoctorProfileRequest
{
    [Required, MaxLength(200)] public string Name { get; set; } = string.Empty;
    [Required, MaxLength(200)] public string Specialization { get; set; } = string.Empty;
    [MaxLength(500)] public string? Qualifications { get; set; }
    [Range(0, 60)] public int ExperienceYears { get; set; }
    [MaxLength(1000)] public string? Bio { get; set; }
    [MaxLength(500)] public string? ContactInfo { get; set; }
}

public class DoctorProfileResponse
{
    public int DoctorId { get; set; }
    public int? UserId { get; set; }
    public string Name { get; set; } = string.Empty;
    public string Specialization { get; set; } = string.Empty;
    public string? Qualifications { get; set; }
    public int ExperienceYears { get; set; }
    public string? Bio { get; set; }
    public string? ContactInfo { get; set; }
}
