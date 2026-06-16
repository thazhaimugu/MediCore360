using System.Text.Json.Serialization;
using Analytics.API.Services;
using Analytics.API.Services.Interfaces;
using Shared.CL.Extensions;
using Shared.CL.Filters;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers(o =>
{
    o.Filters.Add<DomainExceptionFilter>();
    o.Filters.Add<ValidateModelFilter>();
}).AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.AddMediCoreSwagger("Analytics API");

builder.Services.AddHttpContextAccessor();

builder.Services.AddHttpClient(AnalyticsAggregator.PatientClient, c =>
    c.BaseAddress = new Uri(builder.Configuration["PatientApi:BaseUrl"] ?? "http://localhost:5047/"));

builder.Services.AddHttpClient(AnalyticsAggregator.AppointmentClient, c =>
    c.BaseAddress = new Uri(builder.Configuration["AppointmentApi:BaseUrl"] ?? "http://localhost:5120/"));

builder.Services.AddHttpClient(AnalyticsAggregator.BillingClient, c =>
    c.BaseAddress = new Uri(builder.Configuration["BillingApi:BaseUrl"] ?? "http://localhost:5140/"));

builder.Services.AddHttpClient(AnalyticsAggregator.PrescriptionClient, c =>
    c.BaseAddress = new Uri(builder.Configuration["PrescriptionApi:BaseUrl"] ?? "http://localhost:5160/"));

builder.Services.AddScoped<IAnalyticsAggregator, AnalyticsAggregator>();

builder.Services.AddMediCoreJwtAuthentication(builder.Configuration);
builder.Services.AddAuthorization();

var app = builder.Build();

app.UseGlobalExceptionHandling();
app.UseMediCoreSwagger();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
