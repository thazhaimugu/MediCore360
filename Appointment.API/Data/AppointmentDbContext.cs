using Appointment.API.Models;
using Microsoft.EntityFrameworkCore;

namespace Appointment.API.Data;

public class AppointmentDbContext : DbContext
{
    public AppointmentDbContext(DbContextOptions<AppointmentDbContext> options) : base(options) { }

    public DbSet<Models.Appointment> Appointments => Set<Models.Appointment>();
    public DbSet<DoctorProfile> DoctorProfiles => Set<DoctorProfile>();
    public DbSet<DoctorAvailability> DoctorAvailabilities => Set<DoctorAvailability>();
    public DbSet<PatientRequest> PatientRequests => Set<PatientRequest>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Models.Appointment>().HasQueryFilter(a => !a.IsDeleted);
        modelBuilder.Entity<DoctorProfile>().HasQueryFilter(p => !p.IsDeleted);
        modelBuilder.Entity<DoctorAvailability>().HasQueryFilter(a => !a.IsDeleted);
        modelBuilder.Entity<PatientRequest>().HasQueryFilter(r => !r.IsDeleted);

        modelBuilder.Entity<Models.Appointment>(entity =>
        {
            entity.HasKey(a => a.AppointmentId);
            entity.Property(a => a.Status).HasConversion<string>().HasMaxLength(20);
            entity.Property(a => a.CancellationReason).HasMaxLength(500);
            entity.HasIndex(a => a.PatientId);
            entity.HasIndex(a => a.DoctorId);
            entity.HasIndex(a => a.Date);
        });

        modelBuilder.Entity<DoctorProfile>(entity =>
        {
            entity.HasKey(p => p.DoctorId);
            entity.Property(p => p.Name).HasMaxLength(200).IsRequired();
            entity.Property(p => p.Specialization).HasMaxLength(200).IsRequired();
            entity.Property(p => p.Qualifications).HasMaxLength(500);
            entity.Property(p => p.Bio).HasMaxLength(1000);
            entity.Property(p => p.ContactInfo).HasMaxLength(500);
            entity.HasIndex(p => p.UserId).IsUnique().HasFilter("[UserId] IS NOT NULL");
        });

        modelBuilder.Entity<DoctorAvailability>(entity =>
        {
            entity.HasKey(a => a.DoctorAvailabilityId);
            entity.Property(a => a.SlotDurationMinutes).IsRequired().HasDefaultValue(30);
            entity.Property(a => a.TotalSlots).IsRequired();
            entity.Property(a => a.BookedSlots).HasDefaultValue(0);
            entity.Property(a => a.IsActive).HasDefaultValue(true);
            entity.HasIndex(a => a.DoctorId);
            entity.HasIndex(a => a.AvailableDate);
        });

        modelBuilder.Entity<PatientRequest>(entity =>
        {
            entity.HasKey(r => r.PatientRequestId);
            entity.Property(r => r.ProblemDescription).HasMaxLength(2000).IsRequired();
            entity.Property(r => r.PreferredSpecialization).HasMaxLength(200);
            entity.Property(r => r.ReceptionistNotes).HasMaxLength(1000);
            entity.Property(r => r.DoctorNotes).HasMaxLength(2000);
            entity.Property(r => r.Status).HasConversion<string>().HasMaxLength(20);
            entity.Property(r => r.CreatedAtUtc).HasDefaultValueSql("GETUTCDATE()");
            entity.HasIndex(r => r.PatientId);
            entity.HasIndex(r => r.Status);
        });
    }
}
