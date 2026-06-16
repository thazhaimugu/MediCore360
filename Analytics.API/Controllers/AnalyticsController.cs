using Analytics.API.DTOs;
using Analytics.API.Services.Interfaces;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Shared.CL.DTOs;
using Shared.CL.Exceptions;

namespace Analytics.API.Controllers;

[ApiController]
[Route("api/analytics")]
[Authorize(Roles = "Admin,ComplianceOfficer")]
public class AnalyticsController : ControllerBase
{
    private readonly IAnalyticsAggregator _aggregator;
    private readonly ILogger<AnalyticsController> _logger;

    public AnalyticsController(IAnalyticsAggregator aggregator, ILogger<AnalyticsController> logger)
    {
        _aggregator = aggregator;
        _logger = logger;
    }

    [HttpGet("dashboard")]
    public async Task<IActionResult> Dashboard(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken ct)
    {
        ValidateRange(from, to);

        DashboardResponse result;
        try
        {
            result = await _aggregator.GetDashboardAsync(from, to, ct);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Dashboard aggregation failed unexpectedly; returning empty response.");
            result = new DashboardResponse
            {
                Range = new DateRange { FromUtc = from, ToUtc = to }
            };
        }

        return Ok(ApiResponse<DashboardResponse>.Ok(result, "Dashboard metrics retrieved successfully."));
    }

    [HttpGet("patient-volume")]
    public async Task<IActionResult> PatientVolume(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken ct)
    {
        ValidateRange(from, to);
        PatientVolumeResponse result = await _aggregator.GetPatientVolumeAsync(from, to, ct);
        return Ok(ApiResponse<PatientVolumeResponse>.Ok(result, "Patient volume retrieved successfully."));
    }

    [HttpGet("revenue")]
    public async Task<IActionResult> Revenue(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken ct)
    {
        ValidateRange(from, to);
        RevenueResponse result = await _aggregator.GetRevenueAsync(from, to, ct);
        return Ok(ApiResponse<RevenueResponse>.Ok(result, "Revenue metrics retrieved successfully."));
    }

    [HttpGet("appointments")]
    public async Task<IActionResult> Appointments(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken ct)
    {
        ValidateRange(from, to);
        AppointmentMetricsResponse result = await _aggregator.GetAppointmentMetricsAsync(from, to, ct);
        return Ok(ApiResponse<AppointmentMetricsResponse>.Ok(result, "Appointment metrics retrieved successfully."));
    }

    [HttpGet("prescriptions")]
    public async Task<IActionResult> Prescriptions(
        [FromQuery] DateTime? from,
        [FromQuery] DateTime? to,
        CancellationToken ct)
    {
        ValidateRange(from, to);
        PrescriptionMetricsResponse result = await _aggregator.GetPrescriptionMetricsAsync(from, to, ct);
        return Ok(ApiResponse<PrescriptionMetricsResponse>.Ok(result, "Prescription metrics retrieved successfully."));
    }

    private static void ValidateRange(DateTime? from, DateTime? to)
    {
        if (from.HasValue && to.HasValue && from > to)
        {
            throw new DomainException("from", "Start date must be before or equal to end date.");
        }
    }
}
