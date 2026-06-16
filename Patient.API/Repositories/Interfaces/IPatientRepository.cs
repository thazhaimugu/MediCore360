namespace Patient.API.Repositories.Interfaces;

public interface IPatientRepository
{
    Task<(IEnumerable<Models.Patient> Patients, int TotalCount)> SearchPagedAsync(
        int page, int pageSize, string? search = null);

    Task<Models.Patient?> GetByIdAsync(int id, bool includeRecords = false);
    Task<Models.Patient?> GetByUserIdAsync(int userId);
    Task<int> CountAsync();

    Task AddAsync(Models.Patient patient);
    Task UpdateAsync(Models.Patient patient);
    Task SoftDeleteAsync(int id);
}
