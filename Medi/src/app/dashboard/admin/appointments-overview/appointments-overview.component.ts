import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AppointmentService } from '../../../core/services/appointment.service';
import { LookupCacheService } from '../../../core/services/lookup-cache.service';
import { SharedModule } from '../../../shared/shared-module';
import { ADMIN_NAV_ITEMS } from '../admin-nav';

interface OverviewRow {
  appointmentId: number;
  patientName: string;
  doctorName: string;
  date: Date;
  timeLabel: string;
  statusLabel: string;
  statusClass: string;
  notes: string;
}

@Component({
  selector: 'app-appointments-overview',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './appointments-overview.component.html',
})
export class AppointmentsOverviewComponent implements OnInit {
  navItems = ADMIN_NAV_ITEMS;

  loading = false;
  errorMsg = '';

  allRows: OverviewRow[] = [];
  rows: OverviewRow[] = [];

  search = '';
  status = '';
  dateFilter = '';
  statuses = ['Scheduled', 'Confirmed', 'Completed', 'Cancelled', 'NoShow'];

  totalCount = 0;
  todayCount = 0;
  scheduledCount = 0;
  completedCount = 0;

  private appointments = inject(AppointmentService);
  private lookup = inject(LookupCacheService);
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.errorMsg = '';

    // Doctor + patient name lookups come from the 5-min cache (LookupCacheService),
    // so this page only really pays for the appointments + requests calls.
    forkJoin({
      appts:    this.appointments.getAllAppointments().pipe(catchError(() => of({ data: [] as any[] }))),
      docNames: this.lookup.doctorNameMap$().pipe(catchError(() => of(new Map<number, string>()))),
      patNames: this.lookup.patientNameMap$().pipe(catchError(() => of(new Map<number, string>()))),
      requests: this.http.get<any>('/api/patientrequests').pipe(catchError(() => of({ data: [] as any[] }))),
    }).subscribe({
      next: ({ appts, docNames, patNames, requests }) => {
        const doctorNameById = docNames;
        const patientNameById = patNames;

        const notesByAppointment = new Map<number, string>();
        for (const r of requests?.data ?? []) {
          if (r.appointmentId) {
            const first = ((r.problemDescription ?? '').split('\n')[0] ?? '').trim();
            if (first) notesByAppointment.set(r.appointmentId, first);
          }
        }

        const list: any[] = appts?.data ?? [];
        this.allRows = list
          .map(a => {
            const statusLabel = this.statusLabel(a.status);
            return {
              appointmentId: a.appointmentId,
              patientName: patientNameById.get(a.patientId) ?? `Patient #${a.patientId}`,
              doctorName: doctorNameById.get(a.doctorId) ?? `Doctor #${a.doctorId}`,
              date: new Date(a.date),
              timeLabel: this.formatTime(a.time),
              statusLabel,
              statusClass: this.statusClass(statusLabel),
              notes: notesByAppointment.get(a.appointmentId) ?? (a.cancellationReason ?? ''),
            } as OverviewRow;
          })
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

  private computeStats(): void {
    const today = new Date(); today.setHours(0,0,0,0);
    this.totalCount     = this.allRows.length;
    this.todayCount     = this.allRows.filter(r => this.sameDay(r.date, today)).length;
    this.scheduledCount = this.allRows.filter(r => r.statusLabel === 'Scheduled' || r.statusLabel === 'Confirmed').length;
    this.completedCount = this.allRows.filter(r => r.statusLabel === 'Completed').length;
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
