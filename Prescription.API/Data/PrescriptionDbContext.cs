using Microsoft.EntityFrameworkCore;

namespace Prescription.API.Data;

public class PrescriptionDbContext : DbContext
{
    public PrescriptionDbContext(DbContextOptions<PrescriptionDbContext> options) : base(options) { }

    public DbSet<Prescription.API.Models.Prescription> Prescriptions => Set<Prescription.API.Models.Prescription>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.Entity<Prescription.API.Models.Prescription>(entity =>
        {
            entity.HasKey(e => e.PrescriptionId);

            entity.Property(e => e.Medication)
                  .HasMaxLength(200)
                  .IsRequired();

            entity.Property(e => e.Dosage)
                  .HasMaxLength(200)
                  .IsRequired();

            entity.Property(e => e.Status)
                  .HasConversion<string>()
                  .HasMaxLength(20);

            entity.HasIndex(e => e.PatientId);
            entity.HasIndex(e => e.DoctorId);
            entity.HasIndex(e => e.Status);
            entity.HasIndex(e => e.IsDeleted);

            entity.HasQueryFilter(e => !e.IsDeleted);
        });

    }
}
