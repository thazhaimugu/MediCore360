import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface DateRange { fromUtc?: string | null; toUtc?: string | null; }

export interface PatientVolume { totalPatients: number; range: DateRange; }
export interface Revenue {
  invoiceCount: number;
  totalBilled: number;
  totalCollected: number;
  outstanding: number;
  paymentCount: number;
  refundCount: number;
  totalRefunded: number;
  range: DateRange;
}
export interface AppointmentMetrics {
  totalAppointments: number;
  scheduled: number;
  confirmed: number;
  completed: number;
  cancelled: number;
  noShow: number;
  completionRate: number;
  cancellationRate: number;
  range: DateRange;
}
export interface PrescriptionMetrics {
  totalIssued: number;
  active: number;
  cancelled: number;
  renewed: number;
  range: DateRange;
}
export interface DashboardMetrics {
  patients: PatientVolume;
  revenue: Revenue;
  appointments: AppointmentMetrics;
  prescriptions: PrescriptionMetrics;
  range: DateRange;
}

@Injectable({ providedIn: 'root' })
export class AnalyticsService {
  constructor(private http: HttpClient) {}

  getDashboard(from?: Date, to?: Date): Observable<{ data: DashboardMetrics }> {
    return this.http.get<{ data: DashboardMetrics }>('/api/analytics/dashboard', { params: this.range(from, to) });
  }

  private range(from?: Date, to?: Date): HttpParams {
    let p = new HttpParams();
    if (from) p = p.set('from', from.toISOString());
    if (to)   p = p.set('to', to.toISOString());
    return p;
  }
}
