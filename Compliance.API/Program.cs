using System.Text.Json.Serialization;
using Shared.CL.Extensions;
using Shared.CL.Filters;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddControllers(o =>
{
    o.Filters.Add<DomainExceptionFilter>();
    o.Filters.Add<ValidateModelFilter>();
}).AddJsonOptions(o => o.JsonSerializerOptions.Converters.Add(new JsonStringEnumConverter()));

builder.Services.AddMediCoreSwagger("Compliance API");

builder.Services.AddMediCoreJwtAuthentication(builder.Configuration);
builder.Services.AddAuthorization();

var app = builder.Build();

app.UseGlobalExceptionHandling();
app.UseMediCoreSwagger();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

app.Run();
