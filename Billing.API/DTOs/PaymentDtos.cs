using System.ComponentModel.DataAnnotations;
using Billing.API.Enums;

namespace Billing.API.DTOs;

public class CreatePaymentRequest
{
    [Required] public int InvoiceId { get; set; }
    [Required] public decimal Amount { get; set; }
    [Required] public DateTime Date { get; set; }
    [Required] public PaymentMethod Method { get; set; }
}

public class RefundPaymentRequest
{
    [MaxLength(500)] public string? Reason { get; set; }
}

public class PaymentResponse
{
    public int PaymentId { get; set; }
    public int InvoiceId { get; set; }
    public decimal Amount { get; set; }
    public DateTime Date { get; set; }
    public PaymentMethod Method { get; set; }
    public PaymentStatus Status { get; set; }
    public string? RefundReason { get; set; }
}
