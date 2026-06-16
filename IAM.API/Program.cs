using System.Text.Json.Serialization;
using IAM.API.Data;
using IAM.API.Repositories;
using IAM.API.Repositories.Interfaces;
using IAM.API.Services;
using IAM.API.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using Shared.CL.Extensions;
using Shared.CL.Filters;
using Shared.CL.Repositories.Interfaces;
using Shared.CL.Settings;

namespace IAM.API;

public class Program
{
    public static async Task Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);

        builder.Services.AddDbContext<UserDbContext>(options =>
            options.UseSqlServer(
                builder.Configuration.GetConnectionString("UserDb")
                    ?? throw new InvalidOperationException("Connection string 'UserDb' not found."),
                sql => sql.EnableRetryOnFailure(maxRetryCount: 5, maxRetryDelay: TimeSpan.FromSeconds(10), errorNumbersToAdd: null)));

        builder.Services.AddDbContext<AuditLogDbContext>(options =>
            options.UseSqlServer(
                builder.Configuration.GetConnectionString("AuditLogDb")
                    ?? throw new InvalidOperationException("Connection string 'AuditLogDb' not found."),
                sql => sql.EnableRetryOnFailure(maxRetryCount: 5, maxRetryDelay: TimeSpan.FromSeconds(10), errorNumbersToAdd: null)));

        builder.Services.AddCors(options =>
        {
            options.AddPolicy("Angular", policy =>
            {
                policy
                    .WithOrigins("http://localhost:4200", "http://localhost:4201", "http://127.0.0.1:4200", "http://127.0.0.1:4201")
                    .AllowAnyHeader()
                    .AllowAnyMethod()
                    .AllowCredentials();
            });
        });

        builder.Services.Configure<JwtSettings>(builder.Configuration.GetSection("Jwt"));

        builder.Services.AddMediCoreJwtAuthentication(builder.Configuration);

        builder.Services.AddAuthorization();

        builder.Services.AddHttpClient("PatientApi", client =>
        {
            var baseUrl = builder.Configuration["PatientApi:BaseUrl"]
                ?? "http://localhost:5047/";
            client.BaseAddress = new Uri(baseUrl);
        });

        builder.Services.AddHttpClient("AppointmentApi", client =>
        {
            var baseUrl = builder.Configuration["AppointmentApi:BaseUrl"]
                ?? "http://localhost:5120/";
            client.BaseAddress = new Uri(baseUrl);
        });

        builder.Services.AddScoped<IUserRepository, UserRepository>();
        builder.Services.AddScoped<IAuditLogRepository, AuditLogRepository>();

        builder.Services.AddScoped<IPasswordHasher, BCryptPasswordHasher>();
        builder.Services.AddScoped<IJwtTokenService, JwtTokenService>();
        builder.Services.AddScoped<IAuthService, AuthService>();
        builder.Services.AddScoped<IUserService, UserService>();

        builder.Services.AddControllers(options =>
        {
            options.Filters.Add<DomainExceptionFilter>();
            options.Filters.Add<ValidateModelFilter>();
        }).AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

        builder.Services.AddMediCoreSwagger("IAM API");

        var app = builder.Build();

        using (var scope = app.Services.CreateScope())
        {
            var sp = scope.ServiceProvider;
            try
            {
                sp.GetRequiredService<UserDbContext>().Database.Migrate();
                sp.GetRequiredService<AuditLogDbContext>().Database.Migrate();
            }
            catch (Exception ex)
            {
                app.Logger.LogError(ex, "IAM DB migration failed on startup");
            }

            try
            {
                await DbSeeder.SeedAdminAsync(sp.GetRequiredService<UserDbContext>());
            }
            catch (Exception ex)
            {
                app.Logger.LogError(ex, "IAM seed failed on startup");
            }
        }

        app.UseGlobalExceptionHandling();
        app.UseMediCoreSwagger();
        if (!app.Environment.IsDevelopment()) app.UseHttpsRedirection();
        app.UseCors("Angular");

        app.UseAuthentication();
        app.UseAuthorization();

        app.MapControllers();

        app.Run();
    }

}
