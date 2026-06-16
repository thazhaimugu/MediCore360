using System.Text.Json.Serialization;
using Microsoft.EntityFrameworkCore;
using Notification.API.Data;
using Notification.API.Repositories;
using Notification.API.Repositories.Interfaces;
using Notification.API.Services;
using Notification.API.Services.Interfaces;
using Shared.CL.Extensions;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers()
    .AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));
builder.Services.AddMediCoreSwagger("Notification API");

builder.Services.AddDbContext<NotificationDbContext>(options =>
    options.UseSqlServer(builder.Configuration.GetConnectionString("NotificationDb")));

builder.Services.AddScoped<INotificationRepository, NotificationRepository>();
builder.Services.AddScoped<INotificationService, NotificationService>();

builder.Services.AddMediCoreJwtAuthentication(builder.Configuration);
builder.Services.AddAuthorization();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    try
    {
        var db = scope.ServiceProvider.GetRequiredService<NotificationDbContext>();
        db.Database.Migrate();
    }
    catch (Exception ex)
    {
        app.Logger.LogError(ex, "Notification DB migration failed on startup");
    }
}

app.UseGlobalExceptionHandling();
app.UseMediCoreSwagger();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
