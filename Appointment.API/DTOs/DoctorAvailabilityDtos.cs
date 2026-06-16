using System.ComponentModel.DataAnnotations;

namespace Appointment.API.DTOs;

public class CreateDoctorAvailabilityRequest
{
    [Required] public DateTime AvailableDate { get; set; }
    [Required] public TimeSpan StartTime { get; set; }
    [Required] public TimeSpan EndTime { get; set; }
    [Range(5, 240)] public int SlotDurationMinutes { get; set; } = 30;
}

public class UpdateDoctorAvailabilityRequest
{
    [Required] public DateTime AvailableDate { get; set; }
    [Required] public TimeSpan StartTime { get; set; }
    [Required] public TimeSpan EndTime { get; set; }
    [Range(5, 240)] public int SlotDurationMinutes { get; set; } = 30;
    public bool IsActive { get; set; } = true;
}

public class DoctorAvailabilityResponse
{
    public int DoctorAvailabilityId { get; set; }
    public int DoctorId { get; set; }
    public DateTime AvailableDate { get; set; }
    public TimeSpan StartTime { get; set; }
    public TimeSpan EndTime { get; set; }
    public int SlotDurationMinutes { get; set; }
    public int TotalSlots { get; set; }
    public int BookedSlots { get; set; }
    public int AvailableSlots { get; set; }
    public bool IsActive { get; set; }
}

public class AvailableSlotResponse
{
    public TimeSpan Time { get; set; }
    public bool IsBooked { get; set; }
}
