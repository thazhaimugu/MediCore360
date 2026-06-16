using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Shared.CL.Audit;

namespace Shared.CL.Extensions;

public static class AuditClientExtensions
{
    public static IServiceCollection AddMediCoreAuditClient(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddHttpContextAccessor();

        services.AddHttpClient(AuditClient.HttpClientName, client =>
        {
            string baseUrl = configuration["AuditApi:BaseUrl"] ?? "http://localhost:5046/";
            client.BaseAddress = new Uri(baseUrl);
        });

        services.AddScoped<IAuditClient, AuditClient>();
        return services;
    }
}
