using Prescription.API.Enums;

namespace Prescription.API.Models;

public class Prescription
{
    public int PrescriptionId { get; set; }
    public int PatientId { get; set; }
    public int DoctorId { get; set; }
    public string Medication { get; set; } = string.Empty;
    public string Dosage { get; set; } = string.Empty;
    public DateTime Date { get; set; }
    public PrescriptionStatus Status { get; set; } = PrescriptionStatus.Active;
    public bool IsDeleted { get; set; }
}
