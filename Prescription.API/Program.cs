using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using Prescription.API.Data;
using Prescription.API.Repositories;
using Prescription.API.Repositories.Interfaces;
using Prescription.API.Services;
using Prescription.API.Services.Interfaces;
using Shared.CL.Extensions;
using Shared.CL.Filters;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers(o =>
{
    o.Filters.Add<DomainExceptionFilter>();
    o.Filters.Add<ValidateModelFilter>();
}).AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.AddMediCoreSwagger("Prescription API");

builder.Services.AddDbContext<PrescriptionDbContext>(o =>
    o.UseSqlServer(builder.Configuration.GetConnectionString("PrescriptionDb"), sql => sql.EnableRetryOnFailure(maxRetryCount: 5, maxRetryDelay: TimeSpan.FromSeconds(10), errorNumbersToAdd: null)));

builder.Services.AddMediCoreJwtAuthentication(builder.Configuration);
builder.Services.AddAuthorization();

builder.Services.AddScoped<IPrescriptionRepository, PrescriptionRepository>();

builder.Services.AddScoped<IPrescriptionService, PrescriptionService>();

builder.Services.AddMediCoreNotificationClient(builder.Configuration);
builder.Services.AddMediCorePatientLookupClient(builder.Configuration);
builder.Services.AddScoped<IPrescriptionNotifier, PrescriptionNotifier>();

builder.Services.AddMediCoreAuditClient(builder.Configuration);

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    try
    {
        var db = scope.ServiceProvider.GetRequiredService<PrescriptionDbContext>();
        db.Database.Migrate();
    }
    catch (Exception ex)
    {
        app.Logger.LogError(ex, "Prescription DB migration failed on startup");
    }
}

app.UseGlobalExceptionHandling();

app.UseMediCoreSwagger();


if (!app.Environment.IsDevelopment()) app.UseHttpsRedirection();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();
app.Run();
