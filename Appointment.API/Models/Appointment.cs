using Appointment.API.Enums;

namespace Appointment.API.Models;

public class Appointment
{
    public int AppointmentId { get; set; }
    public int PatientId { get; set; }
    public int DoctorId { get; set; }
    public int? DoctorAvailabilityId { get; set; }
    public DateTime Date { get; set; }
    public TimeSpan Time { get; set; }
    public AppointmentStatus Status { get; set; } = AppointmentStatus.Scheduled;
    public string? CancellationReason { get; set; }
    public bool IsDeleted { get; set; } = false;
}
