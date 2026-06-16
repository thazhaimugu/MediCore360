using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using Patient.API.Data;
using Patient.API.Repositories;
using Patient.API.Repositories.Interfaces;
using Patient.API.Services;
using Patient.API.Services.Interfaces;
using Shared.CL.Extensions;
using Shared.CL.Filters;

namespace Patient.API;

public class Program
{
    public static async Task Main(string[] args)
    {
        var builder = WebApplication.CreateBuilder(args);

        builder.Services.AddDbContext<PatientDbContext>(options =>
            options.UseSqlServer(
                builder.Configuration.GetConnectionString("PatientDb")
                    ?? throw new InvalidOperationException("Connection string 'PatientDb' not found."),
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

        builder.Services.AddMediCoreJwtAuthentication(builder.Configuration);
        builder.Services.AddAuthorization();

        builder.Services.AddHttpClient("AppointmentApi", c =>
            c.BaseAddress = new Uri(
                builder.Configuration["ServiceUrls:AppointmentApi"] ?? "http://localhost:5120"));

        builder.Services.AddMediCoreAuditClient(builder.Configuration);

        builder.Services.AddScoped<IPatientRepository, PatientRepository>();
        builder.Services.AddScoped<IRecordRepository, RecordRepository>();

        builder.Services.AddScoped<IPatientService, PatientService>();
        builder.Services.AddScoped<IRecordService, RecordService>();
        builder.Services.AddScoped<IAssignmentChecker, AssignmentChecker>();

        builder.Services.AddControllers(options =>
        {
            options.Filters.Add<DomainExceptionFilter>();
            options.Filters.Add<ValidateModelFilter>();
        }).AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

        builder.Services.AddMediCoreSwagger("Patient API");

        var app = builder.Build();

        using (var scope = app.Services.CreateScope())
        {
            try
            {
                scope.ServiceProvider.GetRequiredService<PatientDbContext>().Database.Migrate();
            }
            catch (Exception ex)
            {
                app.Logger.LogError(ex, "Patient DB migration failed on startup");
            }
        }

        app.UseGlobalExceptionHandling();
        app.UseMediCoreSwagger();
        if (!app.Environment.IsDevelopment()) app.UseHttpsRedirection();
        app.UseCors("Angular");

        app.UseAuthentication();
        app.UseAuthorization();

        app.MapControllers();

        await app.RunAsync();
    }

}
