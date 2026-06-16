using Billing.API.Enums;
using Billing.API.Models;

namespace Billing.API.Repositories.Interfaces;

public interface IInvoiceRepository
{
    Task<IEnumerable<Invoice>> GetAllAsync(InvoiceStatus? status, int? patientId = null);
    Task<Invoice?> GetByIdAsync(int id);
    Task<Invoice> AddAsync(Invoice invoice);
    Task<Invoice> UpdateAsync(Invoice invoice);
    Task SoftDeleteAsync(int id);
}
