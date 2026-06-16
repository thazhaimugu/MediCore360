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
public class AppointmentsController : ControllerBase
{
    private const string AuditCategory = "Appointment";

    private readonly IAppointmentService _appointmentService;
    private readonly IDoctorProfileService _doctorProfileService;
    private readonly IAuditClient _auditClient;

    public AppointmentsController(
        IAppointmentService appointmentService,
        IDoctorProfileService doctorProfileService,
        IAuditClient auditClient)
    {
        _appointmentService = appointmentService;
        _doctorProfileService = doctorProfileService;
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
    [Authorize(Roles = "Admin,Doctor,Nurse,Receptionist,Patient,ComplianceOfficer")]
    public async Task<IActionResult> GetAll(
        [FromQuery] int? patientId = null,
        [FromQuery] int? doctorId = null,
        [FromQuery] AppointmentStatus? status = null,
        [FromQuery] DateTime? dateFrom = null,
        [FromQuery] DateTime? dateTo = null)
    {
        IEnumerable<AppointmentResponse> appointments = await _appointmentService.GetAllAsync(patientId, doctorId, status, dateFrom, dateTo);

        string message;
        if (appointments.Any())
        {
            message = "Appointments retrieved successfully.";
        }
        else
        {
            message = "No appointments found.";
        }
        return Ok(ApiResponse<IEnumerable<AppointmentResponse>>.Ok(appointments, message));
    }


    [HttpGet("{id:int}")]
    [Authorize(Roles = "Admin,Doctor,Nurse,Receptionist,Patient,ComplianceOfficer")]
    public async Task<IActionResult> GetById(int id)
    {
        try
        {
            AppointmentResponse appointment = await _appointmentService.GetByIdAsync(id);
            return Ok(ApiResponse<AppointmentResponse>.Ok(appointment, "Appointment retrieved successfully."));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }


    [HttpPost]
    [Authorize(Roles = "Admin,Receptionist")]
    public async Task<IActionResult> Create([FromBody] CreateAppointmentRequest request)
    {
        try
        {
            AppointmentResponse created = await _appointmentService.CreateAsync(request);
            await AuditAsync(
                action: "Appointment booked.",
                target: $"Appointment #{created.AppointmentId} (PatientId={created.PatientId}, DoctorId={created.DoctorId}, {created.Date:yyyy-MM-dd} {created.Time:hh\\:mm}).");
            return StatusCode(
                StatusCodes.Status201Created,
                ApiResponse<AppointmentResponse>.Ok(created, "Appointment created successfully."));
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


    [HttpPut("{id:int}/complete")]
    [Authorize(Roles = "Doctor")]
    public async Task<IActionResult> Complete(int id)
    {
        string? claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!int.TryParse(claim, out int userId))
        {
            return Unauthorized(ApiResponse<object>.Fail("Invalid token: missing user id."));
        }

        DoctorProfileResponse? profile = await _doctorProfileService.GetMyProfileAsync(userId);
        if (profile is null)
        {
            return BadRequest(ApiResponse<object>.Fail(
                "Doctor profile not found. Set it up before completing appointments."));
        }

        try
        {
            AppointmentResponse updated = await _appointmentService.CompleteAsync(id, profile.DoctorId);
            await AuditAsync(
                action: "Appointment completed.",
                target: $"Appointment #{updated.AppointmentId} (PatientId={updated.PatientId}).");
            return Ok(ApiResponse<AppointmentResponse>.Ok(updated, "Appointment marked as completed."));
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


    [HttpPut("{id:int}/reschedule")]
    [Authorize(Roles = "Admin,Receptionist")]
    public async Task<IActionResult> Reschedule(int id, [FromBody] RescheduleAppointmentRequest request)
    {
        try
        {
            AppointmentResponse rescheduled = await _appointmentService.RescheduleAsync(id, request);
            await AuditAsync(
                action: "Appointment rescheduled.",
                target: $"Appointment #{rescheduled.AppointmentId} → {rescheduled.Date:yyyy-MM-dd} {rescheduled.Time:hh\\:mm}.");
            return Ok(ApiResponse<AppointmentResponse>.Ok(rescheduled, "Appointment rescheduled successfully."));
        }
        catch (NotFoundException ex) { return NotFound(ApiResponse<object>.Fail(ex.Message)); }
        catch (DomainException ex)   { return BadRequest(ApiResponse<object>.Fail(ex.Message)); }
    }


    [HttpPut("{id:int}/cancel")]
    [Authorize(Roles = "Admin,Doctor,Receptionist")]
    public async Task<IActionResult> Cancel(int id, [FromBody] CancelAppointmentRequest request)
    {
        try
        {
            AppointmentResponse cancelled = await _appointmentService.CancelAsync(id, request);
            string reasonSuffix = string.IsNullOrWhiteSpace(cancelled.CancellationReason)
                ? string.Empty
                : $" Reason: {cancelled.CancellationReason}.";
            await AuditAsync(
                action: "Appointment cancelled.",
                target: $"Appointment #{cancelled.AppointmentId} (PatientId={cancelled.PatientId}).{reasonSuffix}");
            return Ok(ApiResponse<AppointmentResponse>.Ok(cancelled, "Appointment cancelled successfully."));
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
