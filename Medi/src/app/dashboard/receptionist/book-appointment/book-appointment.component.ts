import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { SharedModule } from '../../../shared/shared-module';
import { ActivatedRoute, Router } from '@angular/router';
import { HttpClient } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  AppointmentService,
  AvailableSlot,
  DoctorAvailability,
  DoctorProfileResponse,
} from '../../../core/services/appointment.service';
import { LookupCacheService } from '../../../core/services/lookup-cache.service';
import { RECEPTIONIST_NAV_ITEMS } from '../receptionist-nav';

interface SimplePatient { patientID: number; name: string; }

@Component({
  selector: 'app-receptionist-book-appointment',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './book-appointment.component.html',
})
export class ReceptionistBookAppointmentComponent implements OnInit {
  navItems = RECEPTIONIST_NAV_ITEMS;

  loading = false;
  slotsLoading = false;
  saving = false;
  successMsg = '';
  errorMsg = '';
  slotsHint = '';

  patients: SimplePatient[] = [];
  doctors: DoctorProfileResponse[] = [];

  readonly today = new Date().toISOString().substring(0, 10);
  dateError = '';

  patientId: number | null = null;
  doctorId: number | null = null;
  date = '';
  selectedSlot = '';
  selectedAvailabilityId: number | null = null;
  notes = '';

  slots: AvailableSlot[] = [];

  availableDates: string[] = [];
  datesLoading = false;
  private readonly availabilityWindowDays = 90;

  fromRequestId: number | null = null;
  fromRequestPatientName = '';

  private appointments = inject(AppointmentService);
  private lookup = inject(LookupCacheService);
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.date = this.todayIso();

    const id = this.route.snapshot.queryParamMap.get('requestId');
    this.fromRequestId = id ? Number(id) : null;

