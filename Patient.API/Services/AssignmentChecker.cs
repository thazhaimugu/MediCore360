using System.Net.Http.Headers;
using System.Text.Json;
using Patient.API.Services.Interfaces;

namespace Patient.API.Services;

public class AssignmentChecker : IAssignmentChecker
{
    private readonly IHttpClientFactory _httpClientFactory;

    public AssignmentChecker(IHttpClientFactory httpClientFactory)
    {
        _httpClientFactory = httpClientFactory;
    }

    public async Task<bool> IsDoctorAssignedToPatientAsync(int doctorUserId, int patientUserId, string bearerToken)
    {
        try
        {
            HttpClient client = _httpClientFactory.CreateClient("AppointmentApi");
            client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", bearerToken);

            // Appointment.DoctorId stores DoctorProfile.DoctorId (the auto-increment PK), not the IAM UserId —
            // so we first resolve the caller's profile to get that PK.
            HttpResponseMessage profileRes = await client.GetAsync("api/doctorprofiles/profile");
            if (!profileRes.IsSuccessStatusCode)
            {
                return false;
            }

            string profileJson = await profileRes.Content.ReadAsStringAsync();
            using JsonDocument profileDoc = JsonDocument.Parse(profileJson);

            if (!profileDoc.RootElement.TryGetProperty("data", out JsonElement profileData))
            {
                return false;
            }
            if (!profileData.TryGetProperty("doctorId", out JsonElement doctorIdEl))
            {
                return false;
            }
            int doctorProfileId = doctorIdEl.GetInt32();

            HttpResponseMessage apptRes = await client.GetAsync(
                $"api/appointments?doctorId={doctorProfileId}&patientId={patientUserId}");

            if (!apptRes.IsSuccessStatusCode)
            {
                return false;
            }

            string json = await apptRes.Content.ReadAsStringAsync();
            using JsonDocument doc = JsonDocument.Parse(json);

            if (doc.RootElement.ValueKind == JsonValueKind.Array)
            {
                return doc.RootElement.GetArrayLength() > 0;
            }

            if (doc.RootElement.TryGetProperty("data", out JsonElement data)
                && data.ValueKind == JsonValueKind.Array)
            {
                return data.GetArrayLength() > 0;
            }

            return false;
        }
        catch
        {
            return false;
        }
    }
}
