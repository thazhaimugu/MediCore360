using System.Security.Claims;
using IAM.API.DTOs;
using IAM.API.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Shared.CL.DTOs;
using Shared.CL.Exceptions;

namespace IAM.API.Controllers;

[ApiController]
[Route("api/users")]
[Authorize]
public class UsersController : ControllerBase
{
    private readonly IUserService _userService;

    public UsersController(IUserService userService)
    {
        _userService = userService;
    }

    [HttpGet]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetAll([FromQuery] int page = 1, [FromQuery] int pageSize = 20)
    {
        if (page < 1)
        {
            page = 1;
        }
        if (pageSize < 1 || pageSize > 100)
        {
            pageSize = 20;
        }

        PagedResponse<UserResponse> result = await _userService.GetAllUsersAsync(page, pageSize);
        return Ok(ApiResponse<PagedResponse<UserResponse>>.Ok(result, "Users retrieved successfully."));
    }

    [HttpGet("pending")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetPending([FromQuery] int page = 1, [FromQuery] int pageSize = 20)
    {
        if (page < 1)
        {
            page = 1;
        }
        if (pageSize < 1 || pageSize > 100)
        {
            pageSize = 20;
        }

        PagedResponse<UserResponse> result = await _userService.GetPendingUsersAsync(page, pageSize);
        return Ok(ApiResponse<PagedResponse<UserResponse>>.Ok(result, "Pending users retrieved successfully."));
    }

    [HttpGet("staff-counts")]
    [Authorize(Roles = "Admin,ComplianceOfficer")]
    public async Task<IActionResult> GetStaffCounts()
    {
        StaffCountsResponse counts = await _userService.GetStaffCountsAsync();
        return Ok(ApiResponse<StaffCountsResponse>.Ok(counts, "Staff counts retrieved successfully."));
    }

    [HttpPut("me")]
    public async Task<IActionResult> UpdateMyName([FromBody] UpdateMyNameRequest request)
    {
        string? idClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        if (!int.TryParse(idClaim, out int userId))
        {
            return Unauthorized(ApiResponse<object>.Fail("Invalid token."));
        }

        if (string.IsNullOrWhiteSpace(request.Name))
        {
            return BadRequest(ApiResponse<object>.Fail("Name cannot be empty."));
        }

        try
        {
            UserResponse user = await _userService.UpdateMyNameAsync(userId, request.Name);
            return Ok(ApiResponse<UserResponse>.Ok(user, "Name updated successfully."));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpGet("lookup")]
    [Authorize(Roles = "Admin,Doctor,Nurse,Receptionist,ComplianceOfficer")]
    public async Task<IActionResult> GetLookup()
    {
        IEnumerable<UserLookupItem> items = await _userService.GetLookupAsync();
        return Ok(ApiResponse<IEnumerable<UserLookupItem>>.Ok(items, "User lookup retrieved successfully."));
    }

    [HttpGet("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetById([FromRoute] int id)
    {
        try
        {
            UserResponse user = await _userService.GetUserByIdAsync(id);
            return Ok(ApiResponse<UserResponse>.Ok(user, "User retrieved successfully."));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpPut("{id:int}/approve")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Approve([FromRoute] int id)
    {
        AdminIdentity admin = GetAdminIdentity();
        if (admin.Id is null)
        {
            return Unauthorized(ApiResponse<object>.Fail("Invalid token."));
        }

        if (id == admin.Id.Value)
        {
            return BadRequest(ApiResponse<object>.Fail("Admins cannot approve themselves."));
        }

        try
        {
            UserResponse user = await _userService.ApproveUserAsync(id, admin.Id.Value, admin.Name!, admin.Email!);
            return Ok(ApiResponse<UserResponse>.Ok(user, $"User '{user.Name}' approved successfully."));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpDelete("{id:int}")]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> Delete([FromRoute] int id)
    {
        AdminIdentity admin = GetAdminIdentity();
        if (admin.Id is null)
        {
            return Unauthorized(ApiResponse<object>.Fail("Invalid token."));
        }

        if (id == admin.Id.Value)
        {
            return BadRequest(ApiResponse<object>.Fail("Admins cannot delete their own account."));
        }

        try
        {
            await _userService.DeleteUserAsync(id, admin.Id.Value, admin.Name!, admin.Email!);
            return NoContent();
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }

    private AdminIdentity GetAdminIdentity()
    {
        string? idClaim = User.FindFirst(ClaimTypes.NameIdentifier)?.Value;
        string? name = User.FindFirst(ClaimTypes.Name)?.Value;
        string? email = User.FindFirst(ClaimTypes.Email)?.Value;

        if (int.TryParse(idClaim, out int id))
        {
            return new AdminIdentity { Id = id, Name = name, Email = email };
        }
        return new AdminIdentity { Id = null, Name = null, Email = null };
    }

    private class AdminIdentity
    {
        public int? Id { get; set; }
        public string? Name { get; set; }
        public string? Email { get; set; }
    }
}
