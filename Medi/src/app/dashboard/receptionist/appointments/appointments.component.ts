import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AppointmentService } from '../../../core/services/appointment.service';
import { LookupCacheService } from '../../../core/services/lookup-cache.service';
import { SharedModule } from '../../../shared/shared-module';
import { RECEPTIONIST_NAV_ITEMS } from '../receptionist-nav';

interface AppointmentRow {
  appointmentId: number;
  patientName: string;
  doctorName: string;
  doctorId: number;
  date: Date;
  timeLabel: string;
  status: string;
  statusClass: string;
  canCancel: boolean;
  canReschedule: boolean;
  isMissed: boolean;
}

@Component({
  selector: 'app-receptionist-appointments',
  standalone: true,
  imports: [SharedModule],
  templateUrl: './appointments.component.html',
  styleUrls: ['./appointments.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReceptionistAppointmentsComponent implements OnInit {
  navItems = RECEPTIONIST_NAV_ITEMS;

  loading = false;
  successMsg = '';
  errorMsg = '';

  allRows: AppointmentRow[] = [];
  rows: AppointmentRow[] = [];

  search = '';
  status = '';
  dateFilter = '';
  statuses = ['Scheduled', 'Rescheduled', 'Completed', 'Cancelled'];

  totalCount = 0;
  todayCount = 0;
  scheduledCount = 0;
  missedCount = 0;
  completedCount = 0;

  readonly today = new Date().toISOString().substring(0, 10);

  reschedulingId: number | null = null;
  rescheduleDate = '';
  rescheduleTime = '';
  rescheduleSlots: { time: string; isBooked: boolean }[] = [];
  rescheduleLoading = false;
  rescheduleError = '';

  private appointments = inject(AppointmentService);
  private lookup = inject(LookupCacheService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.errorMsg = '';
    forkJoin({
      appts:       this.appointments.getAllAppointments().pipe(catchError(() => of({ data: [] as any[] }))),
      docNames:    this.lookup.doctorNameMap$().pipe(catchError(() => of(new Map<number, string>()))),
      patNames:    this.lookup.patientNameMap$().pipe(catchError(() => of(new Map<number, string>()))),
    }).subscribe({
      next: ({ appts, docNames, patNames }) => {
        const docNameById = docNames;
        const patNameById = patNames;

        const todayStart = new Date(); todayStart.setHours(0,0,0,0);

        const list: any[] = appts?.data ?? [];
        this.allRows = list.map(a => {
          const status = this.statusLabel(a.status);
          const active  = status === 'Scheduled' || status === 'Confirmed' || status === 'Rescheduled';
          const apptDate = new Date(a.date); apptDate.setHours(0,0,0,0);
          const isMissed = active && apptDate < todayStart;
          return {
            appointmentId: a.appointmentId,
            patientName: patNameById.get(a.patientId) ?? `Patient #${a.patientId}`,
            doctorName: docNameById.get(a.doctorId) ?? `Doctor #${a.doctorId}`,
            doctorId: a.doctorId,
            date: new Date(a.date),
            timeLabel: this.formatTime(a.time),
            status,
            statusClass: this.statusClass(status),
            canCancel: active,
            canReschedule: active,
            isMissed,
          };
        }).sort((a, b) => b.appointmentId - a.appointmentId);

        const today = new Date();
        this.totalCount     = this.allRows.length;
        this.todayCount     = this.allRows.filter(r => this.sameDay(r.date, today)).length;
        this.scheduledCount = this.allRows.filter(r => r.status === 'Scheduled').length;
        this.completedCount = this.allRows.filter(r => r.status === 'Completed').length;
        this.missedCount    = this.allRows.filter(r => r.isMissed).length;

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

  applyFilter(): void {
    const q = this.search.trim().toLowerCase();
    const s = this.status;
    const d = this.dateFilter ? new Date(this.dateFilter) : null;
    this.rows = this.allRows.filter(r => {
      if (s && r.status !== s) return false;
      if (d && !this.sameDay(r.date, d)) return false;
      if (!q) return true;
      return r.patientName.toLowerCase().includes(q) || r.doctorName.toLowerCase().includes(q);
    });
  }

  clearFilters(): void {
    this.search = ''; this.status = ''; this.dateFilter = '';
    this.applyFilter();
  }

  book(): void { this.router.navigateByUrl('/receptionist/book-appointment'); }

  cancel(r: AppointmentRow): void {
    if (!r.canCancel) return;
    const reason = prompt(`Cancel appointment for ${r.patientName}? (optional reason)`);
    if (reason === null) return;
    this.appointments.cancelAppointment(r.appointmentId, reason || undefined).subscribe({
      next: () => {
        r.status = 'Cancelled';
        r.statusClass = this.statusClass(r.status);
        r.canCancel = false;
        r.canReschedule = false;
        this.scheduledCount = this.allRows.filter(x => x.status === 'Scheduled').length;
        this.successMsg = 'Appointment cancelled.';
        this.cdr.detectChanges();
      },
      error: (e: any) => { this.errorMsg = e?.error?.message ?? 'Failed to cancel.'; },
    });
  }

  startReschedule(r: AppointmentRow): void {
    this.reschedulingId   = r.appointmentId;
    this.rescheduleDate   = '';
    this.rescheduleTime   = '';
    this.rescheduleSlots  = [];
    this.rescheduleError  = '';
  }

  cancelReschedule(): void {
    this.reschedulingId = null;
    this.rescheduleSlots = [];
    this.rescheduleError = '';
  }

  loadRescheduleSlots(r: AppointmentRow): void {
    if (!this.rescheduleDate) return;
    this.rescheduleLoading = true;
    this.rescheduleTime = '';
    this.appointments.getSlots(r.doctorId, this.rescheduleDate).subscribe({
      next: res => {
        this.rescheduleLoading = false;
        this.rescheduleSlots = ((res as any)?.data ?? []) as { time: string; isBooked: boolean }[];
      },
      error: () => {
        this.rescheduleLoading = false;
        this.rescheduleSlots = [];
      },
    });
  }

  confirmReschedule(r: AppointmentRow): void {
    if (!this.rescheduleDate || !this.rescheduleTime) {
      this.rescheduleError = 'Please select a date and time slot.'; return;
    }
    const time = this.rescheduleTime.length === 5 ? this.rescheduleTime + ':00' : this.rescheduleTime;
    const newDate = this.rescheduleDate;
    const newTimeLabel = this.formatTime(time);
    this.appointments.rescheduleAppointment(r.appointmentId, newDate, time).subscribe({
      next: () => {
        r.date = new Date(newDate);
        r.timeLabel = newTimeLabel;
        r.status = 'Rescheduled';
        r.statusClass = this.statusClass('Rescheduled');
        this.scheduledCount = this.allRows.filter(x => x.status === 'Scheduled').length;
        this.successMsg = `Appointment #${r.appointmentId} rescheduled to ${newDate} at ${this.rescheduleTime}.`;
        this.cancelReschedule();
        this.todayCount = this.allRows.filter(x => this.sameDay(x.date, new Date())).length;
        this.cdr.detectChanges();
      },
      error: (e: any) => {
        this.rescheduleError = e?.error?.message ?? 'Failed to reschedule. Please try again.';
      },
    });
  }

  private sameDay(a: Date, b: Date): boolean {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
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

  statusLabel(s: any): string {
    const m: Record<string, string> = {
      '0': 'Scheduled', '1': 'Confirmed', '2': 'Completed', '3': 'Cancelled', '4': 'NoShow', '5': 'Rescheduled',
    };
    return m[String(s)] ?? String(s);
  }

  statusClass(label: string): string {
    const m: Record<string, string> = {
      Scheduled: 'pill-a', Confirmed: 'pill-b', Completed: 'pill-d',
      Cancelled: 'pill-x', NoShow: 'pill-x', Rescheduled: 'pill-p',
    };
    return m[label] ?? 'pill-x';
  }

  trackById(_i: number, r: { appointmentId: number }) { return r.appointmentId; }
}
