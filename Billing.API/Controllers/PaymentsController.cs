using Billing.API.DTOs;
using Billing.API.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Shared.CL.Audit;
using Shared.CL.DTOs;
using Shared.CL.Exceptions;
using Shared.CL.Extensions;

namespace Billing.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PaymentsController : ControllerBase
{
    private const string AuditCategory = "Billing";

    private readonly IPaymentService _paymentService;
    private readonly IAuditClient _auditClient;

    public PaymentsController(IPaymentService paymentService, IAuditClient auditClient)
    {
        _paymentService = paymentService;
        _auditClient = auditClient;
    }

    private Task AuditAsync(string action, string target)
    {
        return _auditClient.LogAsync(action, AuditCategory, User.GetUserName(), target, User.GetUserId());
    }

    [HttpGet]
    [Authorize(Roles = "Admin,Receptionist,ComplianceOfficer")]
    public async Task<IActionResult> GetAll()
    {
        IEnumerable<PaymentResponse> result = await _paymentService.GetAllAsync();

        string message;
        if (result.Any())
        {
            message = "Payments retrieved successfully.";
        }
        else
        {
            message = "No payments found.";
        }
        return Ok(ApiResponse<IEnumerable<PaymentResponse>>.Ok(result, message));
    }

    [HttpGet("{invoiceId:int}")]
    [Authorize(Roles = "Admin,Receptionist,Patient,ComplianceOfficer")]
    public async Task<IActionResult> GetByInvoice(int invoiceId)
    {
        try
        {
            IEnumerable<PaymentResponse> result = await _paymentService.GetByInvoiceIdAsync(invoiceId);

            string message;
            if (result.Any())
            {
                message = "Payments retrieved successfully.";
            }
            else
            {
                message = "No payments found.";
            }
            return Ok(ApiResponse<IEnumerable<PaymentResponse>>.Ok(result, message));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpPost]
    [Authorize(Roles = "Admin,Receptionist,Patient")]
    public async Task<IActionResult> Create([FromBody] CreatePaymentRequest request)
    {
        try
        {
            PaymentResponse result = await _paymentService.CreateAsync(request);
            await AuditAsync(
                action: "Payment recorded.",
                target: $"Payment #{result.PaymentId} (InvoiceId={result.InvoiceId}, Amount={result.Amount:0.00}, Method={result.Method}).");
            return StatusCode(
                StatusCodes.Status201Created,
                ApiResponse<PaymentResponse>.Ok(result, "Payment recorded successfully."));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
        catch (DomainException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpPut("{id:int}/refund")]
    [Authorize(Roles = "Admin,Receptionist")]
    public async Task<IActionResult> Refund(int id, [FromBody] RefundPaymentRequest request)
    {
        try
        {
            PaymentResponse result = await _paymentService.RefundAsync(id, request);
            string reasonSuffix = string.IsNullOrWhiteSpace(result.RefundReason)
                ? string.Empty
                : $" Reason: {result.RefundReason}.";
            await AuditAsync(
                action: "Payment refunded.",
                target: $"Payment #{result.PaymentId} (InvoiceId={result.InvoiceId}).{reasonSuffix}");
            return Ok(ApiResponse<PaymentResponse>.Ok(result, "Payment refunded successfully."));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
        catch (DomainException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }
}
