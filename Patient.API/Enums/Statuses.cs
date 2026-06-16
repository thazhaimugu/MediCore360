namespace Patient.API.Enums;

public static class RecordStatuses
{
    public const string Active = "Active";
    public const string FollowUp = "Follow-up";
    public const string Closed = "Closed";

    public static bool IsValid(string? value) => value is Active or FollowUp or Closed;
}
