using System.ComponentModel.DataAnnotations;

namespace Patient.API.DTOs;

public class CreateRecordRequest
{
    [Required, MaxLength(1000)] public string Diagnosis { get; set; } = string.Empty;
    [MaxLength(2000)] public string? Treatment { get; set; }
    public DateTime? Date { get; set; }
}

public class UpdateRecordStatusRequest
{
    [Required, MaxLength(50)] public string Status { get; set; } = string.Empty;
    [MaxLength(2000)] public string? Treatment { get; set; }
}

public class RecordResponse
{
    public int RecordID { get; set; }
    public int PatientID { get; set; }
    public int DoctorID { get; set; }
    public string PatientName { get; set; } = string.Empty;
    public string Diagnosis { get; set; } = string.Empty;
    public string? Treatment { get; set; }
    public DateTime Date { get; set; }
    public string Status { get; set; } = string.Empty;
}
