using System.ComponentModel.DataAnnotations;

namespace Patient.API.DTOs;

public class UpdateMyProfileRequest
{
    [MaxLength(200)] public string? Name { get; set; }
    public DateTime? DOB { get; set; }
    [MaxLength(500)] public string? ContactInfo { get; set; }
    [MaxLength(2000)] public string? MedicalHistory { get; set; }

    [MaxLength(20)]  public string? Phone { get; set; }
    [MaxLength(20)]  public string? Gender { get; set; }
    [MaxLength(10)]  public string? BloodGroup { get; set; }
    [MaxLength(500)] public string? HomeAddress { get; set; }
    [MaxLength(200)] public string? EmergencyContact { get; set; }
}

public class PatientResponse
{
    public int PatientID { get; set; }
    public int? UserId { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateTime DOB { get; set; }
    public string? ContactInfo { get; set; }
    public string? MedicalHistory { get; set; }
    public string? Phone { get; set; }
    public string? Gender { get; set; }
    public string? BloodGroup { get; set; }
    public string? HomeAddress { get; set; }
    public string? EmergencyContact { get; set; }
}

public class PatientDetailResponse
{
    public int PatientID { get; set; }
    public int? UserId { get; set; }
    public string Name { get; set; } = string.Empty;
    public DateTime DOB { get; set; }
    public string? ContactInfo { get; set; }
    public string? MedicalHistory { get; set; }
    public string? Phone { get; set; }
    public string? Gender { get; set; }
    public string? BloodGroup { get; set; }
    public string? HomeAddress { get; set; }
    public string? EmergencyContact { get; set; }
    public IEnumerable<RecordResponse> Records { get; set; } = new List<RecordResponse>();
}
