namespace Shared.CL.Exceptions;

public class DomainException : Exception
{
    public string? Field { get; }

    public DomainException(string message) : base(message) { }

    public DomainException(string field, string message) : base(message)
    {
        Field = field;
    }

    public DomainException(string message, Exception innerException) : base(message, innerException) { }
}
