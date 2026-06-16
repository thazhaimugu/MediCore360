using System.ComponentModel.DataAnnotations;
using Patient.API.Enums;

namespace Patient.API.Models;

public class Record
{
    [Key]
    public int RecordID { get; set; }
    public int PatientID { get; set; }
    public int DoctorID { get; set; }

    [Required, MaxLength(1000)]
    public string Diagnosis { get; set; } = string.Empty;

    [MaxLength(2000)]
    public string? Treatment { get; set; }

    public DateTime Date { get; set; } = DateTime.UtcNow;

    [Required, MaxLength(50)]
    public string Status { get; set; } = RecordStatuses.Active;

    public Patient? Patient { get; set; }
}
