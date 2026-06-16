using Billing.API.Models;
using Billing.API.Services.Interfaces;
using Microsoft.Extensions.Logging;
using Shared.CL.Notifications;
using Shared.CL.PatientLookup;

namespace Billing.API.Services;

public class BillingNotifier : IBillingNotifier
{
    private const string Category = "Billing";
    private const string EntityTypeInvoice = "Invoice";
    private const string EntityTypePayment = "Payment";

    private readonly INotificationClient _notificationClient;
    private readonly IPatientLookupClient _patientLookup;
    private readonly ILogger<BillingNotifier> _logger;

    public BillingNotifier(
        INotificationClient notificationClient,
        IPatientLookupClient patientLookup,
        ILogger<BillingNotifier> logger)
    {
        _notificationClient = notificationClient;
        _patientLookup = patientLookup;
        _logger = logger;
    }

    public async Task NotifyInvoiceCreatedAsync(Invoice invoice)
    {
        int? userId = await ResolveUserIdAsync(invoice.PatientId);
        if (userId is null) return;
        await _notificationClient.SendAsync(
            userId: userId.Value,
            title: "New invoice issued",
            message: $"An invoice of {invoice.Amount:C} has been issued (due date {invoice.Date:yyyy-MM-dd}).",
            category: Category,
            relatedEntityType: EntityTypeInvoice,
            relatedEntityId: invoice.InvoiceId);
    }

    public async Task NotifyInvoiceCancelledAsync(Invoice invoice)
    {
        int? userId = await ResolveUserIdAsync(invoice.PatientId);
        if (userId is null) return;
        await _notificationClient.SendAsync(
            userId: userId.Value,
            title: "Invoice cancelled",
            message: $"Invoice #{invoice.InvoiceId} for {invoice.Amount:C} has been cancelled.",
            category: Category,
            relatedEntityType: EntityTypeInvoice,
            relatedEntityId: invoice.InvoiceId);
    }

    public Task NotifyPaymentRecordedAsync(Payment payment, int patientUserId)
    {
        return _notificationClient.SendAsync(
            userId: patientUserId,
            title: "Payment received",
            message: $"A payment of {payment.Amount:C} was recorded against invoice #{payment.InvoiceId}.",
            category: Category,
            relatedEntityType: EntityTypePayment,
            relatedEntityId: payment.PaymentId);
    }

    public Task NotifyPaymentRefundedAsync(Payment payment, int patientUserId)
    {
        string reason;
        if (string.IsNullOrWhiteSpace(payment.RefundReason))
        {
            reason = string.Empty;
        }
        else
        {
            reason = $" Reason: {payment.RefundReason}";
        }

        return _notificationClient.SendAsync(
            userId: patientUserId,
            title: "Payment refunded",
            message: $"A refund of {payment.Amount:C} was processed for invoice #{payment.InvoiceId}.{reason}",
            category: Category,
            relatedEntityType: EntityTypePayment,
            relatedEntityId: payment.PaymentId);
    }

    // Invoice.PatientId is the Patient.API profile PK, not the IAM UserId — must resolve via Patient.API.
    private async Task<int?> ResolveUserIdAsync(int patientId)
    {
        int? userId = await _patientLookup.GetUserIdByPatientIdAsync(patientId);
        if (userId is null)
        {
            _logger.LogWarning(
                "Skipping billing notification: no IAM UserId for PatientId={PatientId}.",
                patientId);
        }
        return userId;
    }
}
