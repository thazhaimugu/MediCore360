using Analytics.API.DTOs;

namespace Analytics.API.Services.Interfaces;

public interface IAnalyticsAggregator
{
    Task<PatientVolumeResponse> GetPatientVolumeAsync(DateTime? from, DateTime? to, CancellationToken ct);
    Task<RevenueResponse> GetRevenueAsync(DateTime? from, DateTime? to, CancellationToken ct);
    Task<AppointmentMetricsResponse> GetAppointmentMetricsAsync(DateTime? from, DateTime? to, CancellationToken ct);
    Task<PrescriptionMetricsResponse> GetPrescriptionMetricsAsync(DateTime? from, DateTime? to, CancellationToken ct);
    Task<DashboardResponse> GetDashboardAsync(DateTime? from, DateTime? to, CancellationToken ct);
}
