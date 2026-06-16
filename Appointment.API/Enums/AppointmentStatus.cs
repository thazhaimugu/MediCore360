namespace Appointment.API.Enums;

public enum AppointmentStatus
{
    Scheduled,
    Confirmed,
    Completed,
    Cancelled,
    NoShow,
    // Appended at the end so existing numeric values (0-4) keep their meaning
    // for rows already in the DB and any clients pinned to the old enum order.
    Rescheduled
}
