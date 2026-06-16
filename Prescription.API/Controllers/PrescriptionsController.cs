using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Prescription.API.DTOs;
using Prescription.API.Enums;
using Prescription.API.Services.Interfaces;
using Shared.CL.Audit;
using Shared.CL.DTOs;
using Shared.CL.Exceptions;
using Shared.CL.Extensions;

namespace Prescription.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PrescriptionsController : ControllerBase
{
    private const string AuditCategory = "Record";

    private readonly IPrescriptionService _prescriptionService;
    private readonly IAuditClient _auditClient;

    public PrescriptionsController(
        IPrescriptionService prescriptionService,
        IAuditClient auditClient)
    {
        _prescriptionService = prescriptionService;
        _auditClient = auditClient;
    }

    private Task AuditAsync(string action, string target)
    {
        return _auditClient.LogAsync(
            action: action,
            category: AuditCategory,
            actor: User.GetUserName(),
            target: target,
            userId: User.GetUserId());
    }

    [HttpGet]
    [Authorize(Roles = "Admin,Doctor,Nurse,Patient,ComplianceOfficer")]
    public async Task<IActionResult> GetAll(
        [FromQuery] int? patientId,
        [FromQuery] int? doctorId,
        [FromQuery] PrescriptionStatus? status)
    {
        IEnumerable<PrescriptionResponse> result = await _prescriptionService.GetAllAsync(patientId, doctorId, status);

        string message;
        if (result.Any())
        {
            message = "Prescriptions retrieved successfully.";
        }
        else
        {
            message = "No prescriptions found.";
        }
        return Ok(ApiResponse<IEnumerable<PrescriptionResponse>>.Ok(result, message));
    }

    [HttpGet("{id:int}")]
    [Authorize(Roles = "Admin,Doctor,Nurse,Patient,ComplianceOfficer")]
    public async Task<IActionResult> GetById(int id)
    {
        try
        {
            PrescriptionResponse result = await _prescriptionService.GetByIdAsync(id);
            return Ok(ApiResponse<PrescriptionResponse>.Ok(result, "Prescription retrieved successfully."));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpPost]
    [Authorize(Roles = "Doctor")]
    public async Task<IActionResult> Create([FromBody] CreatePrescriptionRequest request)
    {
        try
        {
            PrescriptionResponse result = await _prescriptionService.CreateAsync(request);
            await AuditAsync(
                action: "Prescription created.",
                target: $"Prescription #{result.PrescriptionId} (PatientId={result.PatientId}, Medication='{result.Medication}').");
            return StatusCode(
                StatusCodes.Status201Created,
                ApiResponse<PrescriptionResponse>.Ok(result, "Prescription created successfully."));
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
    [Authorize(Roles = "Doctor")]
    public async Task<IActionResult> Cancel(int id)
    {
        try
        {
            PrescriptionResponse result = await _prescriptionService.CancelAsync(id);
            await AuditAsync(
                action: "Prescription cancelled.",
                target: $"Prescription #{result.PrescriptionId} (PatientId={result.PatientId}).");
            return Ok(ApiResponse<PrescriptionResponse>.Ok(result, "Prescription cancelled successfully."));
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

    [HttpPost("{id:int}/renew")]
    [Authorize(Roles = "Doctor")]
    public async Task<IActionResult> Renew(int id, [FromBody] RenewPrescriptionRequest request)
    {
        try
        {
            PrescriptionResponse result = await _prescriptionService.RenewAsync(id, request);
            await AuditAsync(
                action: "Prescription renewed.",
                target: $"Original #{id} → new #{result.PrescriptionId} (PatientId={result.PatientId}).");
            return StatusCode(
                StatusCodes.Status201Created,
                ApiResponse<PrescriptionResponse>.Ok(result, "Prescription renewed successfully."));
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
