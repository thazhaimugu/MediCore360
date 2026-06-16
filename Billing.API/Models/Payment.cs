using Billing.API.Enums;

namespace Billing.API.Models;

public class Payment
{
    public int PaymentId { get; set; }
    public int InvoiceId { get; set; }
    public decimal Amount { get; set; }
    public DateTime Date { get; set; }
    public PaymentMethod Method { get; set; }
    public PaymentStatus Status { get; set; } = PaymentStatus.Completed;
    public string? RefundReason { get; set; }
    public bool IsDeleted { get; set; }

    public Invoice Invoice { get; set; } = null!;
}
