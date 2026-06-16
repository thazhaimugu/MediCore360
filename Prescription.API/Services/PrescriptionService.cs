using Prescription.API.DTOs;
using Prescription.API.Enums;
using Prescription.API.Repositories.Interfaces;
using Prescription.API.Services.Interfaces;
using Shared.CL.Exceptions;

namespace Prescription.API.Services;

public class PrescriptionService : IPrescriptionService
{
    private readonly IPrescriptionRepository _repository;
    private readonly IPrescriptionNotifier _notifier;

    public PrescriptionService(
        IPrescriptionRepository repository,
        IPrescriptionNotifier notifier)
    {
        _repository = repository;
        _notifier = notifier;
    }

    public async Task<IEnumerable<PrescriptionResponse>> GetAllAsync(
        int? patientId,
        int? doctorId,
        PrescriptionStatus? status)
    {
        IEnumerable<Models.Prescription> prescriptions = await _repository.GetAllAsync(patientId, doctorId, status);
        return prescriptions.Select(MapToResponse);
    }

    public async Task<PrescriptionResponse> GetByIdAsync(int id)
    {
        Models.Prescription? prescription = await _repository.GetByIdAsync(id);
        if (prescription is null)
        {
            throw new NotFoundException(nameof(Models.Prescription), id);
        }
        return MapToResponse(prescription);
    }

    public async Task<PrescriptionResponse> CreateAsync(CreatePrescriptionRequest request)
    {
        Models.Prescription prescription = new Models.Prescription
        {
            PatientId = request.PatientId,
            DoctorId = request.DoctorId,
            Medication = request.Medication,
            Dosage = request.Dosage,
            Date = request.Date,
            Status = PrescriptionStatus.Active
        };

        Models.Prescription created = await _repository.AddAsync(prescription);

        await _notifier.NotifyPrescriptionCreatedAsync(created);

        return MapToResponse(created);
    }

    public async Task<PrescriptionResponse> CancelAsync(int id)
    {
        Models.Prescription? prescription = await _repository.GetByIdAsync(id);
        if (prescription is null)
        {
            throw new NotFoundException(nameof(Models.Prescription), id);
        }

        if (prescription.Status == PrescriptionStatus.Cancelled)
        {
            throw new DomainException("Status", "Prescription is already cancelled.");
        }

        if (prescription.Status == PrescriptionStatus.Renewed)
        {
            throw new DomainException(
                "Status",
                "Cannot cancel a renewed prescription. Cancel the active renewed copy instead.");
        }

        prescription.Status = PrescriptionStatus.Cancelled;
        Models.Prescription updated = await _repository.UpdateAsync(prescription);

        await _notifier.NotifyPrescriptionCancelledAsync(updated);

        return MapToResponse(updated);
    }

    public async Task<PrescriptionResponse> RenewAsync(int id, RenewPrescriptionRequest request)
    {
        Models.Prescription? original = await _repository.GetByIdAsync(id);
        if (original is null)
        {
            throw new NotFoundException(nameof(Models.Prescription), id);
        }

        if (original.Status == PrescriptionStatus.Cancelled)
        {
            throw new DomainException("Status", "Cannot renew a cancelled prescription.");
        }

        original.Status = PrescriptionStatus.Renewed;
        await _repository.UpdateAsync(original);

        string medication = string.IsNullOrWhiteSpace(request.Medication)
            ? original.Medication
            : request.Medication.Trim();
        string dosage = string.IsNullOrWhiteSpace(request.Dosage)
            ? original.Dosage
            : request.Dosage.Trim();

        Models.Prescription renewed = new Models.Prescription
        {
            PatientId = original.PatientId,
            DoctorId = original.DoctorId,
            Medication = medication,
            Dosage = dosage,
            Date = request.NewDate,
            Status = PrescriptionStatus.Active
        };

        Models.Prescription created = await _repository.AddAsync(renewed);

        await _notifier.NotifyPrescriptionRenewedAsync(created);

        return MapToResponse(created);
    }

    private static PrescriptionResponse MapToResponse(Models.Prescription p)
    {
        return new PrescriptionResponse
        {
            PrescriptionId = p.PrescriptionId,
            PatientId = p.PatientId,
            DoctorId = p.DoctorId,
            Medication = p.Medication,
            Dosage = p.Dosage,
            Date = p.Date,
            Status = p.Status
        };
    }
}
