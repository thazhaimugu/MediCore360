using System.Net;
using System.Text.Json;
using Microsoft.AspNetCore.Http;
using Microsoft.Extensions.Logging;
using Shared.CL.DTOs;
using Shared.CL.Exceptions;

namespace Shared.CL.Middleware;

public class GlobalExceptionMiddleware
{
    private readonly RequestDelegate _next;
    private readonly ILogger<GlobalExceptionMiddleware> _logger;

    public GlobalExceptionMiddleware(RequestDelegate next, ILogger<GlobalExceptionMiddleware> logger)
    {
        _next = next;
        _logger = logger;
    }

    public async Task InvokeAsync(HttpContext context)
    {
        try
        {
            await _next(context);
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Unhandled exception occurred: {Message}", ex.Message);
            await HandleExceptionAsync(context, ex);
        }
    }

    private static async Task HandleExceptionAsync(HttpContext context, Exception exception)
    {
        context.Response.ContentType = "application/json";

        ApiResponse<object> response;
        int statusCode;

        if (exception is NotFoundException notFoundEx)
        {
            statusCode = (int)HttpStatusCode.NotFound;
            response = ApiResponse<object>.Fail(notFoundEx.Message);
        }
        else if (exception is DomainException domainEx)
        {
            statusCode = (int)HttpStatusCode.BadRequest;

            List<ErrorDetail>? errors;
            if (string.IsNullOrEmpty(domainEx.Field))
            {
                errors = null;
            }
            else
            {
                errors = new List<ErrorDetail>
                {
                    new ErrorDetail(domainEx.Field, domainEx.Message)
                };
            }

            response = ApiResponse<object>.Fail(domainEx.Message, errors);
        }
        else if (exception is UnauthorizedAccessException)
        {
            statusCode = (int)HttpStatusCode.Unauthorized;
            response = ApiResponse<object>.Fail("Unauthorized access.");
        }
        else
        {
            statusCode = (int)HttpStatusCode.InternalServerError;
            response = ApiResponse<object>.Fail("An unexpected error occurred. Please try again later.");
        }

        context.Response.StatusCode = statusCode;

        JsonSerializerOptions options = new JsonSerializerOptions
        {
            PropertyNamingPolicy = JsonNamingPolicy.CamelCase
        };
        await context.Response.WriteAsync(JsonSerializer.Serialize(response, options));
    }
}
