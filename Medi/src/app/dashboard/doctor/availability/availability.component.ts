import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { SharedModule } from '../../../shared/shared-module';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../../core/services/auth.service';
import {
  AppointmentService,
  CreateAvailabilityPayload,
  DoctorAvailability,
  DoctorProfileResponse,
} from '../../../core/services/appointment.service';
import { DOCTOR_NAV_ITEMS } from '../doctor-nav';

@Component({
  selector: 'app-doctor-availability',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './availability.component.html',
  styleUrls: ['./availability.component.css'],
})
export class DoctorAvailabilityComponent implements OnInit {
  navItems = DOCTOR_NAV_ITEMS;

  loading = false;
  saving = false;
  successMsg = '';
  errorMsg = '';

  doctorId: number | null = null;
  rows: DoctorAvailability[] = [];

  form = {
    availableDate: '',
    startTime: '09:00',
    endTime: '17:00',
    slotDurationMinutes: 30,
  };

  private auth = inject(AuthService);
  private appts = inject(AppointmentService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.form.availableDate = this.todayIso();
    this.load();
  }

  private load(): void {
    const user = this.auth.getUser();
    if (!user?.userId) {
      this.errorMsg = 'You must be logged in.';
      return;
    }
    this.loading = true;
    this.errorMsg = '';

    forkJoin({
      doctors: this.appts.getDoctorProfiles().pipe(catchError(() => of({ data: [] as DoctorProfileResponse[] } as any))),
    }).subscribe({
      next: ({ doctors }) => {
        const me = (doctors?.data ?? []).find((d: DoctorProfileResponse) => d.userId === user.userId);
        this.doctorId = me?.doctorId ?? null;

        if (this.doctorId == null) {
          this.loading = false;
          this.errorMsg = 'Doctor profile not found. Set up your profile first.';
          this.cdr.detectChanges();
          return;
        }

        this.appts.listAvailability({ doctorId: this.doctorId }).subscribe({
          next: r => {
            this.rows = (r?.data ?? []).slice().sort((a, b) => new Date(a.availableDate).getTime() - new Date(b.availableDate).getTime());
            this.loading = false;
            this.cdr.detectChanges();
          },
          error: () => {
            this.loading = false;
            this.errorMsg = 'Failed to load availability.';
            this.cdr.detectChanges();
          },
        });
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load doctor profile.';
        this.cdr.detectChanges();
      },
    });
  }

  save(): void {
    this.successMsg = '';
    this.errorMsg = '';

    if (!this.form.availableDate || !this.form.startTime || !this.form.endTime) {
      this.errorMsg = 'Date, start time, and end time are all required.';
      return;
    }
    if (this.form.availableDate < this.todayIso()) {
      this.errorMsg = 'Availability date cannot be in the past.';
      return;
    }
    if (this.form.startTime >= this.form.endTime) {
      this.errorMsg = 'End time must be after start time.';
      return;
    }

    const payload: CreateAvailabilityPayload = {
      availableDate: this.form.availableDate,
      startTime: `${this.form.startTime}:00`,
      endTime: `${this.form.endTime}:00`,
      slotDurationMinutes: Number(this.form.slotDurationMinutes) || 30,
    };

    this.saving = true;
    this.appts.createAvailability(payload).subscribe({
      next: () => {
        this.saving = false;
        this.successMsg = 'Availability published.';
        setTimeout(() => { this.successMsg = ''; this.cdr.detectChanges(); }, 3000);
        this.load();
      },
      error: e => {
        this.saving = false;
        this.errorMsg = e?.error?.message ?? 'Failed to publish availability.';
        this.cdr.detectChanges();
      },
    });
  }

  remove(row: DoctorAvailability): void {
    if (row.bookedSlots > 0) {
      this.errorMsg = `Cannot delete — ${row.bookedSlots} slot(s) already booked.`;
      return;
    }
    if (!confirm(`Delete availability for ${this.formatDate(row.availableDate)}?`)) return;
    this.errorMsg = '';

    this.appts.deleteAvailability(row.doctorAvailabilityId).subscribe({
      next: () => {
        this.successMsg = 'Availability removed.';
        setTimeout(() => { this.successMsg = ''; this.cdr.detectChanges(); }, 2500);
        this.load();
      },
      error: e => {
        this.errorMsg = e?.error?.message ?? 'Failed to delete.';
        this.cdr.detectChanges();
      },
    });
  }

  toggleActive(row: DoctorAvailability): void {
    this.errorMsg = '';
    this.appts.updateAvailability(row.doctorAvailabilityId, {
      availableDate: (row.availableDate || '').slice(0, 10),
      startTime: this.normalizeTime(row.startTime),
      endTime:   this.normalizeTime(row.endTime),
      slotDurationMinutes: row.slotDurationMinutes,
      isActive: !row.isActive,
    }).subscribe({
      next: () => this.load(),
      error: e => {
        this.errorMsg = e?.error?.message ?? 'Failed to update.';
        this.cdr.detectChanges();
      },
    });
  }

  formatDate(d: string): string {
    return new Date(d).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' });
  }
  formatTime(t: string): string { return (t || '').slice(0, 5); }
  utilisationPct(row: DoctorAvailability): number {
    return row.totalSlots > 0 ? Math.round((row.bookedSlots / row.totalSlots) * 100) : 0;
  }

  todayIso(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  private normalizeTime(t: string): string {
    if (!t) return '00:00:00';
    return t.length >= 8 ? t.slice(0, 8) : `${t}:00`;
  }
}
