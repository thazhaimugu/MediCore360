using System.ComponentModel.DataAnnotations;
using Appointment.API.Enums;

namespace Appointment.API.DTOs;

public class CreateAppointmentRequest
{
    [Required] public int PatientId { get; set; }
    [Required] public int DoctorId { get; set; }
    [Required] public DateTime Date { get; set; }
    [Required] public TimeSpan Time { get; set; }
    public int? DoctorAvailabilityId { get; set; }
}

public class CancelAppointmentRequest
{
    [MaxLength(500)] public string? CancellationReason { get; set; }
}

public class RescheduleAppointmentRequest
{
    [Required] public DateTime NewDate { get; set; }
    [Required] public TimeSpan NewTime { get; set; }
}

public class AppointmentResponse
{
    public int AppointmentId { get; set; }
    public int PatientId { get; set; }
    public int DoctorId { get; set; }
    public DateTime Date { get; set; }
    public TimeSpan Time { get; set; }
    public AppointmentStatus Status { get; set; }
    public string? CancellationReason { get; set; }
}
