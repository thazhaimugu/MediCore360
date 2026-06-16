using System.Net.Http.Headers;
using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;

namespace Shared.CL.Notifications;

public class NotificationClient : INotificationClient
{
    public const string HttpClientName = "NotificationApi";

    private readonly IHttpClientFactory _httpClientFactory;
    private readonly IHttpContextAccessor _httpContextAccessor;
    private readonly ILogger<NotificationClient> _logger;

    public NotificationClient(
        IHttpClientFactory httpClientFactory,
        IHttpContextAccessor httpContextAccessor,
        ILogger<NotificationClient> logger)
    {
        _httpClientFactory = httpClientFactory;
        _httpContextAccessor = httpContextAccessor;
        _logger = logger;
    }

    public async Task SendAsync(
        int userId,
        string title,
        string message,
        string category,
        string? relatedEntityType = null,
        int? relatedEntityId = null,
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
                userId,
                title,
                message,
                category,
                relatedEntityType,
                relatedEntityId
            };

            string json = JsonSerializer.Serialize(payload);
            using StringContent content = new StringContent(json, Encoding.UTF8, "application/json");

            HttpResponseMessage response = await client.PostAsync("api/notifications", content, cancellationToken);
            if (!response.IsSuccessStatusCode)
            {
                string body = await response.Content.ReadAsStringAsync(cancellationToken);
                _logger.LogWarning(
                    "Notification.API returned {Status} for UserId={UserId} Category={Category}: {Body}",
                    response.StatusCode, userId, category, body);
            }
        }
        catch (Exception ex)
        {
            _logger.LogWarning(
                ex,
                "Failed to post notification to Notification.API. UserId={UserId} Category={Category} Title={Title}",
                userId, category, title);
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
