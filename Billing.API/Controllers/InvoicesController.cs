using Billing.API.DTOs;
using Billing.API.Enums;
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
public class InvoicesController : ControllerBase
{
    private const string AuditCategory = "Billing";

    private readonly IInvoiceService _invoiceService;
    private readonly IAuditClient _auditClient;

    public InvoicesController(IInvoiceService invoiceService, IAuditClient auditClient)
    {
        _invoiceService = invoiceService;
        _auditClient = auditClient;
    }

    private Task AuditAsync(string action, string target)
    {
        return _auditClient.LogAsync(action, AuditCategory, User.GetUserName(), target, User.GetUserId());
    }

    [HttpGet]
    [Authorize(Roles = "Admin,Receptionist,Patient,ComplianceOfficer")]
    public async Task<IActionResult> GetAll([FromQuery] InvoiceStatus? status, [FromQuery] int? patientId = null)
    {
        IEnumerable<InvoiceResponse> result = await _invoiceService.GetAllAsync(status, patientId);

        string message;
        if (result.Any())
        {
            message = "Invoices retrieved successfully.";
        }
        else
        {
            message = "No invoices found.";
        }
        return Ok(ApiResponse<IEnumerable<InvoiceResponse>>.Ok(result, message));
    }

    [HttpGet("{id:int}")]
    [Authorize(Roles = "Admin,Receptionist,Patient,ComplianceOfficer")]
    public async Task<IActionResult> GetById(int id)
    {
        try
        {
            InvoiceResponse result = await _invoiceService.GetByIdAsync(id);
            return Ok(ApiResponse<InvoiceResponse>.Ok(result, "Invoice retrieved successfully."));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpPost]
    [Authorize(Roles = "Admin,Receptionist")]
    public async Task<IActionResult> Create([FromBody] CreateInvoiceRequest request)
    {
        try
        {
            InvoiceResponse result = await _invoiceService.CreateAsync(request);
            await AuditAsync(
                action: "Invoice created.",
                target: $"Invoice #{result.InvoiceId} (PatientId={result.PatientId}, Amount={result.Amount:0.00}).");
            return StatusCode(
                StatusCodes.Status201Created,
                ApiResponse<InvoiceResponse>.Ok(result, "Invoice created successfully."));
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

    [HttpPut("{id:int}/cancel")]
    [Authorize(Roles = "Admin,Receptionist")]
    public async Task<IActionResult> Cancel(int id)
    {
        try
        {
            InvoiceResponse result = await _invoiceService.CancelAsync(id);
            await AuditAsync(
                action: "Invoice cancelled.",
                target: $"Invoice #{result.InvoiceId} (PatientId={result.PatientId}).");
            return Ok(ApiResponse<InvoiceResponse>.Ok(result, "Invoice cancelled successfully."));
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

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete(int id)
    {
        try
        {
            await _invoiceService.DeleteAsync(id);
            await AuditAsync(
                action: "Invoice deleted.",
                target: $"Invoice #{id}.");
            return NoContent();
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
