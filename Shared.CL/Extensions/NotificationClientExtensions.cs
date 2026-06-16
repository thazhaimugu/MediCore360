using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Shared.CL.Notifications;

namespace Shared.CL.Extensions;

public static class NotificationClientExtensions
{
    public static IServiceCollection AddMediCoreNotificationClient(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddHttpContextAccessor();

        services.AddHttpClient(NotificationClient.HttpClientName, client =>
        {
            string baseUrl = configuration["NotificationApi:BaseUrl"] ?? "http://localhost:5220/";
            client.BaseAddress = new Uri(baseUrl);
        });

        services.AddScoped<INotificationClient, NotificationClient>();
        return services;
    }
}
