using Appointment.API.Enums;

namespace Appointment.API.Models;

public class PatientRequest
{
    public int PatientRequestId { get; set; }
    public int PatientId { get; set; }
    public string ProblemDescription { get; set; } = string.Empty;
    public string? PreferredSpecialization { get; set; }
    public PatientRequestStatus Status { get; set; } = PatientRequestStatus.Pending;
    public int? AssignedDoctorId { get; set; }
    public int? AppointmentId { get; set; }
    public string? ReceptionistNotes { get; set; }
    public string? DoctorNotes { get; set; }
    public bool IsDeleted { get; set; } = false;
    public DateTime CreatedAtUtc { get; set; }
}
