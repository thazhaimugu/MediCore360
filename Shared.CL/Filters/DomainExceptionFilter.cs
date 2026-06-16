using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Shared.CL.DTOs;
using Shared.CL.Exceptions;

namespace Shared.CL.Filters;

public class DomainExceptionFilter : IExceptionFilter
{
    public void OnException(ExceptionContext context)
    {
        if (context.Exception is DomainException domainEx)
        {
            List<ErrorDetail> errors = new List<ErrorDetail>();
            if (!string.IsNullOrEmpty(domainEx.Field))
            {
                errors.Add(new ErrorDetail(domainEx.Field, domainEx.Message));
            }

            List<ErrorDetail>? errorsForResponse;
            if (errors.Count > 0)
            {
                errorsForResponse = errors;
            }
            else
            {
                errorsForResponse = null;
            }

            ApiResponse<object> response = ApiResponse<object>.Fail(domainEx.Message, errorsForResponse);

            context.Result = new BadRequestObjectResult(response);
            context.ExceptionHandled = true;
            return;
        }

        if (context.Exception is NotFoundException notFoundEx)
        {
            ApiResponse<object> response = ApiResponse<object>.Fail(notFoundEx.Message);
            context.Result = new NotFoundObjectResult(response);
            context.ExceptionHandled = true;
        }
    }
}
