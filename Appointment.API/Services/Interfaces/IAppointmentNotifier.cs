namespace Appointment.API.Services.Interfaces;

public interface IAppointmentNotifier
{
    Task NotifyScheduledAsync(Models.Appointment appointment);
    Task NotifyCancelledAsync(Models.Appointment appointment);

    Task NotifyRequestAssignedAsync(int patientUserId, int doctorProfileId, int patientRequestId);

    Task NotifyRequestRespondedAsync(int patientUserId, int patientRequestId, bool completed);
}
