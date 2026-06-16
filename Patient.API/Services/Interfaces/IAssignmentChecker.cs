namespace Patient.API.Services.Interfaces;

public interface IAssignmentChecker
{
    Task<bool> IsDoctorAssignedToPatientAsync(int doctorUserId, int patientUserId, string bearerToken);
}
