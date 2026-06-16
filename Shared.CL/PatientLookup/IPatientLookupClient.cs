namespace Shared.CL.PatientLookup;

public interface IPatientLookupClient
{
    Task<int?> GetUserIdByPatientIdAsync(int patientId, CancellationToken cancellationToken = default);
}
