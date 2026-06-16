using Appointment.API.Data;
using Appointment.API.Enums;
using Appointment.API.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Appointment.API.Repositories;

public class AppointmentRepository : IAppointmentRepository
{
    private readonly AppointmentDbContext _context;

    public AppointmentRepository(AppointmentDbContext context)
    {
        _context = context;
    }

    public async Task<IEnumerable<Models.Appointment>> GetAllAsync(
        int? patientId = null,
        int? doctorId = null,
        AppointmentStatus? status = null,
        DateTime? dateFrom = null,
        DateTime? dateTo = null)
    {
        IQueryable<Models.Appointment> query = _context.Appointments.AsNoTracking();

        if (patientId.HasValue)
        {
            query = query.Where(a => a.PatientId == patientId.Value);
        }

        if (doctorId.HasValue)
        {
            query = query.Where(a => a.DoctorId == doctorId.Value);
        }

        if (status.HasValue)
        {
            query = query.Where(a => a.Status == status.Value);
        }

        if (dateFrom.HasValue)
        {
            query = query.Where(a => a.Date >= dateFrom.Value);
        }

        if (dateTo.HasValue)
        {
            query = query.Where(a => a.Date <= dateTo.Value);
        }

        return await query.OrderBy(a => a.Date).ThenBy(a => a.Time).ToListAsync();
    }

    public async Task<Models.Appointment?> GetByIdAsync(int id)
    {
        return await _context.Appointments.AsNoTracking()
            .FirstOrDefaultAsync(a => a.AppointmentId == id);
    }

    public async Task<IEnumerable<TimeSpan>> GetBookedTimesAsync(int doctorId, DateTime date)
    {
        return await _context.Appointments.AsNoTracking()
            .Where(a => a.DoctorId == doctorId
                && a.Date.Date == date.Date
                && a.Status != AppointmentStatus.Cancelled)
            .Select(a => a.Time)
            .ToListAsync();
    }

    public async Task<Models.Appointment> CreateAsync(Models.Appointment appointment)
    {
        _context.Appointments.Add(appointment);
        await _context.SaveChangesAsync();
        return appointment;
    }

    public async Task<Models.Appointment> UpdateAsync(Models.Appointment appointment)
    {
        _context.Appointments.Update(appointment);
        await _context.SaveChangesAsync();
        return appointment;
    }

    public async Task<bool> SoftDeleteAsync(int id)
    {
        Models.Appointment? appointment = await _context.Appointments
            .FirstOrDefaultAsync(a => a.AppointmentId == id);

        if (appointment is null)
        {
            return false;
        }

        appointment.IsDeleted = true;
        await _context.SaveChangesAsync();
        return true;
    }
}
