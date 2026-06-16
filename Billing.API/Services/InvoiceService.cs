using Billing.API.DTOs;
using Billing.API.Enums;
using Billing.API.Models;
using Billing.API.Repositories.Interfaces;
using Billing.API.Services.Interfaces;
using Shared.CL.Exceptions;

namespace Billing.API.Services;

public class InvoiceService : IInvoiceService
{
    private readonly IInvoiceRepository _invoiceRepository;
    private readonly IBillingNotifier _notifier;

    public InvoiceService(IInvoiceRepository invoiceRepository, IBillingNotifier notifier)
    {
        _invoiceRepository = invoiceRepository;
        _notifier = notifier;
    }

    public async Task<IEnumerable<InvoiceResponse>> GetAllAsync(InvoiceStatus? status, int? patientId = null)
    {
        IEnumerable<Invoice> invoices = await _invoiceRepository.GetAllAsync(status, patientId);
        return invoices.Select(MapToResponse);
    }

    public async Task<InvoiceResponse> GetByIdAsync(int id)
    {
        Invoice? invoice = await _invoiceRepository.GetByIdAsync(id);
        if (invoice is null)
        {
            throw new NotFoundException(nameof(Invoice), id);
        }
        return MapToResponse(invoice);
    }

    public async Task<InvoiceResponse> CreateAsync(CreateInvoiceRequest request)
    {
        Invoice invoice = new Invoice
        {
            PatientId = request.PatientId,
            Amount = request.Amount,
            Date = request.Date,
            Status = InvoiceStatus.Pending
        };

        Invoice created = await _invoiceRepository.AddAsync(invoice);

        await _notifier.NotifyInvoiceCreatedAsync(created);

        return MapToResponse(created);
    }

    public async Task<InvoiceResponse> CancelAsync(int id)
    {
        Invoice? invoice = await _invoiceRepository.GetByIdAsync(id);
        if (invoice is null)
        {
            throw new NotFoundException(nameof(Invoice), id);
        }

        if (invoice.Status == InvoiceStatus.Cancelled)
        {
            throw new DomainException("Status", "Invoice is already cancelled.");
        }

        if (invoice.Status == InvoiceStatus.Paid)
        {
            throw new DomainException("Status", "Cannot cancel a fully paid invoice.");
        }

        if (invoice.Status == InvoiceStatus.PartiallyPaid)
        {
            throw new DomainException("Status", "Cannot cancel an invoice with existing payments. Refund all payments first.");
        }

        invoice.Status = InvoiceStatus.Cancelled;
        Invoice updated = await _invoiceRepository.UpdateAsync(invoice);

        await _notifier.NotifyInvoiceCancelledAsync(updated);

        return MapToResponse(updated);
    }

    public async Task DeleteAsync(int id)
    {
        Invoice? invoice = await _invoiceRepository.GetByIdAsync(id);
        if (invoice is null)
        {
            throw new NotFoundException(nameof(Invoice), id);
        }

        if (invoice.Status == InvoiceStatus.Paid || invoice.Status == InvoiceStatus.PartiallyPaid)
        {
            throw new DomainException(
                "Status",
                $"Cannot delete a {invoice.Status} invoice. Refund all payments first, then cancel before deleting.");
        }

        await _invoiceRepository.SoftDeleteAsync(invoice.InvoiceId);
    }

    private static InvoiceResponse MapToResponse(Invoice invoice)
    {
        return new InvoiceResponse
        {
            InvoiceId = invoice.InvoiceId,
            PatientId = invoice.PatientId,
            Amount = invoice.Amount,
            Date = invoice.Date,
            Status = invoice.Status
        };
    }
}
