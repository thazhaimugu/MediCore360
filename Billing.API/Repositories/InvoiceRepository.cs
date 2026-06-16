using Billing.API.Data;
using Billing.API.Enums;
using Billing.API.Models;
using Billing.API.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;
using Shared.CL.Exceptions;

namespace Billing.API.Repositories;

public class InvoiceRepository : IInvoiceRepository
{
    private readonly BillingDbContext _context;

    public InvoiceRepository(BillingDbContext context)
    {
        _context = context;
    }

    public async Task<IEnumerable<Invoice>> GetAllAsync(InvoiceStatus? status, int? patientId = null)
    {
        IQueryable<Invoice> query = _context.Invoices.Include(i => i.Payments).AsQueryable();

        if (status.HasValue)
            query = query.Where(i => i.Status == status.Value);

        if (patientId.HasValue)
            query = query.Where(i => i.PatientId == patientId.Value);

        return await query.OrderByDescending(i => i.Date).ToListAsync();
    }

    public async Task<Invoice?> GetByIdAsync(int id)
    {
        return await _context.Invoices
            .Include(i => i.Payments)
            .FirstOrDefaultAsync(i => i.InvoiceId == id);
    }

    public async Task<Invoice> AddAsync(Invoice invoice)
    {
        _context.Invoices.Add(invoice);
        await _context.SaveChangesAsync();
        return invoice;
    }

    public async Task<Invoice> UpdateAsync(Invoice invoice)
    {
        _context.Invoices.Update(invoice);
        await _context.SaveChangesAsync();
        return invoice;
    }

    public async Task SoftDeleteAsync(int id)
    {
        Invoice? invoice = await _context.Invoices.FindAsync(id);
        if (invoice is null)
        {
            throw new NotFoundException(nameof(Invoice), id);
        }

        invoice.IsDeleted = true;
        await _context.SaveChangesAsync();
    }
}
