using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.Mvc.Filters;
using Shared.CL.DTOs;

namespace Shared.CL.Filters;

public class ValidateModelFilter : IActionFilter
{
    public void OnActionExecuting(ActionExecutingContext context)
    {
        if (context.ModelState.IsValid)
        {
            return;
        }

        List<ErrorDetail> errors = new List<ErrorDetail>();
        foreach (var kvp in context.ModelState)
        {
            if (kvp.Value is null)
            {
                continue;
            }

            foreach (var err in kvp.Value.Errors)
            {
                errors.Add(new ErrorDetail(kvp.Key, err.ErrorMessage));
            }
        }

        ApiResponse<object> response = ApiResponse<object>.Fail("Validation failed.", errors);
        context.Result = new BadRequestObjectResult(response);
    }

    public void OnActionExecuted(ActionExecutedContext context)
    {
    }
}
