using Appointment.API.Repositories.Interfaces;
using Appointment.API.Services.Interfaces;
using Shared.CL.Notifications;
using Shared.CL.PatientLookup;

namespace Appointment.API.Services;

public class AppointmentNotifier : IAppointmentNotifier
{
    private const string Category = "Appointment";
    private const string EntityTypeAppointment = "Appointment";
    private const string EntityTypePatientRequest = "PatientRequest";

    private readonly INotificationClient _notificationClient;
    private readonly IPatientLookupClient _patientLookup;
    private readonly IDoctorProfileRepository _doctorProfileRepository;
    private readonly ILogger<AppointmentNotifier> _logger;

    public AppointmentNotifier(
        INotificationClient notificationClient,
        IPatientLookupClient patientLookup,
        IDoctorProfileRepository doctorProfileRepository,
        ILogger<AppointmentNotifier> logger)
    {
        _notificationClient = notificationClient;
        _patientLookup = patientLookup;
        _doctorProfileRepository = doctorProfileRepository;
        _logger = logger;
    }

    public async Task NotifyScheduledAsync(Models.Appointment appointment)
    {
        int? doctorUserId = await TryResolveDoctorUserIdAsync(appointment.DoctorId);
        int? patientUserId = await ResolvePatientUserIdAsync(appointment.PatientId);
        DateTime when = appointment.Date.Date.Add(appointment.Time);

        if (patientUserId.HasValue)
        {
            await _notificationClient.SendAsync(
                userId: patientUserId.Value,
                title: "Appointment scheduled",
                message: $"Your appointment has been scheduled for {when:yyyy-MM-dd HH:mm}.",
                category: Category,
                relatedEntityType: EntityTypeAppointment,
                relatedEntityId: appointment.AppointmentId);
        }

        if (doctorUserId.HasValue)
        {
            await _notificationClient.SendAsync(
                userId: doctorUserId.Value,
                title: "New appointment scheduled",
                message: $"You have a new appointment on {when:yyyy-MM-dd HH:mm}.",
                category: Category,
                relatedEntityType: EntityTypeAppointment,
                relatedEntityId: appointment.AppointmentId);
        }
    }

    public async Task NotifyCancelledAsync(Models.Appointment appointment)
    {
        int? doctorUserId = await TryResolveDoctorUserIdAsync(appointment.DoctorId);
        int? patientUserId = await ResolvePatientUserIdAsync(appointment.PatientId);
        DateTime when = appointment.Date.Date.Add(appointment.Time);

        string reason;
        if (string.IsNullOrWhiteSpace(appointment.CancellationReason))
        {
            reason = string.Empty;
        }
        else
        {
            reason = $" Reason: {appointment.CancellationReason}";
        }

        if (patientUserId.HasValue)
        {
            await _notificationClient.SendAsync(
                userId: patientUserId.Value,
                title: "Appointment cancelled",
                message: $"Your appointment on {when:yyyy-MM-dd HH:mm} has been cancelled.{reason}",
                category: Category,
                relatedEntityType: EntityTypeAppointment,
                relatedEntityId: appointment.AppointmentId);
        }

        if (doctorUserId.HasValue)
        {
            await _notificationClient.SendAsync(
                userId: doctorUserId.Value,
                title: "Appointment cancelled",
                message: $"The appointment on {when:yyyy-MM-dd HH:mm} has been cancelled.{reason}",
                category: Category,
                relatedEntityType: EntityTypeAppointment,
                relatedEntityId: appointment.AppointmentId);
        }
    }

    public async Task NotifyRequestAssignedAsync(int patientUserId, int doctorProfileId, int patientRequestId)
    {
        await _notificationClient.SendAsync(
            userId: patientUserId,
            title: "Your request has been assigned to a doctor",
            message: "A doctor has been assigned to your request. You will hear back soon.",
            category: Category,
            relatedEntityType: EntityTypePatientRequest,
            relatedEntityId: patientRequestId);

        int? doctorUserId = await TryResolveDoctorUserIdAsync(doctorProfileId);
        if (doctorUserId.HasValue)
        {
            await _notificationClient.SendAsync(
                userId: doctorUserId.Value,
                title: "New patient request assigned",
                message: "You have been assigned a new patient request. Please review it.",
                category: Category,
                relatedEntityType: EntityTypePatientRequest,
                relatedEntityId: patientRequestId);
        }
    }

    public async Task NotifyRequestRespondedAsync(int patientUserId, int patientRequestId, bool completed)
    {
        string title;
        string message;
        if (completed)
        {
            title = "Your request has been resolved";
            message = "The doctor has marked your request as resolved. See the details for their notes.";
        }
        else
        {
            title = "Doctor responded to your request";
            message = "The doctor added a response to your request. Open it to see their notes.";
        }

        await _notificationClient.SendAsync(
            userId: patientUserId,
            title: title,
            message: message,
            category: Category,
            relatedEntityType: EntityTypePatientRequest,
            relatedEntityId: patientRequestId);
    }

    private async Task<int?> TryResolveDoctorUserIdAsync(int doctorProfileId)
    {
        try
        {
            Models.DoctorProfile? profile = await _doctorProfileRepository.GetByIdAsync(doctorProfileId);
            if (profile is null)
            {
                return null;
            }
            return profile.UserId;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to resolve DoctorProfile.UserId for DoctorId {DoctorId}.", doctorProfileId);
            return null;
        }
    }

    private async Task<int?> ResolvePatientUserIdAsync(int patientProfileId)
    {
        int? userId = await _patientLookup.GetUserIdByPatientIdAsync(patientProfileId);
        if (userId is null)
        {
            _logger.LogWarning(
                "Skipping patient-side appointment notification: no IAM UserId for PatientId={PatientId}.",
                patientProfileId);
        }
        return userId;
    }
}
