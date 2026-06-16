using System.Security.Claims;
using Appointment.API.DTOs;
using Appointment.API.Enums;
using Appointment.API.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Shared.CL.Audit;
using Shared.CL.DTOs;
using Shared.CL.Exceptions;
using Shared.CL.Extensions;

namespace Appointment.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class PatientRequestsController : ControllerBase
{
    private const string AuditCategory = "Complaint";

    private readonly IPatientRequestService _patientRequestService;
    private readonly IAuditClient _auditClient;

    public PatientRequestsController(
        IPatientRequestService patientRequestService,
        IAuditClient auditClient)
    {
        _patientRequestService = patientRequestService;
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
    [Authorize(Roles = "Admin,Receptionist,Doctor,Nurse,ComplianceOfficer")]
    public async Task<IActionResult> GetAll(
        [FromQuery] int? patientId = null,
        [FromQuery] PatientRequestStatus? status = null,
        [FromQuery] string? specialization = null)
    {
        IEnumerable<PatientRequestResponse> requests = await _patientRequestService.GetAllAsync(patientId, status, specialization);

        string message;
        if (requests.Any())
        {
            message = "Patient requests retrieved successfully.";
        }
        else
        {
            message = "No patient requests found.";
        }
        return Ok(ApiResponse<IEnumerable<PatientRequestResponse>>.Ok(requests, message));
    }


    [HttpGet("mine")]
    [Authorize(Roles = "Patient")]
    public async Task<IActionResult> GetMine([FromQuery] PatientRequestStatus? status = null)
    {
        int patientId = GetCurrentUserId();
        IEnumerable<PatientRequestResponse> requests = await _patientRequestService.GetAllAsync(patientId, status);

        string message = requests.Any()
            ? "Patient requests retrieved successfully."
            : "No patient requests found.";
        return Ok(ApiResponse<IEnumerable<PatientRequestResponse>>.Ok(requests, message));
    }


    [HttpGet("{id:int}")]
    [Authorize(Roles = "Admin,Receptionist,Doctor,Nurse,Patient,ComplianceOfficer")]
    public async Task<IActionResult> GetById(int id)
    {
        try
        {
            PatientRequestResponse request = await _patientRequestService.GetByIdAsync(id);
            return Ok(ApiResponse<PatientRequestResponse>.Ok(request, "Patient request retrieved successfully."));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }


    [HttpGet("assigned")]
    [Authorize(Roles = "Doctor")]
    public async Task<IActionResult> GetAssigned([FromQuery] PatientRequestStatus? status = null)
    {
        int doctorId = GetCurrentUserId();
        IEnumerable<PatientRequestResponse> requests = await _patientRequestService.GetByDoctorAsync(doctorId, status);

        string message;
        if (requests.Any())
        {
            message = "Assigned patient requests retrieved successfully.";
        }
        else
        {
            message = "No assigned patient requests found.";
        }
        return Ok(ApiResponse<IEnumerable<PatientRequestResponse>>.Ok(requests, message));
    }


    [HttpPost]
    [Authorize(Roles = "Patient")]
    public async Task<IActionResult> Create([FromBody] CreatePatientRequestRequest request)
    {
        int patientId = GetCurrentUserId();
        PatientRequestResponse created = await _patientRequestService.CreateAsync(patientId, request);
        await AuditAsync(
            action: "Patient complaint submitted.",
            target: $"Request #{created.PatientRequestId} (PatientId={created.PatientId}).");
        return StatusCode(
            StatusCodes.Status201Created,
            ApiResponse<PatientRequestResponse>.Ok(created, "Patient request submitted successfully."));
    }


    [HttpPut("{id:int}/assign")]
    [Authorize(Roles = "Admin,Receptionist")]
    public async Task<IActionResult> Assign(int id, [FromBody] AssignPatientRequestRequest request)
    {
        try
        {
            PatientRequestResponse assigned = await _patientRequestService.AssignAsync(id, request);
            await AuditAsync(
                action: "Patient complaint assigned to doctor.",
                target: $"Request #{assigned.PatientRequestId} → DoctorId={assigned.AssignedDoctorId}.");
            return Ok(ApiResponse<PatientRequestResponse>.Ok(assigned, "Patient request assigned successfully."));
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


    [HttpPut("{id:int}/respond")]
    [Authorize(Roles = "Doctor")]
    public async Task<IActionResult> Respond(int id, [FromBody] DoctorRespondRequest request)
    {
        int doctorId = GetCurrentUserId();
        try
        {
            PatientRequestResponse updated = await _patientRequestService.RespondAsync(id, doctorId, request);
            string statusLabel = request.MarkAsCompleted ? "resolved" : "reviewed";
            await AuditAsync(
                action: $"Doctor {statusLabel} a patient complaint.",
                target: $"Request #{updated.PatientRequestId} (PatientId={updated.PatientId}).");
            return Ok(ApiResponse<PatientRequestResponse>.Ok(updated, "Response recorded successfully."));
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
    public async Task<IActionResult> Cancel(int id, [FromBody] CancelPatientRequestRequest request)
    {
        try
        {
            PatientRequestResponse cancelled = await _patientRequestService.CancelAsync(id, request);
            await AuditAsync(
                action: "Patient complaint cancelled.",
                target: $"Request #{cancelled.PatientRequestId}.");
            return Ok(ApiResponse<PatientRequestResponse>.Ok(cancelled, "Patient request cancelled successfully."));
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

    private int GetCurrentUserId()
    {
        string? claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!int.TryParse(claim, out int id))
        {
            throw new UnauthorizedAccessException("Invalid token: missing user id.");
        }
        return id;
    }
}
