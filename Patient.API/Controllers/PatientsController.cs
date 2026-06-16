using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Patient.API.DTOs;
using Patient.API.Services.Interfaces;
using Shared.CL.DTOs;
using Shared.CL.Exceptions;

namespace Patient.API.Controllers;

[ApiController]
[Route("api/patients")]
[Authorize]
public class PatientsController : ControllerBase
{
    private readonly IPatientService _patientService;

    public PatientsController(IPatientService patientService)
    {
        _patientService = patientService;
    }

    [HttpGet("profile")]
    [Authorize(Roles = "Patient")]
    public async Task<IActionResult> GetProfile()
    {
        UserContext me = RequireUser();
        PatientResponse? profile = await _patientService.GetMyProfileAsync(me.UserId);
        if (profile is null)
        {
            return NotFound(ApiResponse<object>.Fail(
                "No patient profile found for this account. Please create your profile first."));
        }
        return Ok(ApiResponse<PatientResponse>.Ok(profile, "Patient profile retrieved successfully."));
    }

    [HttpPut("profile")]
    [Authorize(Roles = "Patient")]
    public async Task<IActionResult> UpsertProfile([FromBody] UpdateMyProfileRequest request)
    {
        UserContext me = RequireUser();
        try
        {
            PatientResponse result = await _patientService.UpsertMyProfileAsync(request, me.UserId, me.UserName);
            return Ok(ApiResponse<PatientResponse>.Ok(result, "Patient profile saved successfully."));
        }
        catch (DomainException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Archive([FromRoute] int id)
    {
        UserContext me = RequireUser();
        try
        {
            await _patientService.ArchiveAsync(id, me.UserId);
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

    [HttpGet("{id:int}")]
    [Authorize(Roles = "Admin,Doctor,Nurse,Receptionist,ComplianceOfficer")]
    public async Task<IActionResult> GetById([FromRoute] int id)
    {
        try
        {
            PatientResponse result = await _patientService.GetByIdAsync(id);
            return Ok(ApiResponse<PatientResponse>.Ok(result, "Patient retrieved successfully."));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpGet]
    [Authorize(Roles = "Admin,Doctor,Nurse,Receptionist,ComplianceOfficer")]
    public async Task<IActionResult> Search(
        [FromQuery] int page = 1,
        [FromQuery] int pageSize = 20,
        [FromQuery] string? search = null)
    {
        PagedResponse<PatientResponse> result = await _patientService.SearchAsync(page, pageSize, search);

        string message;
        if (result.TotalCount == 0)
        {
            message = "No patients found.";
        }
        else
        {
            message = "Patients retrieved successfully.";
        }
        return Ok(ApiResponse<PagedResponse<PatientResponse>>.Ok(result, message));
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