    this.loadOptions();
  }

  loadOptions(): void {
    this.loading = true;
    forkJoin({
      patients: this.lookup.patientNames$().pipe(catchError(() => of([] as SimplePatient[]))),
      doctors:  this.lookup.doctors$().pipe(catchError(() => of([] as DoctorProfileResponse[]))),
      request: this.fromRequestId
        ? this.appointments.getPatientRequestById(this.fromRequestId).pipe(catchError(() => of(null as any)))
        : of(null as any),
    }).subscribe({
      next: ({ patients, doctors, request }) => {
        this.patients = patients;
        this.doctors = doctors;

        const reqPatientId = request?.data?.patientId ?? null;
        if (reqPatientId != null && this.patients.some(p => p.patientID === reqPatientId)) {
          this.patientId = reqPatientId;
          this.fromRequestPatientName = this.patients.find(p => p.patientID === reqPatientId)?.name ?? '';
        } else if (this.patients.length && this.patientId == null) {
          this.patientId = this.patients[0].patientID;
        }

        if (this.doctors.length && this.doctorId == null) this.doctorId = this.doctors[0].doctorId;

        if (request?.data?.problemDescription && !this.notes) {
          this.notes = (request.data.problemDescription as string)
            .replace(/^\[APPT\]\s*/, '')
            .split('\n')[0];
        }

        this.loading = false;
        this.cdr.detectChanges();
        this.loadAvailableDatesForDoctor();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load patients / doctors.';
        this.cdr.detectChanges();
      },
    });
  }

  onDoctorChange(): void {
    this.selectedSlot = '';
    this.date = '';
    this.slots = [];
    this.dateError = '';
    this.slotsHint = '';
    this.availableDates = [];
    this.loadAvailableDatesForDoctor();
  }

  private loadAvailableDatesForDoctor(): void {
    if (!this.doctorId) { this.availableDates = []; return; }

    const start = new Date();
    const end = new Date();
    end.setDate(end.getDate() + this.availabilityWindowDays);
    const toIso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

    this.datesLoading = true;
    this.appointments.listAvailability({
      doctorId: this.doctorId,
      dateFrom: toIso(start),
      dateTo: toIso(end),
      activeOnly: true,
    }).pipe(catchError(() => of({ data: [] as DoctorAvailability[] } as any))).subscribe({
      next: res => {
        const today = this.today;
        const list = ((res?.data ?? []) as DoctorAvailability[])
          .filter(a => a.isActive && (a.availableSlots ?? 0) > 0)
          .map(a => (a.availableDate || '').slice(0, 10))
          .filter(d => d && d >= today);
        this.availableDates = Array.from(new Set(list)).sort();
        this.datesLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.availableDates = [];
        this.datesLoading = false;
        this.cdr.detectChanges();
      },
    });
  }

  pickDate(iso: string): void {
    this.date = iso;
    this.selectedSlot = '';
    this.dateError = '';
    this.reloadSlots();
  }

  formatDateChip(iso: string): string {
    const d = new Date(iso + 'T00:00:00');
    if (isNaN(d.getTime())) return iso;
    return d.toLocaleDateString(undefined, { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
  }

  onDateChange(): void {
    this.selectedSlot = '';
    this.dateError = '';
    if (this.date && this.date < this.today) {
      this.dateError = 'Appointment date cannot be in the past.';
      this.slots = [];
      return;
    }
    this.reloadSlots();
  }

  reloadSlots(): void {
    this.slots = [];
    this.slotsHint = '';
    this.selectedAvailabilityId = null;

    if (!this.doctorId || !this.date) return;

    this.slotsLoading = true;

    forkJoin({
      slots: this.appointments.getSlots(this.doctorId, this.date).pipe(catchError(() => of({ data: [] as AvailableSlot[] } as any))),
      schedule: this.appointments.listAvailability({
        doctorId: this.doctorId, dateFrom: this.date, dateTo: this.date, activeOnly: true,
      }).pipe(catchError(() => of({ data: [] as DoctorAvailability[] } as any))),
    }).subscribe({
      next: ({ slots, schedule }) => {
        this.slots = (slots?.data ?? []);
        const todays = (schedule?.data ?? []) as DoctorAvailability[];
        const active = todays.find(a => a.isActive);
        this.selectedAvailabilityId = active?.doctorAvailabilityId ?? null;

        if (!active || this.slots.length === 0) {
          this.dateError = 'Doctor is not available on this date. Please pick another date.';
          this.slotsHint = '';
          this.slots = [];
        } else if (this.slots.every(s => s.isBooked || this.isPastSlot(s))) {
          this.slotsHint = this.date === this.today
            ? 'All remaining slots for today have already passed or are booked.'
            : 'All slots for this date are already booked.';
        }

        this.slotsLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.slotsLoading = false;
        this.slotsHint = 'Could not load slots.';
        this.cdr.detectChanges();
      },
    });
  }

  selectSlot(slot: AvailableSlot): void {
    if (slot.isBooked || this.isPastSlot(slot)) return;
    this.selectedSlot = (slot.time || '').slice(0, 5);
  }

  isPastSlot(slot: AvailableSlot): boolean {
    if (!this.date || this.date !== this.today) return false;
    const t = (slot.time || '').slice(0, 5);
    const [hStr, mStr] = t.split(':');
    const h = parseInt(hStr, 10);
    const m = parseInt(mStr ?? '0', 10);
    if (isNaN(h) || isNaN(m)) return false;
    const now = new Date();
    const slotMinutes = h * 60 + m;
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    return slotMinutes <= nowMinutes;
  }

  formatSlot(time: string): string {
    const t = (time || '').slice(0, 5);
    if (!t) return '—';
    const [hStr, m] = t.split(':');
    let h = parseInt(hStr, 10);
    const suffix = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${String(h).padStart(2, '0')}:${m} ${suffix}`;
  }

  book(): void {
    this.successMsg = ''; this.errorMsg = '';
    if (!this.patientId || !this.doctorId || !this.date || !this.selectedSlot) {
      this.errorMsg = 'Please select patient, doctor, date and a time slot.';
      return;
    }
    if (this.date < this.today) {
      this.errorMsg = 'Appointment date cannot be in the past.';
      return;
    }
    const chosen = this.slots.find(s => (s.time || '').slice(0, 5) === this.selectedSlot);
    if (chosen && this.isPastSlot(chosen)) {
      this.errorMsg = 'That time slot has already passed. Please pick a later slot.';
      return;
    }
    if (this.dateError) {
      this.errorMsg = this.dateError;
      return;
    }
    this.saving = true;
    this.appointments.createAppointment({
      patientId: this.patientId,
      doctorId: this.doctorId,
      date: this.date,
      time: `${this.selectedSlot}:00`,
      doctorAvailabilityId: this.selectedAvailabilityId,
    }).subscribe({
      next: (res: any) => {
        const newApptId = res?.data?.appointmentId ?? null;

        if (this.fromRequestId && newApptId) {
          this.http.put(`/api/patientrequests/${this.fromRequestId}/assign`, {
            assignedDoctorId: this.doctorId,
            appointmentId: newApptId,
            receptionistNotes: this.notes || null,
          }).pipe(catchError(() => of(null))).subscribe(() => {
            this.finishBooking();
          });
        } else {
          this.finishBooking();
        }
      },
      error: (e: any) => {
        this.saving = false;
        this.errorMsg = e?.error?.message ?? 'Failed to book appointment.';
      },
    });
  }

  private finishBooking(): void {
    this.saving = false;
    this.successMsg = 'Appointment booked successfully. Redirecting...';
    setTimeout(() => this.router.navigateByUrl('/receptionist/appointments'), 700);
  }

  cancel(): void { this.router.navigateByUrl('/receptionist/appointments'); }

  private todayIso(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}
