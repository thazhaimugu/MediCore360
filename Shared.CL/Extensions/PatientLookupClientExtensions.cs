using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Shared.CL.PatientLookup;

namespace Shared.CL.Extensions;

public static class PatientLookupClientExtensions
{
    public static IServiceCollection AddMediCorePatientLookupClient(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        services.AddHttpContextAccessor();

        services.AddHttpClient(PatientLookupClient.HttpClientName, client =>
        {
            string baseUrl = configuration["PatientApi:BaseUrl"] ?? "http://localhost:5047/";
            client.BaseAddress = new Uri(baseUrl);
        });

        services.AddScoped<IPatientLookupClient, PatientLookupClient>();
        return services;
    }
}
