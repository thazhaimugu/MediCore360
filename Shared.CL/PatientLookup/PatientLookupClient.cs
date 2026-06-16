using System.Net.Http.Headers;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

namespace Shared.CL.PatientLookup;

public class PatientLookupClient : IPatientLookupClient
{
    public const string HttpClientName = "PatientApi";

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly ILogger<PatientLookupClient> _logger;

    public PatientLookupClient(
        IHttpClientFactory httpClientFactory,
        IHttpContextAccessor httpContextAccessor,
        ILogger<PatientLookupClient> logger)
    {
        _httpClientFactory = httpClientFactory;
        _httpContextAccessor = httpContextAccessor;
        _logger = logger;
    }

    public async Task<int?> GetUserIdByPatientIdAsync(int patientId, CancellationToken cancellationToken = default)
    {
        try
        {
            HttpClient client = _httpClientFactory.CreateClient(HttpClientName);
            string? bearer = GetBearerToken();
            if (!string.IsNullOrEmpty(bearer))
            {
                client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", bearer);
            }

            HttpResponseMessage response = await client.GetAsync($"api/patients/{patientId}", cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogWarning(
                    "Patient.API returned {Status} resolving PatientId={PatientId}.",
                    response.StatusCode, patientId);
                return null;
            }

            string json = await response.Content.ReadAsStringAsync(cancellationToken);
            using JsonDocument doc = JsonDocument.Parse(json);

            if (!doc.RootElement.TryGetProperty("data", out JsonElement data))
            {
                return null;
            }
            if (!data.TryGetProperty("userId", out JsonElement userIdEl))
            {
                return null;
            }
            if (userIdEl.ValueKind == JsonValueKind.Null)
            {
                return null;
            }
            if (userIdEl.TryGetInt32(out int userId))
            {
                return userId;
            }
            return null;
        }
        catch (Exception ex)
        {
            _logger.LogWarning(ex, "Failed to resolve UserId for PatientId={PatientId}.", patientId);
            return null;
        }
    }

    private string? GetBearerToken()
    {
        string? authHeader = _httpContextAccessor.HttpContext?.Request.Headers.Authorization.ToString();
        if (string.IsNullOrWhiteSpace(authHeader))
        {
            return null;
        }

        const string prefix = "Bearer ";
        if (authHeader.StartsWith(prefix, StringComparison.OrdinalIgnoreCase))
        {
            return authHeader.Substring(prefix.Length);
        }
        return authHeader;
    }
}
