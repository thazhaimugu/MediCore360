using Billing.API.DTOs;
using Billing.API.Enums;

namespace Billing.API.Services.Interfaces;

public interface IInvoiceService
{
    Task<IEnumerable<InvoiceResponse>> GetAllAsync(InvoiceStatus? status, int? patientId = null);
    Task<InvoiceResponse> GetByIdAsync(int id);
    Task<InvoiceResponse> CreateAsync(CreateInvoiceRequest request);
    Task<InvoiceResponse> CancelAsync(int id);
    Task DeleteAsync(int id);
}
