using System.ComponentModel.DataAnnotations;
using Appointment.API.Enums;

namespace Appointment.API.DTOs;

public class CreatePatientRequestRequest
{
    [Required, MaxLength(2000)] public string ProblemDescription { get; set; } = string.Empty;
    [MaxLength(200)] public string? PreferredSpecialization { get; set; }
}

public class AssignPatientRequestRequest
{
    [Required] public int AssignedDoctorId { get; set; }
    [Required] public int AppointmentId { get; set; }
    [MaxLength(1000)] public string? ReceptionistNotes { get; set; }
}

public class CancelPatientRequestRequest
{
    [MaxLength(1000)] public string? Notes { get; set; }
}

public class DoctorRespondRequest
{
    [Required, MaxLength(2000)] public string DoctorNotes { get; set; } = string.Empty;
    public bool MarkAsCompleted { get; set; }
}

public class PatientRequestResponse
{
    public int PatientRequestId { get; set; }
    public int PatientId { get; set; }
    public string ProblemDescription { get; set; } = string.Empty;
    public string? PreferredSpecialization { get; set; }
    public PatientRequestStatus Status { get; set; }
    public int? AssignedDoctorId { get; set; }
    public int? AppointmentId { get; set; }
    public string? ReceptionistNotes { get; set; }
    public string? DoctorNotes { get; set; }
    public DateTime CreatedAtUtc { get; set; }
}
