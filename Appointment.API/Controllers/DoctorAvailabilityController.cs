using System.Security.Claims;
using Appointment.API.DTOs;
using Appointment.API.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Shared.CL.DTOs;
using Shared.CL.Exceptions;

namespace Appointment.API.Controllers;

[ApiController]
[Route("api/[controller]")]
[Authorize]
public class DoctorAvailabilityController : ControllerBase
{
    private readonly IDoctorAvailabilityService _availabilityService;
    private readonly IDoctorProfileService _doctorProfileService;

    public DoctorAvailabilityController(
        IDoctorAvailabilityService availabilityService,
        IDoctorProfileService doctorProfileService)
    {
        _availabilityService = availabilityService;
        _doctorProfileService = doctorProfileService;
    }


    [HttpGet]
    [Authorize(Roles = "Admin,Doctor,Receptionist")]
    public async Task<IActionResult> GetAll(
        [FromQuery] int? doctorId = null,
        [FromQuery] DateTime? dateFrom = null,
        [FromQuery] DateTime? dateTo = null,
        [FromQuery] bool? activeOnly = null)
    {
        IEnumerable<DoctorAvailabilityResponse> availabilities = await _availabilityService.GetAllAsync(doctorId, dateFrom, dateTo, activeOnly);

        string message;
        if (availabilities.Any())
        {
            message = "Availability schedules retrieved successfully.";
        }
        else
        {
            message = "No availability schedules found.";
        }
        return Ok(ApiResponse<IEnumerable<DoctorAvailabilityResponse>>.Ok(availabilities, message));
    }


    [HttpGet("{doctorId:int}/slots")]
    [Authorize(Roles = "Admin,Doctor,Receptionist")]
    public async Task<IActionResult> GetAvailableSlots(int doctorId, [FromQuery] DateTime date)
    {
        if (date == default)
        {
            return BadRequest(ApiResponse<object>.Fail("A valid 'date' query parameter is required."));
        }

        try
        {
            IEnumerable<AvailableSlotResponse> slots = await _availabilityService.GetAvailableSlotsAsync(doctorId, date);
            return Ok(ApiResponse<IEnumerable<AvailableSlotResponse>>.Ok(slots, "Available slots retrieved successfully."));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }


    [HttpPost]
    [Authorize(Roles = "Doctor")]
    public async Task<IActionResult> Create([FromBody] CreateDoctorAvailabilityRequest request)
    {
        int? doctorId = await ResolveDoctorProfileIdAsync();
        if (doctorId is null)
        {
            return NotFound(ApiResponse<object>.Fail(
                "Doctor profile not found. Create your profile at PUT /api/doctorprofiles/profile first."));
        }

        DoctorAvailabilityResponse created = await _availabilityService.CreateAsync(doctorId.Value, request);
        return StatusCode(
            StatusCodes.Status201Created,
            ApiResponse<DoctorAvailabilityResponse>.Ok(created, "Availability schedule created successfully."));
    }


    [HttpPut("{id:int}")]
    [Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> Update(int id, [FromBody] UpdateDoctorAvailabilityRequest request)
    {
        int? callerDoctorId = null;
        if (User.IsInRole("Doctor"))
        {
            callerDoctorId = await ResolveDoctorProfileIdAsync();
            if (callerDoctorId is null)
            {
                return NotFound(ApiResponse<object>.Fail("Doctor profile not found."));
            }
        }

        try
        {
            DoctorAvailabilityResponse updated = await _availabilityService.UpdateAsync(id, request, callerDoctorId);
            return Ok(ApiResponse<DoctorAvailabilityResponse>.Ok(updated, "Availability schedule updated successfully."));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, ApiResponse<object>.Fail(ex.Message));
        }
    }


    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin,Doctor")]
    public async Task<IActionResult> Delete(int id)
    {
        int? callerDoctorId = null;
        if (User.IsInRole("Doctor"))
        {
            callerDoctorId = await ResolveDoctorProfileIdAsync();
            if (callerDoctorId is null)
            {
                return NotFound(ApiResponse<object>.Fail("Doctor profile not found."));
            }
        }

        try
        {
            await _availabilityService.DeleteAsync(id, callerDoctorId);
            return NoContent();
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
        catch (UnauthorizedAccessException ex)
        {
            return StatusCode(403, ApiResponse<object>.Fail(ex.Message));
        }
    }


    private async Task<int?> ResolveDoctorProfileIdAsync()
    {
        string? claim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!int.TryParse(claim, out int userId))
        {
            return null;
        }

        DoctorProfileResponse? profile = await _doctorProfileService.GetMyProfileAsync(userId);
        if (profile is null)
        {
            return null;
        }
        return profile.DoctorId;
    }
}
