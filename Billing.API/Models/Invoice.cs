using Billing.API.Enums;

namespace Billing.API.Models;

public class Invoice
{
    public int InvoiceId { get; set; }
    public int PatientId { get; set; }
    public decimal Amount { get; set; }
    public DateTime Date { get; set; }
    public InvoiceStatus Status { get; set; } = InvoiceStatus.Pending;
    public bool IsDeleted { get; set; }

    public ICollection<Payment> Payments { get; set; } = new List<Payment>();
}
