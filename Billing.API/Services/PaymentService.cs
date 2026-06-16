using Billing.API.DTOs;
using Billing.API.Enums;
using Billing.API.Models;
using Billing.API.Repositories.Interfaces;
using Billing.API.Services.Interfaces;
using Shared.CL.Exceptions;

namespace Billing.API.Services;

public class PaymentService : IPaymentService
{
    private readonly IPaymentRepository _paymentRepository;
    private readonly IInvoiceRepository _invoiceRepository;
    private readonly IBillingNotifier _notifier;

    public PaymentService(
        IPaymentRepository paymentRepository,
        IInvoiceRepository invoiceRepository,
        IBillingNotifier notifier)
    {
        _paymentRepository = paymentRepository;
        _invoiceRepository = invoiceRepository;
        _notifier = notifier;
    }

    public async Task<IEnumerable<PaymentResponse>> GetAllAsync()
    {
        IEnumerable<Payment> payments = await _paymentRepository.GetAllAsync();
        return payments.Select(MapToResponse);
    }

    public async Task<IEnumerable<PaymentResponse>> GetByInvoiceIdAsync(int invoiceId)
    {
        Invoice? invoice = await _invoiceRepository.GetByIdAsync(invoiceId);
        if (invoice is null)
        {
            throw new NotFoundException(nameof(Invoice), invoiceId);
        }

        IEnumerable<Payment> payments = await _paymentRepository.GetByInvoiceIdAsync(invoiceId);
        return payments.Select(MapToResponse);
    }

    public async Task<PaymentResponse> GetByIdAsync(int id)
    {
        Payment? payment = await _paymentRepository.GetByIdAsync(id);
        if (payment is null)
        {
            throw new NotFoundException(nameof(Payment), id);
        }
        return MapToResponse(payment);
    }

    public async Task<PaymentResponse> CreateAsync(CreatePaymentRequest request)
    {
        Invoice? invoice = await _invoiceRepository.GetByIdAsync(request.InvoiceId);
        if (invoice is null)
        {
            throw new NotFoundException(nameof(Invoice), request.InvoiceId);
        }

        if (invoice.Status == InvoiceStatus.Cancelled)
        {
            throw new DomainException("Cannot add a payment to a cancelled invoice.");
        }

        decimal totalPaid = await _paymentRepository.GetTotalPaidByInvoiceIdAsync(request.InvoiceId);
        decimal remaining = invoice.Amount - totalPaid;

        if (request.Amount <= 0)
        {
            throw new DomainException("Amount", "Payment amount must be greater than zero.");
        }

        if (request.Amount > remaining)
        {
            throw new DomainException(
                "Amount",
                $"Payment amount ({request.Amount:C}) exceeds the remaining invoice balance ({remaining:C}).");
        }

        Payment payment = new Payment
        {
            InvoiceId = request.InvoiceId,
            Amount = request.Amount,
            Date = request.Date,
            Method = request.Method,
            Status = PaymentStatus.Completed
        };

        Payment created = await _paymentRepository.AddAsync(payment);

        decimal newTotalPaid = totalPaid + created.Amount;
        if (newTotalPaid >= invoice.Amount)
        {
            invoice.Status = InvoiceStatus.Paid;
        }
        else if (newTotalPaid > 0)
        {
            invoice.Status = InvoiceStatus.PartiallyPaid;
        }

        await _invoiceRepository.UpdateAsync(invoice);

        await _notifier.NotifyPaymentRecordedAsync(created, invoice.PatientId);

        return MapToResponse(created);
    }

    public async Task<PaymentResponse> RefundAsync(int id, RefundPaymentRequest request)
    {
        Payment? payment = await _paymentRepository.GetByIdAsync(id);
        if (payment is null)
        {
            throw new NotFoundException(nameof(Payment), id);
        }

        if (payment.Status == PaymentStatus.Refunded)
        {
            throw new DomainException("Status", "Payment has already been refunded.");
        }

        if (payment.Status != PaymentStatus.Completed)
        {
            throw new DomainException("Status", "Only completed payments can be refunded.");
        }

        payment.Status = PaymentStatus.Refunded;
        payment.RefundReason = request.Reason;
        await _paymentRepository.UpdateAsync(payment);

        Invoice? invoice = await _invoiceRepository.GetByIdAsync(payment.InvoiceId);
        if (invoice is not null)
        {
            decimal totalPaid = await _paymentRepository.GetTotalPaidByInvoiceIdAsync(payment.InvoiceId);

            if (totalPaid <= 0)
            {
                invoice.Status = InvoiceStatus.Pending;
            }
            else if (totalPaid >= invoice.Amount)
            {
                invoice.Status = InvoiceStatus.Paid;
            }
            else
            {
                invoice.Status = InvoiceStatus.PartiallyPaid;
            }

            await _invoiceRepository.UpdateAsync(invoice);

            await _notifier.NotifyPaymentRefundedAsync(payment, invoice.PatientId);
        }

        return MapToResponse(payment);
    }

    private static PaymentResponse MapToResponse(Payment payment)
    {
        return new PaymentResponse
        {
            PaymentId = payment.PaymentId,
            InvoiceId = payment.InvoiceId,
            Amount = payment.Amount,
            Date = payment.Date,
            Method = payment.Method,
            Status = payment.Status,
            RefundReason = payment.RefundReason
        };
    }
}
