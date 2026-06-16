using Billing.API.DTOs;

namespace Billing.API.Services.Interfaces;

public interface IPaymentService
{
    Task<IEnumerable<PaymentResponse>> GetAllAsync();
    Task<IEnumerable<PaymentResponse>> GetByInvoiceIdAsync(int invoiceId);
    Task<PaymentResponse> GetByIdAsync(int id);
    Task<PaymentResponse> CreateAsync(CreatePaymentRequest request);
    Task<PaymentResponse> RefundAsync(int id, RefundPaymentRequest request);
}
