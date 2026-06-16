using Appointment.API.Enums;

namespace Appointment.API.Repositories.Interfaces;

public interface IAppointmentRepository
{
    Task<IEnumerable<Models.Appointment>> GetAllAsync(
        int? patientId = null,
        int? doctorId = null,
        AppointmentStatus? status = null,
        DateTime? dateFrom = null,
        DateTime? dateTo = null);

    Task<Models.Appointment?> GetByIdAsync(int id);
    Task<IEnumerable<TimeSpan>> GetBookedTimesAsync(int doctorId, DateTime date);
    Task<Models.Appointment> CreateAsync(Models.Appointment appointment);
    Task<Models.Appointment> UpdateAsync(Models.Appointment appointment);
    Task<bool> SoftDeleteAsync(int id);
}
