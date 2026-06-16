using Microsoft.EntityFrameworkCore;
using Patient.API.Models;

namespace Patient.API.Data;

public class PatientDbContext(DbContextOptions<PatientDbContext> options) : DbContext(options)
{
    public DbSet<Models.Patient> Patients => Set<Models.Patient>();
    public DbSet<Record> Records => Set<Record>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Models.Patient>().HasQueryFilter(p => !p.IsDeleted);

        modelBuilder.Entity<Models.Patient>(entity =>
        {
            entity.Property(p => p.Name).IsRequired().HasMaxLength(200);
            entity.Property(p => p.ContactInfo).HasMaxLength(500);
            entity.Property(p => p.MedicalHistory).HasMaxLength(2000);
            entity.HasIndex(p => p.UserId).IsUnique().HasFilter("[UserId] IS NOT NULL");
            entity.HasIndex(p => p.Name);
        });

        modelBuilder.Entity<Record>(entity =>
        {
            entity.Property(r => r.Diagnosis).IsRequired().HasMaxLength(1000);
            entity.Property(r => r.Treatment).HasMaxLength(2000);
            entity.Property(r => r.Status).IsRequired().HasMaxLength(50);

            entity.HasOne(r => r.Patient)
                .WithMany(p => p.Records)
                .HasForeignKey(r => r.PatientID)
                .OnDelete(DeleteBehavior.Cascade);

            entity.HasIndex(r => r.PatientID);
            entity.HasIndex(r => r.DoctorID);
            entity.HasIndex(r => r.Status);
            entity.HasIndex(r => r.Date);
        });
    }
}
