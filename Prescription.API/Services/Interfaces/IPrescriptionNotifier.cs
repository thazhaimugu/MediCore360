namespace Prescription.API.Services.Interfaces;

public interface IPrescriptionNotifier
{
    Task NotifyPrescriptionCreatedAsync(Models.Prescription prescription);
    Task NotifyPrescriptionCancelledAsync(Models.Prescription prescription);
    Task NotifyPrescriptionRenewedAsync(Models.Prescription renewed);
}
