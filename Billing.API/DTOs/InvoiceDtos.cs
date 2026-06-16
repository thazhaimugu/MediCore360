using System.ComponentModel.DataAnnotations;
using Billing.API.Enums;

namespace Billing.API.DTOs;

public class CreateInvoiceRequest
{
    [Required] public int PatientId { get; set; }
    [Required] public decimal Amount { get; set; }
    [Required] public DateTime Date { get; set; }
}

public class InvoiceResponse
{
    public int InvoiceId { get; set; }
    public int PatientId { get; set; }
    public decimal Amount { get; set; }
    public DateTime Date { get; set; }
    public InvoiceStatus Status { get; set; }
}
