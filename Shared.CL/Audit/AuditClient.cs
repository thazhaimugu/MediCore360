using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

namespace Shared.CL.Audit;

public class AuditClient : IAuditClient
{
    public const string HttpClientName = "AuditApi";

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly ILogger<AuditClient> _logger;

    public AuditClient(
        IHttpClientFactory httpClientFactory,
        IHttpContextAccessor httpContextAccessor,
        ILogger<AuditClient> logger)
    {
        _httpClientFactory = httpClientFactory;
        _httpContextAccessor = httpContextAccessor;
        _logger = logger;
    }

    public async Task LogAsync(
        string action,
        string category,
        string actor,
        string target,
        int? userId = null,
        CancellationToken cancellationToken = default)
    {
        try
        {
            HttpClient client = _httpClientFactory.CreateClient(HttpClientName);
            string? bearer = GetBearerToken();
            if (!string.IsNullOrEmpty(bearer))
            {
                client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", bearer);
            }

            var payload = new
            {
                action,
                category,
                actor,
                target,
                userId
            };

            string json = JsonSerializer.Serialize(payload);
            using StringContent content = new StringContent(json, Encoding.UTF8, "application/json");

            HttpResponseMessage response = await client.PostAsync("api/audit-logs", content, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                string body = await response.Content.ReadAsStringAsync(cancellationToken);
                _logger.LogWarning(
                    "IAM.API audit-log returned {Status} for Action={Action} Category={Category}: {Body}",
                    response.StatusCode, action, category, body);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(
                ex,
                "Failed to post audit-log to IAM.API. Action={Action} Category={Category} Actor={Actor}",
                action, category, actor);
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
