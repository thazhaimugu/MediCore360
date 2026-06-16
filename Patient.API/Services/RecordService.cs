using Patient.API.DTOs;
using Patient.API.Enums;
using Patient.API.Repositories.Interfaces;
using Patient.API.Services.Interfaces;
using Shared.CL.Audit;
using Shared.CL.Exceptions;

namespace Patient.API.Services;

public class RecordService : IRecordService
{
    private const string AuditCategory = "Record";

    private readonly IRecordRepository _recordRepository;
    private readonly IPatientRepository _patientRepository;
    private readonly IAuditClient _auditClient;

    public RecordService(
        IRecordRepository recordRepository,
        IPatientRepository patientRepository,
        IAuditClient auditClient)
    {
        _recordRepository = recordRepository;
        _patientRepository = patientRepository;
        _auditClient = auditClient;
    }

    public async Task<RecordResponse> CreateAsync(
        int patientId, CreateRecordRequest request, int actorUserId, string actorName)
    {
        Models.Patient? patient = await _patientRepository.GetByIdAsync(patientId);
        if (patient is null)
        {
            throw new NotFoundException("Patient", patientId);
        }

        Models.Record record = new Models.Record
        {
            PatientID = patientId,
            DoctorID = actorUserId,
            Diagnosis = request.Diagnosis.Trim(),
            Treatment = request.Treatment?.Trim(),
            Date = request.Date ?? DateTime.UtcNow,
            Status = RecordStatuses.Active
        };

        await _recordRepository.AddAsync(record);
        await _auditClient.LogAsync(
            action: "Medical record created.",
            category: AuditCategory,
            actor: actorName ?? string.Empty,
            target: $"Record #{record.RecordID} for patient '{patient.Name}' (PatientID={patientId}).",
            userId: actorUserId);

        return ToResponse(record, patient.Name);
    }

    public async Task<IEnumerable<RecordResponse>> GetByPatientAsync(int patientId)
    {
        Models.Patient? patient = await _patientRepository.GetByIdAsync(patientId);
        if (patient is null)
        {
            throw new NotFoundException("Patient", patientId);
        }

        IEnumerable<Models.Record> records = await _recordRepository.GetByPatientAsync(patientId);

        List<RecordResponse> result = new List<RecordResponse>();
        foreach (Models.Record r in records)
        {
            result.Add(ToResponse(r, patient.Name));
        }
        return result;
    }

    public async Task<IEnumerable<RecordResponse>> GetAllAsync(string? status, string? search)
    {
        IEnumerable<Models.Record> records = await _recordRepository.GetAllAsync(status, search);

        List<RecordResponse> result = new List<RecordResponse>();
        foreach (Models.Record r in records)
        {
            result.Add(ToResponse(r, r.Patient?.Name ?? string.Empty));
        }
        return result;
    }

    public async Task<RecordResponse> GetByIdAsync(int recordId)
    {
        Models.Record? record = await _recordRepository.GetByIdAsync(recordId);
        if (record is null)
        {
            throw new NotFoundException("Record", recordId);
        }

        string patientName = record.Patient?.Name ?? string.Empty;
        return ToResponse(record, patientName);
    }

    public async Task<RecordResponse> UpdateStatusAsync(
        int recordId, UpdateRecordStatusRequest request, int actorUserId, string actorName)
    {
        if (!RecordStatuses.IsValid(request.Status))
        {
            throw new DomainException(
                "Status",
                $"Invalid status. Valid values: {RecordStatuses.Active}, {RecordStatuses.FollowUp}, {RecordStatuses.Closed}.");
        }

        Models.Record? record = await _recordRepository.GetByIdAsync(recordId);
        if (record is null)
        {
            throw new NotFoundException("Record", recordId);
        }

        // Detach the navigation property before updating to prevent EF from touching the Patient table.
        string patientName = record.Patient?.Name ?? string.Empty;
        record.Patient = null;

        record.Status = request.Status;
        if (!string.IsNullOrWhiteSpace(request.Treatment))
        {
            record.Treatment = request.Treatment.Trim();
        }

        await _recordRepository.UpdateAsync(record);
        await _auditClient.LogAsync(
            action: $"Record status updated to '{request.Status}'.",
            category: AuditCategory,
            actor: actorName ?? string.Empty,
            target: $"Record #{record.RecordID} (patient '{patientName}').",
            userId: actorUserId);

        return ToResponse(record, patientName);
    }

    private static RecordResponse ToResponse(Models.Record r, string patientName)
    {
        return new RecordResponse
        {
            RecordID = r.RecordID,
            PatientID = r.PatientID,
            DoctorID = r.DoctorID,
            PatientName = patientName,
            Diagnosis = r.Diagnosis,
            Treatment = r.Treatment,
            Date = r.Date,
            Status = r.Status
        };
    }
}
