using Patient.API.DTOs;
using Patient.API.Repositories.Interfaces;
using Patient.API.Services.Interfaces;
using Shared.CL.Audit;
using Shared.CL.DTOs;
using Shared.CL.Exceptions;

namespace Patient.API.Services;

public class PatientService : IPatientService
{
    // Patient.API audit entries post to IAM.API so they appear in the global audit trail,
    // rather than a separate per-service DB that the UI never reads.
    private const string AuditCategory = "User";

    private readonly IPatientRepository _patientRepository;
    private readonly IAuditClient _auditClient;

    public PatientService(
        IPatientRepository patientRepository,
        IAuditClient auditClient)
    {
        _patientRepository = patientRepository;
        _auditClient = auditClient;
    }

    public async Task<PagedResponse<PatientResponse>> SearchAsync(
        int page, int pageSize, string? search = null)
    {
        (IEnumerable<Models.Patient> patients, int total) = await _patientRepository.SearchPagedAsync(page, pageSize, search);
        IEnumerable<PatientResponse> mapped = patients.Select(ToResponse);
        return PagedResponse<PatientResponse>.Create(mapped, total, page, pageSize);
    }

    public async Task<PatientResponse> GetByIdAsync(int id)
    {
        Models.Patient? patient = await _patientRepository.GetByIdAsync(id);
        if (patient is null)
        {
            throw new NotFoundException("Patient", id);
        }
        return ToResponse(patient);
    }

    public async Task<PatientDetailResponse> GetDetailAsync(int id)
    {
        Models.Patient? patient = await _patientRepository.GetByIdAsync(id, includeRecords: true);
        if (patient is null)
        {
            throw new NotFoundException("Patient", id);
        }

        List<RecordResponse> records = new List<RecordResponse>();
        foreach (Models.Record r in patient.Records.OrderByDescending(r => r.Date))
        {
            records.Add(new RecordResponse
            {
                RecordID = r.RecordID,
                PatientID = r.PatientID,
                DoctorID = r.DoctorID,
                PatientName = patient.Name,
                Diagnosis = r.Diagnosis,
                Treatment = r.Treatment,
                Date = r.Date,
                Status = r.Status
            });
        }

        return new PatientDetailResponse
        {
            PatientID = patient.PatientID,
            UserId = patient.UserId,
            Name = patient.Name,
            DOB = patient.DOB,
            ContactInfo = patient.ContactInfo,
            MedicalHistory = patient.MedicalHistory,
            Phone = patient.Phone,
            Gender = patient.Gender,
            BloodGroup = patient.BloodGroup,
            HomeAddress = patient.HomeAddress,
            EmergencyContact = patient.EmergencyContact,
            Records = records
        };
    }

    public async Task<PatientResponse?> GetMyProfileAsync(int currentUserId)
    {
        Models.Patient? patient = await _patientRepository.GetByUserIdAsync(currentUserId);
        if (patient is null)
        {
            return null;
        }
        return ToResponse(patient);
    }

    public async Task<PatientResponse> UpsertMyProfileAsync(
        UpdateMyProfileRequest request, int currentUserId, string currentUserName)
    {
        if (request.DOB is DateTime dob && dob >= DateTime.UtcNow)
        {
            throw new DomainException("DOB", "Date of birth must be in the past.");
        }

        Models.Patient? patient = await _patientRepository.GetByUserIdAsync(currentUserId);

        string auditAction;
        if (patient is null)
        {
            patient = new Models.Patient
            {
                UserId = currentUserId,
                Name = request.Name ?? currentUserName,
                DOB = request.DOB ?? DateTime.UtcNow.AddYears(-18),
                ContactInfo = request.ContactInfo,
                MedicalHistory = request.MedicalHistory,
                Phone = request.Phone,
                Gender = request.Gender,
                BloodGroup = request.BloodGroup,
                HomeAddress = request.HomeAddress,
                EmergencyContact = request.EmergencyContact
            };
            await _patientRepository.AddAsync(patient);
            auditAction = $"Patient profile created (PatientID={patient.PatientID})";
        }
        else
        {
            if (request.Name != null)
            {
                patient.Name = request.Name;
            }
            if (request.DOB.HasValue)
            {
                patient.DOB = request.DOB.Value;
            }
            patient.ContactInfo = request.ContactInfo;
            patient.MedicalHistory = request.MedicalHistory;
            patient.Phone = request.Phone;
            patient.Gender = request.Gender;
            patient.BloodGroup = request.BloodGroup;
            patient.HomeAddress = request.HomeAddress;
            patient.EmergencyContact = request.EmergencyContact;
            await _patientRepository.UpdateAsync(patient);
            auditAction = "Patient profile updated.";
        }

        await _auditClient.LogAsync(
            action: auditAction,
            category: AuditCategory,
            actor: string.Empty,
            target: $"PatientID={patient.PatientID}, Name='{patient.Name}'.",
            userId: currentUserId);

        return ToResponse(patient);
    }

    public async Task ArchiveAsync(int id, int actorUserId)
    {
        Models.Patient? patient = await _patientRepository.GetByIdAsync(id);
        if (patient is null)
        {
            throw new NotFoundException("Patient", id);
        }

        if (patient.IsDeleted)
        {
            throw new DomainException("Patient", "This patient record has already been archived.");
        }

        await _patientRepository.SoftDeleteAsync(id);

        await _auditClient.LogAsync(
            action: "Patient archived.",
            category: AuditCategory,
            actor: string.Empty,
            target: $"PatientID={id}, Name='{patient.Name}'.",
            userId: actorUserId);
    }

    private static PatientResponse ToResponse(Models.Patient p)
    {
        return new PatientResponse
        {
            PatientID = p.PatientID,
            UserId = p.UserId,
            Name = p.Name,
            DOB = p.DOB,
            ContactInfo = p.ContactInfo,
            MedicalHistory = p.MedicalHistory,
            Phone = p.Phone,
            Gender = p.Gender,
            BloodGroup = p.BloodGroup,
            HomeAddress = p.HomeAddress,
            EmergencyContact = p.EmergencyContact
        };
    }
}
