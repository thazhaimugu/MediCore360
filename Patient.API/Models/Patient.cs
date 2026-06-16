using System.ComponentModel.DataAnnotations;

namespace Patient.API.Models;

public class Patient
{
    [Key]
    public int PatientID { get; set; }
    public int? UserId { get; set; }

    [Required]
    public string Name { get; set; } = string.Empty;
    public DateTime DOB { get; set; } = DateTime.Today;
    public string? ContactInfo { get; set; }
    public string? MedicalHistory { get; set; }

    [MaxLength(20)]  public string? Phone { get; set; }
    [MaxLength(20)]  public string? Gender { get; set; }
    [MaxLength(10)]  public string? BloodGroup { get; set; }
    [MaxLength(500)] public string? HomeAddress { get; set; }
    [MaxLength(200)] public string? EmergencyContact { get; set; }

    public bool IsDeleted { get; set; } = false;

    public List<Record> Records { get; set; } = new();
}
