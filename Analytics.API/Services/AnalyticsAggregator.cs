using System.Net.Http.Headers;
using System.Text.Json;
using Analytics.API.DTOs;
using Analytics.API.Services.Interfaces;
using Analytics.API.Services.Upstream;
using Shared.CL.Exceptions;

namespace Analytics.API.Services;

public class AnalyticsAggregator : IAnalyticsAggregator
{
    public const string PatientClient = "PatientApi";
    public const string AppointmentClient = "AppointmentApi";
    public const string BillingClient = "BillingApi";
    public const string PrescriptionClient = "PrescriptionApi";

    private static readonly JsonSerializerOptions JsonOpts = new JsonSerializerOptions(JsonSerializerDefaults.Web);

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly ILogger<AnalyticsAggregator> _logger;

    public AnalyticsAggregator(
        IHttpClientFactory httpClientFactory,
        IHttpContextAccessor httpContextAccessor,
        ILogger<AnalyticsAggregator> logger)
    {
        _httpClientFactory = httpClientFactory;
        _httpContextAccessor = httpContextAccessor;
        _logger = logger;
    }

    public async Task<PatientVolumeResponse> GetPatientVolumeAsync(DateTime? from, DateTime? to, CancellationToken ct)
    {
        UpstreamPaged<UpstreamPatient>? paged = await CallUpstreamAsync<UpstreamPaged<UpstreamPatient>>(
            PatientClient, "api/patients?page=1&pageSize=1", ct);

        int totalPatients;
        if (paged is null)
        {
            totalPatients = 0;
        }
        else
        {
            totalPatients = paged.TotalCount;
        }

        return new PatientVolumeResponse
        {
            TotalPatients = totalPatients,
            Range = new DateRange { FromUtc = from, ToUtc = to }
        };
    }

    public async Task<RevenueResponse> GetRevenueAsync(DateTime? from, DateTime? to, CancellationToken ct)
    {
        List<UpstreamInvoice>? invoicesRaw = await CallUpstreamAsync<List<UpstreamInvoice>>(BillingClient, "api/invoices", ct);
        List<UpstreamInvoice> invoices = invoicesRaw ?? new List<UpstreamInvoice>();

        List<UpstreamPayment>? paymentsRaw = await CallUpstreamAsync<List<UpstreamPayment>>(BillingClient, "api/payments", ct);
        List<UpstreamPayment> payments = paymentsRaw ?? new List<UpstreamPayment>();

        List<UpstreamInvoice> invoicesInRange = invoices.Where(i => IsInRange(i.Date, from, to)).ToList();
        List<UpstreamPayment> paymentsInRange = payments.Where(p => IsInRange(p.Date, from, to)).ToList();

        List<UpstreamPayment> completedPayments = paymentsInRange.Where(p => p.Status == "Completed").ToList();
        List<UpstreamPayment> refundedPayments = paymentsInRange.Where(p => p.Status == "Refunded").ToList();

        decimal totalBilled = invoicesInRange.Sum(i => i.Amount);
        decimal totalCollected = completedPayments.Sum(p => p.Amount);
        decimal totalRefunded = refundedPayments.Sum(p => p.Amount);
        decimal outstanding = totalBilled - totalCollected;

        return new RevenueResponse
        {
            InvoiceCount = invoicesInRange.Count,
            TotalBilled = totalBilled,
            TotalCollected = totalCollected,
            Outstanding = outstanding,
            PaymentCount = completedPayments.Count,
            RefundCount = refundedPayments.Count,
            TotalRefunded = totalRefunded,
            Range = new DateRange { FromUtc = from, ToUtc = to }
        };
    }

    public async Task<AppointmentMetricsResponse> GetAppointmentMetricsAsync(DateTime? from, DateTime? to, CancellationToken ct)
    {
        (DateTime? rangeFrom, DateTime? rangeTo) = NormalizeRange(from, to);
        string url = BuildAppointmentsUrl(rangeFrom, rangeTo);

        List<UpstreamAppointment>? appointmentsRaw = await CallUpstreamAsync<List<UpstreamAppointment>>(AppointmentClient, url, ct);
        List<UpstreamAppointment> appointments = appointmentsRaw ?? new List<UpstreamAppointment>();

        int total = appointments.Count;
        int scheduled = appointments.Count(a => a.Status == "Scheduled");
        int confirmed = appointments.Count(a => a.Status == "Confirmed");
        int completed = appointments.Count(a => a.Status == "Completed");
        int cancelled = appointments.Count(a => a.Status == "Cancelled");
        int noShow = appointments.Count(a => a.Status == "NoShow");

        double completionRate;
        double cancellationRate;
        if (total == 0)
        {
            completionRate = 0;
            cancellationRate = 0;
        }
        else
        {
            completionRate = (double)completed / total;
            cancellationRate = (double)cancelled / total;
        }

        return new AppointmentMetricsResponse
        {
            TotalAppointments = total,
            Scheduled = scheduled,
            Confirmed = confirmed,
            Completed = completed,
            Cancelled = cancelled,
            NoShow = noShow,
            CompletionRate = Math.Round(completionRate, 4),
            CancellationRate = Math.Round(cancellationRate, 4),
            Range = new DateRange { FromUtc = from, ToUtc = to }
        };
    }

