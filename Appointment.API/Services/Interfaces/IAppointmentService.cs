using Appointment.API.DTOs;
using Appointment.API.Enums;

namespace Appointment.API.Services.Interfaces;

public interface IAppointmentService
{
    Task<IEnumerable<AppointmentResponse>> GetAllAsync(
        int? patientId = null,
        int? doctorId = null,
        AppointmentStatus? status = null,
        DateTime? dateFrom = null,
        DateTime? dateTo = null);

    Task<AppointmentResponse> GetByIdAsync(int id);
    Task<AppointmentResponse> CreateAsync(CreateAppointmentRequest request);
    Task<AppointmentResponse> CancelAsync(int id, CancelAppointmentRequest request);
    Task<AppointmentResponse> RescheduleAsync(int id, RescheduleAppointmentRequest request);
    Task<AppointmentResponse> CompleteAsync(int id, int doctorId);
}
