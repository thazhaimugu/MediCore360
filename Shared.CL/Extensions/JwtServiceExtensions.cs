using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.IdentityModel.Tokens;
using Shared.CL.Settings;

namespace Shared.CL.Extensions;

public static class JwtServiceExtensions
{
    public static IServiceCollection AddMediCoreJwtAuthentication(
        this IServiceCollection services,
        IConfiguration configuration)
    {
        JwtSettings? jwtSettings = configuration.GetSection("Jwt").Get<JwtSettings>();
        if (jwtSettings is null)
        {
            throw new InvalidOperationException("JWT settings are not configured.");
        }

        services.Configure<JwtSettings>(configuration.GetSection("Jwt"));

        byte[] key = Encoding.UTF8.GetBytes(jwtSettings.Secret);

        services.AddAuthentication(options =>
        {
            options.DefaultAuthenticateScheme = JwtBearerDefaults.AuthenticationScheme;
            options.DefaultChallengeScheme = JwtBearerDefaults.AuthenticationScheme;
        })
        .AddJwtBearer(options =>
        {
            options.RequireHttpsMetadata = false;
            options.SaveToken = true;
            options.TokenValidationParameters = new TokenValidationParameters
            {
                ValidateIssuerSigningKey = true,
                IssuerSigningKey = new SymmetricSecurityKey(key),
                ValidateIssuer = true,
                ValidIssuer = jwtSettings.Issuer,
                ValidateAudience = true,
                ValidAudience = jwtSettings.Audience,
                ValidateLifetime = true,
                ClockSkew = TimeSpan.Zero
            };
        });

        return services;
    }
}
