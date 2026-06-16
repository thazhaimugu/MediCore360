namespace Analytics.API.DTOs;

public class DateRange
{
    public DateTime? FromUtc { get; set; }
    public DateTime? ToUtc { get; set; }
}

public class PatientVolumeResponse
{
    public int TotalPatients { get; set; }
    public DateRange Range { get; set; } = new DateRange();
}

public class RevenueResponse
{
    public int InvoiceCount { get; set; }
    public decimal TotalBilled { get; set; }
    public decimal TotalCollected { get; set; }
    public decimal Outstanding { get; set; }
    public int PaymentCount { get; set; }
    public int RefundCount { get; set; }
    public decimal TotalRefunded { get; set; }
    public DateRange Range { get; set; } = new DateRange();
}

public class AppointmentMetricsResponse
{
    public int TotalAppointments { get; set; }
    public int Scheduled { get; set; }
    public int Confirmed { get; set; }
    public int Completed { get; set; }
    public int Cancelled { get; set; }
    public int NoShow { get; set; }
    public double CompletionRate { get; set; }
    public double CancellationRate { get; set; }
    public DateRange Range { get; set; } = new DateRange();
}

public class PrescriptionMetricsResponse
{
    public int TotalIssued { get; set; }
    public int Active { get; set; }
    public int Cancelled { get; set; }
    public int Renewed { get; set; }
    public DateRange Range { get; set; } = new DateRange();
}

public class DashboardResponse
{
    public PatientVolumeResponse Patients { get; set; } = new PatientVolumeResponse();
    public RevenueResponse Revenue { get; set; } = new RevenueResponse();
    public AppointmentMetricsResponse Appointments { get; set; } = new AppointmentMetricsResponse();
    public PrescriptionMetricsResponse Prescriptions { get; set; } = new PrescriptionMetricsResponse();
    public DateRange Range { get; set; } = new DateRange();
}
