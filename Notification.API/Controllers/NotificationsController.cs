using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Notification.API.DTOs;
using Notification.API.Enums;
using Notification.API.Services.Interfaces;
using Shared.CL.DTOs;
using Shared.CL.Exceptions;

namespace Notification.API.Controllers;

[ApiController]
[Route("api/notifications")]
[Authorize]
public class NotificationsController : ControllerBase
{
    private readonly INotificationService _service;

    public NotificationsController(INotificationService service)
    {
        _service = service;
    }

    [HttpGet("my")]
    public async Task<IActionResult> GetMy(
        [FromQuery] bool? isRead,
        [FromQuery] NotificationCategory? category,
        [FromQuery] int skip = 0,
        [FromQuery] int take = 20)
    {
        int userId = CurrentUserId();
        IEnumerable<NotificationResponse> results = await _service.GetMyNotificationsAsync(userId, isRead, category, skip, take);

        string message;
        if (results.Any())
        {
            message = "Notifications retrieved successfully.";
        }
        else
        {
            message = "No notifications found.";
        }
        return Ok(ApiResponse<IEnumerable<NotificationResponse>>.Ok(results, message));
    }

    [HttpGet("my/unread-count")]
    public async Task<IActionResult> GetUnreadCount()
    {
        int userId = CurrentUserId();
        int count = await _service.GetUnreadCountAsync(userId);
        return Ok(ApiResponse<int>.Ok(count, "Unread notification count retrieved successfully."));
    }

    [HttpPut("{id:int}/read")]
    public async Task<IActionResult> MarkAsRead(int id)
    {
        int userId = CurrentUserId();
        try
        {
            NotificationResponse result = await _service.MarkAsReadAsync(id, userId);
            return Ok(ApiResponse<NotificationResponse>.Ok(result, "Notification marked as read."));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpPut("my/mark-all-read")]
    public async Task<IActionResult> MarkAllRead()
    {
        int userId = CurrentUserId();
        await _service.MarkAllReadAsync(userId);
        return NoContent();
    }

    [HttpGet]
    [Authorize(Roles = "Admin")]
    public async Task<IActionResult> GetAll(
        [FromQuery] int skip = 0,
        [FromQuery] int take = 20)
    {
        IEnumerable<NotificationResponse> results = await _service.GetAllAsync(skip, take);

        string message;
        if (results.Any())
        {
            message = "Notifications retrieved successfully.";
        }
        else
        {
            message = "No notifications found.";
        }
        return Ok(ApiResponse<IEnumerable<NotificationResponse>>.Ok(results, message));
    }

    [HttpGet("{id:int}")]
    public async Task<IActionResult> GetById(int id)
    {
        try
        {
            NotificationResponse result = await _service.GetByIdAsync(id);
            return Ok(ApiResponse<NotificationResponse>.Ok(result, "Notification retrieved successfully."));
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }

    [HttpPost]
    [Authorize(Roles = "Admin,Doctor,Nurse,Receptionist")]
    public async Task<IActionResult> Create([FromBody] CreateNotificationRequest request)
    {
        try
        {
            NotificationResponse result = await _service.CreateAsync(request);
            return StatusCode(
                StatusCodes.Status201Created,
                ApiResponse<NotificationResponse>.Ok(result, "Notification created successfully."));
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
            await _service.DeleteAsync(id);
            return NoContent();
        }
        catch (NotFoundException ex)
        {
            return NotFound(ApiResponse<object>.Fail(ex.Message));
        }
    }

    private int CurrentUserId()
    {
        string? claim = User.FindFirstValue(ClaimTypes.NameIdentifier);
        if (string.IsNullOrEmpty(claim))
        {
            throw new UnauthorizedAccessException("User identity is not valid.");
        }

        if (!int.TryParse(claim, out int userId))
        {
            throw new UnauthorizedAccessException("User identity is not valid.");
        }

        return userId;
    }
}
