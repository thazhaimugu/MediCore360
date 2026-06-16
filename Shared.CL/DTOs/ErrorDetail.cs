namespace Shared.CL.DTOs;

public class ErrorDetail
{
    public string Field { get; set; } = string.Empty;
    public string Message { get; set; } = string.Empty;

    public ErrorDetail() { }

    public ErrorDetail(string field, string message)
    {
        Field = field;
        Message = message;
    }
}
