import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AppointmentService, DoctorProfileResponse } from '../../../core/services/appointment.service';
import { LookupCacheService } from '../../../core/services/lookup-cache.service';
import { SharedModule } from '../../../shared/shared-module';
import { ADMIN_NAV_ITEMS } from '../admin-nav';

interface SimplePatient { patientID: number; name: string; }

@Component({
  selector: 'app-book-appointment',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './book-appointment.component.html',
})
export class BookAppointmentComponent implements OnInit {
  navItems = ADMIN_NAV_ITEMS;

  loading = false;
  saving = false;
  successMsg = '';
  errorMsg = '';
  dateError = '';

  patients: SimplePatient[] = [];
  doctors: DoctorProfileResponse[] = [];

  patientId: number | null = null;
  doctorId: number | null = null;
  date = '';
  selectedSlot = '';
  notes = '';

  slots: string[] = [
    '09:00', '09:30', '10:00', '10:30', '11:00', '11:30', '12:00',
    '12:30', '14:00', '14:30', '15:00', '15:30', '16:00', '16:30', '17:00',
  ];

  private appointments = inject(AppointmentService);
  private lookup = inject(LookupCacheService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.date = this.todayIso();
    this.loadOptions();
  }

  loadOptions(): void {
    this.loading = true;
    forkJoin({
      patients: this.lookup.patientNames$().pipe(catchError(() => of([] as { patientID: number; name: string }[]))),
      doctors:  this.lookup.doctors$().pipe(catchError(() => of([] as DoctorProfileResponse[]))),
    }).subscribe({
      next: ({ patients, doctors }) => {
        this.patients = patients;
        this.doctors  = doctors;
        if (this.patients.length && this.patientId == null) this.patientId = this.patients[0].patientID;
        if (this.doctors.length  && this.doctorId  == null) this.doctorId  = this.doctors[0].doctorId;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load patients / doctors.';
        this.cdr.detectChanges();
      },
    });
  }

  selectSlot(s: string): void { this.selectedSlot = s; }

  formatSlot(s: string): string {
    const [hStr, m] = s.split(':');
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
    if (this.date < this.todayIso()) {
      this.errorMsg = 'Appointment date cannot be in the past.';
      return;
    }

    this.saving = true;
    this.appointments.createAppointment({
      patientId: this.patientId,
      doctorId:  this.doctorId,
      date:      this.date,
      time:      `${this.selectedSlot}:00`,
    }).subscribe({
      next: () => {
        this.saving = false;
        this.successMsg = 'Appointment booked successfully.';
        setTimeout(() => this.router.navigateByUrl('/admin/appointments'), 700);
      },
      error: (e: any) => {
        this.saving = false;
        this.errorMsg = e?.error?.message ?? 'Failed to book appointment.';
      },
    });
  }

  cancel(): void { this.router.navigateByUrl('/admin/appointments'); }

  todayIso(): string {
    const d = new Date();
    const yyyy = d.getFullYear();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${yyyy}-${mm}-${dd}`;
  }
}
