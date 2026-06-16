using Billing.API.Models;

namespace Billing.API.Repositories.Interfaces;

public interface IPaymentRepository
{
    Task<IEnumerable<Payment>> GetAllAsync();
    Task<IEnumerable<Payment>> GetByInvoiceIdAsync(int invoiceId);
    Task<Payment?> GetByIdAsync(int id);
    Task<decimal> GetTotalPaidByInvoiceIdAsync(int invoiceId);
    Task<Payment> AddAsync(Payment payment);
    Task<Payment> UpdateAsync(Payment payment);
}
