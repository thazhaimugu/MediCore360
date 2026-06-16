namespace Appointment.API.Models;

public class DoctorAvailability
{
    public int DoctorAvailabilityId { get; set; }
    public int DoctorId { get; set; }
    public DateTime AvailableDate { get; set; }
    public TimeSpan StartTime { get; set; }
    public TimeSpan EndTime { get; set; }
    public int SlotDurationMinutes { get; set; } = 30;
    public int TotalSlots { get; set; }
    public int BookedSlots { get; set; } = 0;
    public bool IsActive { get; set; } = true;
    public bool IsDeleted { get; set; } = false;
}
