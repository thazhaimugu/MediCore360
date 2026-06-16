using System.Security.Claims;
using Appointment.API.DTOs;
using Appointment.API.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Shared.CL.DTOs;
using Shared.CL.Exceptions;

namespace Appointment.API.Controllers;

[ApiController]
[Route("api/doctorprofiles")]
[Authorize]
public class DoctorProfilesController : ControllerBase
{
    private readonly IDoctorProfileService _doctorProfileService;

    public DoctorProfilesController(IDoctorProfileService doctorProfileService)
    {
        _doctorProfileService = doctorProfileService;
    }

    [HttpGet("profile")]
    [Authorize(Roles = "Doctor")]
    public async Task<IActionResult> GetMyProfile()
    {
        int? userId = CurrentUserId();
        if (userId is null)
        {
            return Unauthorized(ApiResponse<object>.Fail("Invalid token."));
        }

        DoctorProfileResponse? profile = await _doctorProfileService.GetMyProfileAsync(userId.Value);
        if (profile is null)
        {
            return NotFound(ApiResponse<object>.Fail(
                "You do not have a doctor profile yet. Use PUT /api/doctorprofiles/profile to create one."));
        }

        return Ok(ApiResponse<DoctorProfileResponse>.Ok(profile, "Doctor profile retrieved successfully."));
    }

    [HttpPut("profile")]
    [Authorize(Roles = "Doctor")]
    public async Task<IActionResult> UpsertMyProfile([FromBody] UpdateDoctorProfileRequest request)
    {
        int? userId = CurrentUserId();
        if (userId is null)
        {
            return Unauthorized(ApiResponse<object>.Fail("Invalid token."));
        }

        try
        {
            DoctorProfileResponse result = await _doctorProfileService.UpsertMyProfileAsync(userId.Value, request);
            return Ok(ApiResponse<DoctorProfileResponse>.Ok(result, "Doctor profile saved successfully."));
        }
        catch (DomainException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpGet]
    [Authorize(Roles = "Admin,Doctor,Receptionist,Nurse,Patient")]
    public async Task<IActionResult> GetAll([FromQuery] string? specialization = null)
    {
        IEnumerable<DoctorProfileResponse> profiles = await _doctorProfileService.GetAllAsync(specialization);

        string message;
        if (profiles.Any())
        {
            message = "Doctor profiles retrieved successfully.";
        }
        else
        {
            message = "No doctor profiles found.";
        }
        return Ok(ApiResponse<IEnumerable<DoctorProfileResponse>>.Ok(profiles, message));
    }


    [HttpGet("{id:int}")]
    [Authorize(Roles = "Admin,Doctor,Receptionist,Nurse,Patient")]
    public async Task<IActionResult> GetById(int id)
    {
        try
        {
            DoctorProfileResponse profile = await _doctorProfileService.GetByIdAsync(id);
            return Ok(ApiResponse<DoctorProfileResponse>.Ok(profile, "Doctor profile retrieved successfully."));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }


    private int? CurrentUserId()
    {
        string? claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (int.TryParse(claim, out int id))
        {
            return id;
        }
        return null;
    }
}
