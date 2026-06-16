using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Patient.API.DTOs;
using Patient.API.Services.Interfaces;
using Shared.CL.DTOs;
using Shared.CL.Exceptions;

namespace Patient.API.Controllers;

[ApiController]
[Authorize]
public class RecordsController : ControllerBase
{
    private readonly IRecordService _recordService;
    private readonly IPatientService _patientService;
    private readonly IAssignmentChecker _assignmentChecker;

    public RecordsController(
        IRecordService recordService,
        IPatientService patientService,
        IAssignmentChecker assignmentChecker)
    {
        _recordService = recordService;
        _patientService = patientService;
        _assignmentChecker = assignmentChecker;
    }

    [HttpPost("api/patients/{patientId:int}/records")]
    [Authorize(Roles = "Doctor")]
    public async Task<IActionResult> Create(
        [FromRoute] int patientId,
        [FromBody] CreateRecordRequest request)
    {
        UserContext me = RequireUser();

        try
        {
            await _patientService.GetDetailAsync(patientId);
        }
        catch (NotFoundException)
        {
            return NotFound(ApiResponse<object>.Fail($"Patient {patientId} not found."));
        }

        string token = GetBearerToken();

        bool isAssigned = await _assignmentChecker.IsDoctorAssignedToPatientAsync(me.UserId, patientId, token);

        if (!isAssigned)
        {
            return StatusCode(
                403,
                ApiResponse<object>.Fail(
                    "You are not assigned to this patient. Only doctors with an existing appointment can create patient records."));
        }

        try
        {
            RecordResponse created = await _recordService.CreateAsync(patientId, request, me.UserId, me.UserName);
            return StatusCode(
                StatusCodes.Status201Created,
                ApiResponse<RecordResponse>.Ok(
                    created,
                    $"Clinical record for '{created.PatientName}' has been created successfully."));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpGet("api/records")]
    [Authorize(Roles = "Admin,ComplianceOfficer")]
    public async Task<IActionResult> GetAll(
        [FromQuery] string? status = null,
        [FromQuery] string? search = null)
    {
        IEnumerable<RecordResponse> records = await _recordService.GetAllAsync(status, search);
        string message = records.Any()
            ? "Clinical records retrieved successfully."
            : "No clinical records found.";
        return Ok(ApiResponse<IEnumerable<RecordResponse>>.Ok(records, message));
    }

    [HttpGet("api/patients/{patientId:int}/records")]
    [Authorize(Roles = "Admin,Doctor,Nurse,Patient,ComplianceOfficer")]
    public async Task<IActionResult> GetByPatient([FromRoute] int patientId)
    {
        UserContext me = RequireUser();

        if (User.IsInRole("Patient"))
        {
            PatientResponse? myProfile = await _patientService.GetMyProfileAsync(me.UserId);
            if (myProfile is null || myProfile.PatientID != patientId)
            {
                return Forbid();
            }
        }

        try
        {
            IEnumerable<RecordResponse> records = await _recordService.GetByPatientAsync(patientId);
            return Ok(ApiResponse<IEnumerable<RecordResponse>>.Ok(records, "Clinical records retrieved successfully."));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpPut("api/records/{recordId:int}")]
    [Authorize(Roles = "Doctor")]
    public async Task<IActionResult> UpdateStatus(
        [FromRoute] int recordId,
        [FromBody] UpdateRecordStatusRequest request)
    {
        UserContext me = RequireUser();

        RecordResponse record;
        try
        {
            record = await _recordService.GetByIdAsync(recordId);
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }

        try
        {
            await _patientService.GetDetailAsync(record.PatientID);
        }
        catch (NotFoundException)
        {
            return NotFound(ApiResponse<object>.Fail("Patient not found."));
        }

        string token = GetBearerToken();

        bool isAssigned = await _assignmentChecker.IsDoctorAssignedToPatientAsync(me.UserId, record.PatientID, token);

        if (!isAssigned)
        {
            return StatusCode(
                403,
                ApiResponse<object>.Fail(
                    "You are not assigned to this patient. Only doctors with an existing appointment can update patient records."));
        }

        try
        {
            RecordResponse updated = await _recordService.UpdateStatusAsync(recordId, request, me.UserId, me.UserName);
            return Ok(ApiResponse<RecordResponse>.Ok(
                updated,
                $"Record status updated to '{updated.Status}' successfully."));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }

    private string GetBearerToken()
    {
        string header = HttpContext.Request.Headers["Authorization"].ToString();
        return header.Replace("Bearer ", "", StringComparison.OrdinalIgnoreCase);
    }

    private UserContext RequireUser()
    {
        string? idClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        string name = User.FindFirst(ClaimTypes.Name)?.Value ?? "Unknown";

        if (!int.TryParse(idClaim, out int id))
        {
            throw new UnauthorizedAccessException("Invalid token: missing user id.");
        }
        return new UserContext { UserId = id, UserName = name };
    }

    private class UserContext
    {
        public int UserId { get; set; }
        public string UserName { get; set; } = string.Empty;
    }
}
