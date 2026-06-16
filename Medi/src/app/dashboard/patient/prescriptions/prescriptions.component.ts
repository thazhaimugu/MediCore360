import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { SharedModule } from '../../../shared/shared-module';
import { AuthService } from '../../../core/services/auth.service';
import { PatientService, Prescription } from '../../../core/services/patient.service';
import { AppointmentService, DoctorProfileResponse } from '../../../core/services/appointment.service';
import { PATIENT_NAV_ITEMS } from '../patient-nav';

type RxFilter = 'all' | 'active' | 'completed' | 'cancelled' | 'renewed';
type RxStatus = 'Active' | 'Completed' | 'Cancelled' | 'Renewed';

interface RxRow extends Prescription {
  doctorName: string;
  statusLabel: RxStatus;
  statusTone: 'active' | 'completed' | 'cancelled' | 'renewed';
}

@Component({
  selector: 'app-patient-prescriptions',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './prescriptions.component.html',
  styleUrls: ['./prescriptions.component.css'],
})
export class PatientPrescriptionsComponent implements OnInit {
  navItems = PATIENT_NAV_ITEMS;

  loading = false;
  errorMessage = '';

  allRows: RxRow[] = [];
  rows: RxRow[] = [];

  activeFilter: RxFilter = 'all';
  filters: { key: RxFilter; label: string }[] = [
    { key: 'all',       label: 'All' },
    { key: 'active',    label: 'Active' },
    { key: 'completed', label: 'Completed' },
    { key: 'renewed',   label: 'Renewed' },
    { key: 'cancelled', label: 'Cancelled' },
  ];

  private auth = inject(AuthService);
  private patientService = inject(PatientService);
  private appointments = inject(AppointmentService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  get summary() {
    const total = this.allRows.length;
    const active = this.allRows.filter(r => r.statusLabel === 'Active').length;
    return { total, active };
  }

  load(): void {
    if (!this.auth.getUser()?.userId) {
      this.errorMessage = 'Could not identify the current user.';
      return;
    }

    this.loading = true;
    this.errorMessage = '';

    this.patientService.getMyProfile().subscribe({
      next: profileRes => {
        const patientId = profileRes?.data?.patientID;
        if (!patientId) {
          this.loading = false;
          this.allRows = [];
          this.rows = [];
          this.cdr.detectChanges();
          return;
        }
        this.loadForPatientId(patientId);
      },
      error: () => {
        this.loading = false;
        this.errorMessage = 'Could not load your prescriptions. Please try again.';
        this.cdr.detectChanges();
      },
    });
  }

  private loadForPatientId(patientId: number): void {
    forkJoin({
      rx:      this.patientService.getPrescriptionsByPatient(patientId).pipe(catchError(() => of({ data: [] as Prescription[] } as any))),
      doctors: this.appointments.getDoctorProfiles().pipe(catchError(() => of({ data: [] as DoctorProfileResponse[] } as any))),
    }).subscribe({
      next: ({ rx, doctors }) => {
        const doctorNameById = new Map<number, string>();
        for (const d of (doctors as any)?.data ?? []) {
          doctorNameById.set(d.doctorId, d.name);
        }

        const list: Prescription[] = (rx as any)?.data ?? [];
        this.allRows = list
          .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
          .map(p => this.toRow(p, doctorNameById));
        this.applyFilter();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMessage = 'Could not load your prescriptions. Please try again.';
        this.cdr.detectChanges();
      },
    });
  }

  setFilter(f: RxFilter): void {
    this.activeFilter = f;
    this.applyFilter();
  }

  applyFilter(): void {
    this.rows = this.allRows.filter(r => {
      switch (this.activeFilter) {
        case 'active':    return r.statusLabel === 'Active';
        case 'completed': return r.statusLabel === 'Completed';
        case 'cancelled': return r.statusLabel === 'Cancelled';
        case 'renewed':   return r.statusLabel === 'Renewed';
        case 'all':       return true;
      }
    });
  }

  private toRow(p: Prescription, doctorNameById: Map<number, string>): RxRow {
    const label = this.statusLabel(p.status);
    return {
      ...p,
      doctorName: doctorNameById.get(p.doctorId) ?? `Doctor #${p.doctorId}`,
      statusLabel: label,
      statusTone: this.toneFor(label),
    };
  }

  private statusLabel(s: any): RxStatus {
    const m: Record<string, RxStatus> = {
      '0': 'Active', '1': 'Completed', '2': 'Cancelled', '3': 'Renewed',
      Active: 'Active', Completed: 'Completed', Cancelled: 'Cancelled', Renewed: 'Renewed',
    };
    return m[String(s)] ?? 'Active';
  }

  private toneFor(label: RxStatus): RxRow['statusTone'] {
    switch (label) {
      case 'Active':    return 'active';
      case 'Completed': return 'completed';
      case 'Cancelled': return 'cancelled';
      case 'Renewed':   return 'renewed';
    }
  }
}
