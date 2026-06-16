using Patient.API.DTOs;

namespace Patient.API.Services.Interfaces;

public interface IRecordService
{
    Task<RecordResponse> CreateAsync(int patientId, CreateRecordRequest request, int actorUserId, string actorName);
    Task<IEnumerable<RecordResponse>> GetByPatientAsync(int patientId);
    Task<IEnumerable<RecordResponse>> GetAllAsync(string? status, string? search);
    Task<RecordResponse> GetByIdAsync(int recordId);
    Task<RecordResponse> UpdateStatusAsync(int recordId, UpdateRecordStatusRequest request, int actorUserId, string actorName);
}
