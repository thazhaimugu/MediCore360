using System.Text.Json.Serialization;
using Appointment.API.Data;
using Appointment.API.Repositories;
using Appointment.API.Repositories.Interfaces;
using Appointment.API.Services;
using Appointment.API.Services.Interfaces;
using Microsoft.EntityFrameworkCore;
using Shared.CL.Extensions;
using Shared.CL.Filters;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers(o =>
{
    o.Filters.Add<DomainExceptionFilter>();
    o.Filters.Add<ValidateModelFilter>();
}).AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.AddMediCoreSwagger("Appointment API");
builder.Services.AddDbContext<AppointmentDbContext>(o =>
    o.UseSqlServer(builder.Configuration.GetConnectionString("AppointmentDb"), sql => sql.EnableRetryOnFailure(maxRetryCount: 5, maxRetryDelay: TimeSpan.FromSeconds(10), errorNumbersToAdd: null)));

builder.Services.AddMediCoreJwtAuthentication(builder.Configuration);
builder.Services.AddAuthorization();

builder.Services.AddScoped<IAppointmentRepository, AppointmentRepository>();
builder.Services.AddScoped<IDoctorProfileRepository, DoctorProfileRepository>();
builder.Services.AddScoped<IDoctorAvailabilityRepository, DoctorAvailabilityRepository>();
builder.Services.AddScoped<IPatientRequestRepository, PatientRequestRepository>();

builder.Services.AddScoped<IAppointmentService, AppointmentService>();
builder.Services.AddScoped<IDoctorProfileService, DoctorProfileService>();
builder.Services.AddScoped<IDoctorAvailabilityService, DoctorAvailabilityService>();
builder.Services.AddScoped<IPatientRequestService, PatientRequestService>();

builder.Services.AddMediCoreNotificationClient(builder.Configuration);
builder.Services.AddMediCorePatientLookupClient(builder.Configuration);
builder.Services.AddScoped<IAppointmentNotifier, AppointmentNotifier>();

builder.Services.AddMediCoreAuditClient(builder.Configuration);

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    try
    {
        var db = scope.ServiceProvider.GetRequiredService<AppointmentDbContext>();
        db.Database.Migrate();
    }
    catch (Exception ex)
    {
        app.Logger.LogError(ex, "Appointment DB migration failed on startup");
    }
}

app.UseGlobalExceptionHandling();

app.UseMediCoreSwagger();


if (!app.Environment.IsDevelopment()) app.UseHttpsRedirection();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.Run();
