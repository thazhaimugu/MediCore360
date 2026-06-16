namespace Patient.API.Repositories.Interfaces;

public interface IRecordRepository
{
    Task<IEnumerable<Models.Record>> GetByPatientAsync(int patientId);
    Task<IEnumerable<Models.Record>> GetAllAsync(string? status, string? search);
    Task<Models.Record?> GetByIdAsync(int id);
    Task AddAsync(Models.Record record);
    Task UpdateAsync(Models.Record record);
}
