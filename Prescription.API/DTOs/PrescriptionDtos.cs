using System.ComponentModel.DataAnnotations;
using Prescription.API.Enums;

namespace Prescription.API.DTOs;

public class CreatePrescriptionRequest
{
    [Required] public int PatientId { get; set; }
    [Required] public int DoctorId { get; set; }
    [Required, MaxLength(200)] public string Medication { get; set; } = string.Empty;
    [Required, MaxLength(200)] public string Dosage { get; set; } = string.Empty;
    [Required] public DateTime Date { get; set; }
}

public class RenewPrescriptionRequest
{
    [Required] public DateTime NewDate { get; set; }
    [MaxLength(200)] public string? Medication { get; set; }
    [MaxLength(200)] public string? Dosage { get; set; }
}

public class PrescriptionResponse
{
    public int PrescriptionId { get; set; }
    public int PatientId { get; set; }
    public int DoctorId { get; set; }
    public string Medication { get; set; } = string.Empty;
    public string Dosage { get; set; } = string.Empty;
    public DateTime Date { get; set; }
    public PrescriptionStatus Status { get; set; }
}
