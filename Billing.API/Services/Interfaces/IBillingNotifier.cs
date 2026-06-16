using Billing.API.Models;

namespace Billing.API.Services.Interfaces;

public interface IBillingNotifier
{
    Task NotifyInvoiceCreatedAsync(Invoice invoice);
    Task NotifyInvoiceCancelledAsync(Invoice invoice);
    Task NotifyPaymentRecordedAsync(Payment payment, int patientUserId);
    Task NotifyPaymentRefundedAsync(Payment payment, int patientUserId);
}
