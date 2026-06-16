import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { SharedModule } from '../../../shared/shared-module';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../../core/services/auth.service';
import {
  AppointmentResponse,
  AppointmentService,
  DoctorProfileResponse,
} from '../../../core/services/appointment.service';
import { LookupCacheService } from '../../../core/services/lookup-cache.service';
import { DOCTOR_NAV_ITEMS } from '../doctor-nav';

type ApptFilter = 'today' | 'upcoming' | 'past' | 'all';

interface Row {
  appointmentId: number;
  patientId: number;
  patientName: string;
  date: string;
  time: string;
  statusLabel: string;
  statusClass: string;
  cancellationReason?: string | null;
}

@Component({
  selector: 'app-doctor-appointments',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './appointments.component.html',
  styleUrls: ['./appointments.component.css'],
})
export class DoctorAppointmentsComponent implements OnInit {
  navItems = DOCTOR_NAV_ITEMS;

  loading = false;
  errorMsg = '';
  successMsg = '';
  completingId: number | null = null;

  doctorId: number | null = null;

  rows: Row[] = [];
  filtered: Row[] = [];

  activeFilter: ApptFilter = 'today';
  filters: { key: ApptFilter; label: string }[] = [
    { key: 'today',    label: 'Today' },
    { key: 'upcoming', label: 'Upcoming' },
    { key: 'past',     label: 'Past' },
    { key: 'all',      label: 'All' },
  ];

  search = '';
  status = '';
  readonly statuses = ['', 'Scheduled', 'Confirmed', 'Completed', 'Cancelled', 'NoShow'];

