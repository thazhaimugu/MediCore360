import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AppointmentService } from '../../../core/services/appointment.service';
import { LookupCacheService } from '../../../core/services/lookup-cache.service';
import { SharedModule } from '../../../shared/shared-module';
import { ADMIN_NAV_ITEMS } from '../admin-nav';

interface AppointmentRow {
  appointmentId: number;
  patientId: number;
  doctorId: number;
  patientName: string;
  doctorName: string;
  date: Date;
  timeLabel: string;
  statusLabel: string;
  statusClass: string;
  isCancelled: boolean;
}

@Component({
  selector: 'app-all-appointments',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './all-appointments.component.html',
})
export class AllAppointmentsComponent implements OnInit {
  navItems = ADMIN_NAV_ITEMS;

  loading = false;
  successMsg = '';
  errorMsg = '';

  allRows: AppointmentRow[] = [];
  rows: AppointmentRow[] = [];

  search = '';
  status = '';
  dateFilter = '';
  statuses = ['Scheduled', 'Confirmed', 'Completed', 'Cancelled', 'NoShow'];

  totalCount = 0;
  todayCount = 0;
  upcomingCount = 0;
  cancelledCount = 0;

  private appointments = inject(AppointmentService);
  private lookup = inject(LookupCacheService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.errorMsg = '';

    forkJoin({
      appts:    this.appointments.getAllAppointments().pipe(catchError(() => of({ data: [] as any[] }))),
      docNames: this.lookup.doctorNameMap$().pipe(catchError(() => of(new Map<number, string>()))),
      patNames: this.lookup.patientNameMap$().pipe(catchError(() => of(new Map<number, string>()))),
    }).subscribe({
      next: ({ appts, docNames, patNames }) => {
        const list: any[] = appts?.data ?? [];
        this.allRows = list
          .map(a => this.toRow(a, docNames, patNames))
          .sort((a, b) => b.appointmentId - a.appointmentId);

        this.computeStats();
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

  private toRow(a: any, doctorNameById: Map<number, string>, patientNameById: Map<number, string>): AppointmentRow {
    const status = this.statusLabel(a.status);
    return {
      appointmentId: a.appointmentId,
      patientId: a.patientId,
      doctorId: a.doctorId,
      patientName: patientNameById.get(a.patientId) ?? `Patient #${a.patientId}`,
      doctorName: doctorNameById.get(a.doctorId) ?? `Doctor #${a.doctorId}`,
      date: new Date(a.date),
      timeLabel: this.formatTime(a.time),
      statusLabel: status,
      statusClass: this.statusClass(status),
      isCancelled: status === 'Cancelled',
    };
  }

  private computeStats(): void {
    const today = new Date(); today.setHours(0,0,0,0);
    const now = new Date();
    this.totalCount     = this.allRows.length;
    this.todayCount     = this.allRows.filter(r => this.sameDay(r.date, today)).length;
    this.upcomingCount  = this.allRows.filter(r =>
      r.date.getTime() >= now.getTime() &&
      (r.statusLabel === 'Scheduled' || r.statusLabel === 'Confirmed')
    ).length;
    this.cancelledCount = this.allRows.filter(r => r.statusLabel === 'Cancelled').length;
  }

  private sameDay(a: Date, b: Date): boolean {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }

  applyFilter(): void {
    const q = this.search.trim().toLowerCase();
    const s = this.status;
    const d = this.dateFilter ? new Date(this.dateFilter) : null;

    this.rows = this.allRows.filter(r => {
      if (s && r.statusLabel !== s) return false;
      if (d && !this.sameDay(r.date, d)) return false;
      if (!q) return true;
      return r.patientName.toLowerCase().includes(q) || r.doctorName.toLowerCase().includes(q);
    });
  }

  clearFilters(): void {
    this.search = '';
    this.status = '';
    this.dateFilter = '';
    this.applyFilter();
  }

  book(): void { this.router.navigateByUrl('/admin/book-appointment'); }

  cancel(r: AppointmentRow): void {
    if (r.isCancelled) return;
    const raw = prompt(`Cancel appointment for ${r.patientName}? (optional reason)`);
    if (raw === null) return;
    const reason = raw || undefined;
    this.successMsg = ''; this.errorMsg = '';
    this.appointments.cancelAppointment(r.appointmentId, reason).subscribe({
      next: () => {
        const status = 'Cancelled';
        r.statusLabel = status;
        r.statusClass = this.statusClass(status);
        r.isCancelled = true;
        this.cancelledCount = this.allRows.filter(x => x.statusLabel === 'Cancelled').length;
        this.upcomingCount = this.allRows.filter(x =>
          x.date.getTime() >= Date.now() && (x.statusLabel === 'Scheduled' || x.statusLabel === 'Confirmed')
        ).length;
        this.successMsg = 'Appointment cancelled.';
        this.cdr.detectChanges();
      },
      error: (e: any) => { this.errorMsg = e?.error?.message ?? 'Failed to cancel.'; },
    });
  }

  statusLabel(s: any): string {
    const m: Record<string, string> = {
      '0': 'Scheduled', '1': 'Confirmed', '2': 'Completed', '3': 'Cancelled', '4': 'NoShow',
    };
    return m[String(s)] ?? String(s);
  }

  statusClass(s: string): string {
    const m: Record<string, string> = {
      Scheduled: 'pill-a', Confirmed: 'pill-b', Completed: 'pill-d', Cancelled: 'pill-x', NoShow: 'pill-x',
    };
    return m[s] ?? 'pill-x';
  }

  private formatTime(t: string): string {
    if (!t) return '—';
    const [hStr, mStr] = t.split(':');
    let h = parseInt(hStr, 10);
    const m = mStr ?? '00';
    const suffix = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${String(h).padStart(2, '0')}:${m} ${suffix}`;
  }

  trackById(_i: number, r: { appointmentId: number }) { return r.appointmentId; }
}
