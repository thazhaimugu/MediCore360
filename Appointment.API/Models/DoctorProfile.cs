namespace Appointment.API.Models;

public class DoctorProfile
{
    public int DoctorId { get; set; }

    public int? UserId { get; set; }

    public string Name { get; set; } = string.Empty;
    public string Specialization { get; set; } = string.Empty;
    public string? Qualifications { get; set; }
    public int ExperienceYears { get; set; }
    public string? Bio { get; set; }
    public string? ContactInfo { get; set; }
    public bool IsDeleted { get; set; } = false;
}