  private auth = inject(AuthService);
  private appts = inject(AppointmentService);
  private lookup = inject(LookupCacheService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void { this.load(); }

  load(): void {
    const user = this.auth.getUser();
    if (!user?.userId) { this.errorMsg = 'You must be logged in.'; return; }

    this.loading = true;
    this.errorMsg = '';

    forkJoin({
      doctors:  this.lookup.doctors$().pipe(catchError(() => of([] as DoctorProfileResponse[]))),
      patNames: this.lookup.patientNameMap$().pipe(catchError(() => of(new Map<number, string>()))),
      appts:    this.appts.getAllAppointments().pipe(catchError(() => of({ data: [] as AppointmentResponse[] } as any))),
    }).subscribe({
      next: ({ doctors, patNames, appts }) => {
        const profiles = doctors as DoctorProfileResponse[];
        const me = profiles.find(d => d.userId === user.userId);
        this.doctorId = me?.doctorId ?? null;

        if (this.doctorId == null) {
          this.loading = false;
          this.errorMsg = 'Doctor profile not found. Set up your profile first.';
          this.cdr.detectChanges();
          return;
        }

        const nameById = patNames;

        const list = (appts?.data ?? []) as AppointmentResponse[];
        const mine = list.filter(a => a.doctorId === this.doctorId);

        this.rows = mine.map(a => {
          const label = this.statusLabel(a.status);
          return {
            appointmentId:      a.appointmentId,
            patientId:          a.patientId,
            patientName:        nameById.get(a.patientId) ?? `Patient #${a.patientId}`,
            date:               a.date,
            time:               (a.time || '').slice(0, 5),
            statusLabel:        label,
            statusClass:        this.statusClass(label),
            cancellationReason: a.cancellationReason,
          };
        });

        this.applyFilter();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load appointments.';
        this.cdr.detectChanges();
      },
    });
  }

  setFilter(f: ApptFilter): void {
    this.activeFilter = f;
    this.applyFilter();
  }

  private isTerminal(statusLabel: string): boolean {
    return statusLabel === 'Completed' || statusLabel === 'Cancelled' || statusLabel === 'NoShow';
  }

  applyFilter(): void {
    const today = new Date().toISOString().slice(0, 10);
    const q = this.search.trim().toLowerCase();

    this.filtered = this.rows
      .filter(r => {
        const d = (r.date || '').slice(0, 10);
        switch (this.activeFilter) {
          case 'today':    if (d !== today) return false; break;
          case 'upcoming': if (d <= today || this.isTerminal(r.statusLabel))  return false; break;
          case 'past':     if (d >= today && !this.isTerminal(r.statusLabel)) return false; break;
        }
        if (this.status && r.statusLabel !== this.status) return false;
        if (q && !r.patientName.toLowerCase().includes(q)) return false;
        return true;
      })
      .sort((a, b) => {
        const da = (a.date || '') + ' ' + (a.time || '');
        const db = (b.date || '') + ' ' + (b.time || '');
        return da.localeCompare(db);
      });
  }

  counts(): Record<ApptFilter, number> {
    const today = new Date().toISOString().slice(0, 10);
    return {
      all:      this.rows.length,
      today:    this.rows.filter(r => (r.date || '').slice(0, 10) === today).length,
      upcoming: this.rows.filter(r => (r.date || '').slice(0, 10) > today && !this.isTerminal(r.statusLabel)).length,
      past:     this.rows.filter(r => (r.date || '').slice(0, 10) < today || this.isTerminal(r.statusLabel)).length,
    };
  }

  initials(name: string | null | undefined): string {
    return (name ?? '').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase() || '?';
  }

  canComplete(r: Row): boolean {
    return r.statusLabel === 'Scheduled'
        || r.statusLabel === 'Confirmed'
        || r.statusLabel === 'Rescheduled';
  }

  complete(r: Row): void {
    if (!this.canComplete(r) || this.completingId === r.appointmentId) return;
    if (!confirm(`Mark appointment with ${r.patientName} as completed?`)) return;

    this.successMsg = '';
    this.errorMsg = '';
    this.completingId = r.appointmentId;

    this.appts.completeAppointment(r.appointmentId).subscribe({
      next: res => {
        this.completingId = null;
        if (res?.success) {
          r.statusLabel = 'Completed';
          r.statusClass = this.statusClass('Completed');
          this.applyFilter();
          this.successMsg = `Appointment #${r.appointmentId} marked as completed.`;
          setTimeout(() => { this.successMsg = ''; this.cdr.detectChanges(); }, 3500);
        } else {
          this.errorMsg = res?.message ?? 'Could not complete the appointment.';
        }
        this.cdr.detectChanges();
      },
      error: err => {
        this.completingId = null;
        this.errorMsg = this.formatHttpError(err);
        this.cdr.detectChanges();
      },
    });
  }

  private formatHttpError(err: any): string {
    const msg = err?.error?.message;
    if (msg) return msg;

    if (err?.error?.errors) {
      const errs = err.error.errors;
      if (Array.isArray(errs) && errs.length) {
        return errs.map((e: any) => e.message ?? e).join(' ');
      }
      if (typeof errs === 'object') {
        const flat = ([] as string[]).concat(...(Object.values(errs) as string[][]));
        if (flat.length) return flat.join(' ');
      }
    }

    switch (err?.status) {
      case 0:   return 'Cannot reach the server. Is the API running?';
      case 401: return 'Your session has expired. Please sign in again.';
      case 403: return 'You are not allowed to complete this appointment.';
      case 404: return 'Complete endpoint not found — restart the Appointment.API service to pick up the new code.';
      case 405: return 'Wrong HTTP method — restart the Appointment.API service to pick up the new code.';
      default:  return `Could not complete the appointment (HTTP ${err?.status ?? '?'}).`;
    }
  }

  statusLabel(s: any): string {
    const m: Record<string, string> = {
      '0': 'Scheduled', '1': 'Confirmed', '2': 'Completed', '3': 'Cancelled', '4': 'NoShow',
      Scheduled: 'Scheduled', Confirmed: 'Confirmed', Completed: 'Completed', Cancelled: 'Cancelled', NoShow: 'NoShow',
    };
    return m[String(s)] ?? String(s);
  }

  statusClass(label: string): string {
    const m: Record<string, string> = {
      Scheduled: 'pill-b', Confirmed: 'pill-r', Completed: 'pill-d', Cancelled: 'pill-x', NoShow: 'pill-a',
    };
    return m[label] ?? 'pill-x';
  }

  trackById(_i: number, r: { appointmentId: number }) { return r.appointmentId; }
}