    public async Task<PrescriptionMetricsResponse> GetPrescriptionMetricsAsync(DateTime? from, DateTime? to, CancellationToken ct)
    {
        List<UpstreamPrescription>? prescriptionsRaw = await CallUpstreamAsync<List<UpstreamPrescription>>(
            PrescriptionClient, "api/prescriptions", ct);
        List<UpstreamPrescription> prescriptions = prescriptionsRaw ?? new List<UpstreamPrescription>();

        List<UpstreamPrescription> inRange = prescriptions.Where(p => IsInRange(p.Date, from, to)).ToList();

        int total = inRange.Count;
        int active = inRange.Count(p => p.Status == "Active");
        int cancelled = inRange.Count(p => p.Status == "Cancelled");
        int renewed = inRange.Count(p => p.Status == "Renewed");

        return new PrescriptionMetricsResponse
        {
            TotalIssued = total,
            Active = active,
            Cancelled = cancelled,
            Renewed = renewed,
            Range = new DateRange { FromUtc = from, ToUtc = to }
        };
    }

    /// <summary>
    /// Run a task-producing factory and return a fallback value if anything goes wrong.
    /// Using a factory (Func) instead of a Task means the upstream method INVOCATION is also
    /// inside the try block — so a synchronous throw before the first await (date math,
    /// URL building, etc.) is caught too, and we never let an upstream failure poison
    /// the whole dashboard with a 400.
    /// </summary>
    private static async Task<T> Safely<T>(Func<Task<T>> taskFactory, T fallback, ILogger logger, string serviceName) where T : class
    {
        try
        {
            return await taskFactory();
        }
        catch (Exception ex)
        {
            logger.LogWarning(ex, "Analytics: {Service} partial data unavailable — returning zeros.", serviceName);
            return fallback;
        }
    }

    public async Task<DashboardResponse> GetDashboardAsync(DateTime? from, DateTime? to, CancellationToken ct)
    {
        Task<PatientVolumeResponse> patientsTask =
            Safely(() => GetPatientVolumeAsync(from, to, ct), new PatientVolumeResponse(), _logger, "PatientApi");
        Task<RevenueResponse> revenueTask =
            Safely(() => GetRevenueAsync(from, to, ct), new RevenueResponse(), _logger, "BillingApi");
        Task<AppointmentMetricsResponse> appointmentsTask =
            Safely(() => GetAppointmentMetricsAsync(from, to, ct), new AppointmentMetricsResponse(), _logger, "AppointmentApi");
        Task<PrescriptionMetricsResponse> prescriptionsTask =
            Safely(() => GetPrescriptionMetricsAsync(from, to, ct), new PrescriptionMetricsResponse(), _logger, "PrescriptionApi");

        await Task.WhenAll(patientsTask, revenueTask, appointmentsTask, prescriptionsTask);

        return new DashboardResponse
        {
            Patients = patientsTask.Result,
            Revenue = revenueTask.Result,
            Appointments = appointmentsTask.Result,
            Prescriptions = prescriptionsTask.Result,
            Range = new DateRange { FromUtc = from, ToUtc = to }
        };
    }

    private async Task<T?> CallUpstreamAsync<T>(string clientName, string url, CancellationToken ct)
    {
        HttpClient httpClient = _httpClientFactory.CreateClient(clientName);
        string? bearerToken = GetCurrentBearerToken();
        if (!string.IsNullOrEmpty(bearerToken))
        {
            httpClient.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", bearerToken);
        }

        HttpResponseMessage response;
        try
        {
            response = await httpClient.GetAsync(url, ct);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Could not reach upstream {Client} at {Url}.", clientName, url);
            throw new DomainException($"Upstream '{clientName}' is unavailable.");
        }

        if (!response.IsSuccessStatusCode)
        {
            string body = await response.Content.ReadAsStringAsync(ct);
            _logger.LogWarning(
                "Upstream {Client} {Url} returned {Status}: {Body}",
                clientName, url, response.StatusCode, body);
            throw new DomainException($"Upstream '{clientName}' returned {(int)response.StatusCode}.");
        }

        Stream responseStream = await response.Content.ReadAsStreamAsync(ct);
        UpstreamEnvelope<T>? envelope = await JsonSerializer.DeserializeAsync<UpstreamEnvelope<T>>(
            responseStream, JsonOpts, ct);

        if (envelope is null || !envelope.Success)
        {
            return default;
        }

        return envelope.Data;
    }

    private static bool IsInRange(DateTime value, DateTime? from, DateTime? to)
    {
        (DateTime? rangeFrom, DateTime? rangeTo) = NormalizeRange(from, to);

        if (rangeFrom.HasValue && value < rangeFrom.Value)
        {
            return false;
        }
        if (rangeTo.HasValue && value > rangeTo.Value)
        {
            return false;
        }
        return true;
    }

    private static (DateTime? From, DateTime? To) NormalizeRange(DateTime? from, DateTime? to)
    {
        DateTime? normalizedFrom = from?.Date;
        DateTime? normalizedTo = to?.Date.AddDays(1).AddTicks(-1);
        return (normalizedFrom, normalizedTo);
    }

    private static string BuildAppointmentsUrl(DateTime? from, DateTime? to)
    {
        List<string> queryParts = new List<string>();
        if (from.HasValue)
        {
            queryParts.Add($"dateFrom={Uri.EscapeDataString(from.Value.ToString("o"))}");
        }
        if (to.HasValue)
        {
            queryParts.Add($"dateTo={Uri.EscapeDataString(to.Value.ToString("o"))}");
        }

        if (queryParts.Count == 0)
        {
            return "api/appointments";
        }

        return "api/appointments?" + string.Join("&", queryParts);
    }

    private string? GetCurrentBearerToken()
    {
        string? authHeader = _httpContextAccessor.HttpContext?.Request.Headers.Authorization.ToString();
        if (string.IsNullOrWhiteSpace(authHeader))
        {
            return null;
        }

        const string bearerPrefix = "Bearer ";
        if (authHeader.StartsWith(bearerPrefix, StringComparison.OrdinalIgnoreCase))
        {
            return authHeader.Substring(bearerPrefix.Length);
        }

        return authHeader;
    }
}
