import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { MedicalRecord, PatientProfile, PatientService, Prescription } from '../../../core/services/patient.service';
import { NURSE_NAV_ITEMS } from '../nurse-nav';
import { SharedModule } from '../../../shared/shared-module';

@Component({
  selector: 'app-nurse-patients',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './patients.component.html',
  styleUrls: ['./patients.component.css'],
})
export class NursePatientsComponent implements OnInit {
  navItems = NURSE_NAV_ITEMS;

  loading = false;
  errorMsg = '';
  search = '';

  rows: PatientProfile[] = [];
  filtered: PatientProfile[] = [];

  selected: PatientProfile | null = null;
  records: MedicalRecord[] = [];
  prescriptions: Prescription[] = [];
  clinicalLoading = false;
  clinicalError = '';

  private patients = inject(PatientService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.errorMsg = '';
    this.patients.searchPatients(1, 500).subscribe({
      next: res => {
        this.rows = res?.data?.items ?? [];
        this.applyFilter();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load patients.';
        this.cdr.detectChanges();
      },
    });
  }

  applyFilter(): void {
    const q = this.search.trim().toLowerCase();
    if (!q) { this.filtered = this.rows; return; }
    this.filtered = this.rows.filter(p =>
      (p.name || '').toLowerCase().includes(q) ||
      (p.contactInfo || '').toLowerCase().includes(q) ||
      (p.phone || '').toLowerCase().includes(q) ||
      (p.bloodGroup || '').toLowerCase().includes(q)
    );
  }

  open(patient: PatientProfile): void {
    this.selected = patient;
    this.records = [];
    this.prescriptions = [];
    this.clinicalError = '';
    this.clinicalLoading = true;

    forkJoin({
      records: this.patients.getRecordsByPatient(patient.patientID).pipe(catchError(() => of({ data: [] as MedicalRecord[] } as any))),
      rx:      this.patients.getPrescriptionsByPatient(patient.patientID).pipe(catchError(() => of({ data: [] as Prescription[] } as any))),
    }).subscribe({
      next: ({ records, rx }) => {
        this.records = records?.data ?? [];
        const rxList: Prescription[] = rx?.data ?? [];
        this.prescriptions = [...rxList].sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        this.clinicalLoading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.clinicalLoading = false;
        this.clinicalError = 'Failed to load clinical data for this patient.';
        this.cdr.detectChanges();
      },
    });
  }

  close(): void {
    this.selected = null;
    this.records = [];
    this.prescriptions = [];
  }

  initials(name: string | null | undefined): string {
    return (name ?? '').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase() || '?';
  }

  age(dob: string | null | undefined): number | null {
    if (!dob) return null;
    const d = new Date(dob);
    if (isNaN(d.getTime())) return null;
    const now = new Date();
    let age = now.getFullYear() - d.getFullYear();
    const m = now.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
    return age >= 0 ? age : null;
  }

  activePlansCount(): number {
    return this.records.filter(r => (r.status || '').toLowerCase() === 'active').length;
  }

  activeRxCount(): number {
    return this.prescriptions.filter(r => this.rxStatusLabel(r.status) === 'Active').length;
  }

  recordPill(status: string): string {
    const m: Record<string, string> = { Active: 'pill-d', Inactive: 'pill-x', Archived: 'pill-a' };
    return m[status] ?? 'pill-b';
  }

  rxStatusLabel(s: any): string {
    const m: Record<string, string> = {
      '0': 'Active', '1': 'Completed', '2': 'Cancelled', '3': 'Renewed',
      Active: 'Active', Completed: 'Completed', Cancelled: 'Cancelled', Renewed: 'Renewed',
    };
    return m[String(s)] ?? String(s);
  }

  rxPill(s: any): string {
    const m: Record<string, string> = { Active: 'pill-d', Completed: 'pill-b', Cancelled: 'pill-x', Renewed: 'pill-p' };
    return m[this.rxStatusLabel(s)] ?? 'pill-x';
  }
}
