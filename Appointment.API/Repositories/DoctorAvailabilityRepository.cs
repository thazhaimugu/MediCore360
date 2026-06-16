using Appointment.API.Data;
using Appointment.API.Models;
using Appointment.API.Repositories.Interfaces;
using Microsoft.EntityFrameworkCore;

namespace Appointment.API.Repositories;

public class DoctorAvailabilityRepository : IDoctorAvailabilityRepository
{
    private readonly AppointmentDbContext _context;

    public DoctorAvailabilityRepository(AppointmentDbContext context)
    {
        _context = context;
    }

    public async Task<IEnumerable<DoctorAvailability>> GetAllAsync(
        int? doctorId = null,
        DateTime? dateFrom = null,
        DateTime? dateTo = null,
        bool? activeOnly = null)
    {
        IQueryable<DoctorAvailability> query = _context.DoctorAvailabilities.AsNoTracking();

        if (doctorId.HasValue)
        {
            query = query.Where(a => a.DoctorId == doctorId.Value);
        }

        if (dateFrom.HasValue)
        {
            query = query.Where(a => a.AvailableDate.Date >= dateFrom.Value.Date);
        }

        if (dateTo.HasValue)
        {
            query = query.Where(a => a.AvailableDate.Date <= dateTo.Value.Date);
        }

        if (activeOnly.HasValue && activeOnly.Value)
        {
            query = query.Where(a => a.IsActive && a.BookedSlots < a.TotalSlots);
        }

        return await query.OrderBy(a => a.AvailableDate).ThenBy(a => a.StartTime).ToListAsync();
    }

    public async Task<DoctorAvailability?> GetByIdAsync(int id)
    {
        return await _context.DoctorAvailabilities.AsNoTracking()
            .FirstOrDefaultAsync(a => a.DoctorAvailabilityId == id);
    }

    public async Task<DoctorAvailability?> GetByDoctorAndDateAsync(int doctorId, DateTime date)
    {
        return await _context.DoctorAvailabilities.AsNoTracking()
            .FirstOrDefaultAsync(a => a.DoctorId == doctorId
                && a.AvailableDate.Date == date.Date
                && a.IsActive);
    }

    public async Task<DoctorAvailability> CreateAsync(DoctorAvailability availability)
    {
        _context.DoctorAvailabilities.Add(availability);
        await _context.SaveChangesAsync();
        return availability;
    }

    public async Task<DoctorAvailability> UpdateAsync(DoctorAvailability availability)
    {
        _context.DoctorAvailabilities.Update(availability);
        await _context.SaveChangesAsync();
        return availability;
    }

    public async Task<bool> IncrementBookedSlotsAsync(int id)
    {
        DoctorAvailability? availability = await _context.DoctorAvailabilities
            .FirstOrDefaultAsync(a => a.DoctorAvailabilityId == id);

        if (availability is null)
        {
            return false;
        }
        if (availability.BookedSlots >= availability.TotalSlots)
        {
            return false;
        }

        availability.BookedSlots++;
        await _context.SaveChangesAsync();
        return true;
    }

    public async Task<bool> DecrementBookedSlotsAsync(int id)
    {
        DoctorAvailability? availability = await _context.DoctorAvailabilities
            .FirstOrDefaultAsync(a => a.DoctorAvailabilityId == id);

        if (availability is null)
        {
            return false;
        }
        if (availability.BookedSlots <= 0)
        {
            return false;
        }

        availability.BookedSlots--;
        await _context.SaveChangesAsync();
        return true;
    }

    public async Task<bool> SoftDeleteAsync(int id)
    {
        DoctorAvailability? availability = await _context.DoctorAvailabilities
            .FirstOrDefaultAsync(a => a.DoctorAvailabilityId == id);

        if (availability is null)
        {
            return false;
        }

        availability.IsDeleted = true;
        await _context.SaveChangesAsync();
        return true;
    }
}
