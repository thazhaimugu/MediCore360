using Patient.API.DTOs;
using Shared.CL.DTOs;


namespace Patient.API.Services.Interfaces;

public interface IPatientService
{
    Task<PagedResponse<PatientResponse>> SearchAsync(int page, int pageSize, string? search = null);
    Task<PatientResponse> GetByIdAsync(int id);
    Task<PatientDetailResponse> GetDetailAsync(int id);

    Task<PatientResponse?> GetMyProfileAsync(int currentUserId);
    Task<PatientResponse> UpsertMyProfileAsync(UpdateMyProfileRequest request, int currentUserId, string currentUserName);
    Task ArchiveAsync(int id, int actorUserId);
}
