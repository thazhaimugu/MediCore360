namespace IAM.API.DTOs;

public class StaffCountsResponse
{
    public int Doctors { get; set; }
    public int Nurses { get; set; }
    public int Receptionists { get; set; }
    public int Total => Doctors + Nurses + Receptionists;
}
