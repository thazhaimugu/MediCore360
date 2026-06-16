using Microsoft.Extensions.Logging;
using Prescription.API.Services.Interfaces;
using Shared.CL.Notifications;
using Shared.CL.PatientLookup;

namespace Prescription.API.Services;

public class PrescriptionNotifier : IPrescriptionNotifier
{
    private const string Category = "Prescription";
    private const string EntityType = "Prescription";

    private readonly INotificationClient _notificationClient;
    private readonly IPatientLookupClient _patientLookup;
    private readonly ILogger<PrescriptionNotifier> _logger;

    public PrescriptionNotifier(
        INotificationClient notificationClient,
        IPatientLookupClient patientLookup,
        ILogger<PrescriptionNotifier> logger)
    {
        _notificationClient = notificationClient;
        _patientLookup = patientLookup;
        _logger = logger;
    }

    public async Task NotifyPrescriptionCreatedAsync(Models.Prescription p)
    {
        int? userId = await ResolveUserIdAsync(p.PatientId);
        if (userId is null) return;
        await _notificationClient.SendAsync(
            userId: userId.Value,
            title: "New prescription issued",
            message: $"A new prescription was issued: {p.Medication} ({p.Dosage}).",
            category: Category,
            relatedEntityType: EntityType,
            relatedEntityId: p.PrescriptionId);
    }

    public async Task NotifyPrescriptionCancelledAsync(Models.Prescription p)
    {
        int? userId = await ResolveUserIdAsync(p.PatientId);
        if (userId is null) return;
        await _notificationClient.SendAsync(
            userId: userId.Value,
            title: "Prescription cancelled",
            message: $"Your prescription for {p.Medication} has been cancelled.",
            category: Category,
            relatedEntityType: EntityType,
            relatedEntityId: p.PrescriptionId);
    }

    public async Task NotifyPrescriptionRenewedAsync(Models.Prescription renewed)
    {
        int? userId = await ResolveUserIdAsync(renewed.PatientId);
        if (userId is null) return;
        await _notificationClient.SendAsync(
            userId: userId.Value,
            title: "Prescription renewed",
            message: $"Your prescription for {renewed.Medication} ({renewed.Dosage}) has been renewed (new date {renewed.Date:yyyy-MM-dd}).",
            category: Category,
            relatedEntityType: EntityType,
            relatedEntityId: renewed.PrescriptionId);
    }

    private async Task<int?> ResolveUserIdAsync(int patientId)
    {
        int? userId = await _patientLookup.GetUserIdByPatientIdAsync(patientId);
        if (userId is null)
        {
            _logger.LogWarning(
                "Skipping prescription notification: no IAM UserId for PatientId={PatientId}.",
                patientId);
        }
        return userId;
    }
}
