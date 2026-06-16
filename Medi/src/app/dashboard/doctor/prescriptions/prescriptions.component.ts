import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { NgForm } from '@angular/forms';
import { SharedModule } from '../../../shared/shared-module';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../../core/services/auth.service';
import { PatientProfile, PatientService, Prescription } from '../../../core/services/patient.service';
import {
  AppointmentResponse,
  AppointmentService,
  DoctorProfileResponse,
  PatientRequestResponse,
} from '../../../core/services/appointment.service';
import { LookupCacheService } from '../../../core/services/lookup-cache.service';
import { DOCTOR_NAV_ITEMS } from '../doctor-nav';

type RxFilter = 'all' | 'active' | 'completed' | 'cancelled' | 'renewed';
type RxStatus = 'Active' | 'Completed' | 'Cancelled' | 'Renewed';

interface RxRow extends Prescription {
  patientName: string;
  statusLabel: RxStatus;
  statusTone: 'active' | 'completed' | 'cancelled' | 'renewed';
  renewing: boolean;
  renewDate: string;
  renewMedication: string;
  renewDosage: string;
  saving: boolean;
}

interface PatientChoice {
  patientID: number;
  name: string;
  bloodGroup: string;
}

@Component({
  selector: 'app-doctor-prescriptions',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './prescriptions.component.html',
  styleUrls: ['./prescriptions.component.css'],
})
export class DoctorPrescriptionsComponent implements OnInit {
  navItems = DOCTOR_NAV_ITEMS;

  loading = false;
  errorMsg = '';
  successMsg = '';
  isFatalError = false;

  doctorId: number | null = null;

  allRows: RxRow[] = [];
  rows: RxRow[] = [];

  patientChoices: PatientChoice[] = [];

  search = '';
  activeFilter: RxFilter = 'all';
  filters: { key: RxFilter; label: string }[] = [
    { key: 'all',       label: 'All' },
    { key: 'active',    label: 'Active' },
    { key: 'renewed',   label: 'Renewed' },
    { key: 'cancelled', label: 'Cancelled' },
  ];

  showCreate = false;
  newPatientId: number | null = null;
  newMedications: { medication: string; dosage: string }[] = [{ medication: '', dosage: '' }];
  newDate = this.todayIso();
  creating = false;

  private complaintsByPatientId = new Map<number, PatientRequestResponse[]>();
  patientComplaints: PatientRequestResponse[] = [];
  selectedComplaintId: number | null = null;
  get selectedComplaint(): PatientRequestResponse | null {
    return this.patientComplaints.find(c => c.patientRequestId === this.selectedComplaintId) ?? null;
  }

  private auth = inject(AuthService);
  private appts = inject(AppointmentService);
  private patients = inject(PatientService);
  private lookup = inject(LookupCacheService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  get summary() {
    const total = this.allRows.length;
    const active = this.allRows.filter(r => r.statusLabel === 'Active').length;
    const completed = this.allRows.filter(r => r.statusLabel === 'Completed').length;
    const patients = new Set(this.allRows.map(r => r.patientId)).size;
    return { total, active, completed, patients };
  }

  load(): void {
    const user = this.auth.getUser();
    if (!user?.userId) {
      this.errorMsg = 'You must be logged in.';
      return;
    }

    this.loading = true;
    this.errorMsg = '';
    this.isFatalError = false;

    forkJoin({
      doctors:    this.lookup.doctors$().pipe(catchError(() => of([] as DoctorProfileResponse[]))),
      patients:   this.lookup.patientsFull$().pipe(catchError(() => of([] as PatientProfile[]))),
      appts:      this.appts.getAllAppointments().pipe(catchError(() => of({ data: [] as AppointmentResponse[] } as any))),
      complaints: this.appts.getAssignedComplaints().pipe(catchError(() => of({ data: [] as PatientRequestResponse[] } as any))),
    }).subscribe({
      next: ({ doctors, patients, appts, complaints }) => {
        const profiles = doctors;
        const me = profiles.find((d: DoctorProfileResponse) => d.userId === user.userId);
        this.doctorId = me?.doctorId ?? null;

        if (this.doctorId == null) {
          this.loading = false;
          this.errorMsg = 'Doctor profile not found. Set up your profile first.';
          this.cdr.detectChanges();
          return;
        }

        const patientList: PatientProfile[] = patients;
        const nameById      = new Map<number, string>();
        const patientByUser = new Map<number, PatientProfile>();
        for (const p of patientList) {
          nameById.set(p.patientID, p.name);
          if (p.userId != null) patientByUser.set(p.userId, p);
        }

        const complaintList: PatientRequestResponse[] = (complaints as any)?.data ?? [];
        this.complaintsByPatientId.clear();
        for (const c of complaintList) {
          const pt = patientByUser.get(c.patientId);
          if (!pt) continue;
          const arr = this.complaintsByPatientId.get(pt.patientID) ?? [];
          arr.push(c);
          this.complaintsByPatientId.set(pt.patientID, arr);
        }

        const apptList: AppointmentResponse[] = (appts as any)?.data ?? [];
        const myAppts = apptList.filter(a => a.doctorId === this.doctorId);
        const myPatientIds = new Set<number>(myAppts.map(a => a.patientId));

        this.patientChoices = Array.from(myPatientIds)
          .map(id => {
            const p = patientList.find(x => x.patientID === id);
            return {
              patientID: id,
              name: p?.name ?? `Patient #${id}`,
              bloodGroup: p?.bloodGroup ?? '—',
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name));

        this.patients.listPrescriptions({ doctorId: this.doctorId }).subscribe({
          next: res => {
            const list = (res as any)?.data ?? [];
            this.allRows = (list as Prescription[])
              .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
              .map(p => this.toRow(p, nameById));
            this.applyFilter();
            this.loading = false;
            this.cdr.detectChanges();
          },
          error: err => {
            this.loading = false;
            this.errorMsg = this.extractError(
              err,
              'Could not load prescriptions. The backend may not have prescription tables yet — see the readme.'
            );
            this.isFatalError = (err?.status ?? 0) >= 500;
            this.cdr.detectChanges();
          },
        });
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load doctor context.';
        this.cdr.detectChanges();
      },
    });
  }

  setFilter(f: RxFilter): void {
    this.activeFilter = f;
    this.applyFilter();
  }

  applyFilter(): void {
    const q = this.search.trim().toLowerCase();
    this.rows = this.allRows.filter(r => {
      switch (this.activeFilter) {
        case 'active':    if (r.statusLabel !== 'Active') return false; break;
        case 'completed': if (r.statusLabel !== 'Completed') return false; break;
        case 'cancelled': if (r.statusLabel !== 'Cancelled') return false; break;
        case 'renewed':   if (r.statusLabel !== 'Renewed') return false; break;
        case 'all':       break;
      }
      if (!q) return true;
      return (
        (r.patientName || '').toLowerCase().includes(q) ||
        (r.medication  || '').toLowerCase().includes(q) ||
        (r.dosage      || '').toLowerCase().includes(q)
      );
    });
  }

  toggleCreate(): void {
    this.showCreate = !this.showCreate;
    if (!this.showCreate) this.resetCreateForm();
  }

  resetCreateForm(): void {
    this.newPatientId = null;
    this.newMedications = [{ medication: '', dosage: '' }];
    this.newDate = this.todayIso();
    this.patientComplaints = [];
    this.selectedComplaintId = null;
  }

  addMedicationRow(): void {
    this.newMedications.push({ medication: '', dosage: '' });
  }

  removeMedicationRow(i: number): void {
    if (this.newMedications.length <= 1) return;
    this.newMedications.splice(i, 1);
  }

  trackByIndex(i: number): number { return i; }

  onPatientChange(): void {
    this.selectedComplaintId = null;
    this.patientComplaints = this.newPatientId
      ? (this.complaintsByPatientId.get(this.newPatientId) ?? [])
      : [];
  }

  getProblemLabel(c: PatientRequestResponse): string {
    const desc  = (c.problemDescription ?? '').replace(/\r/g, '').trim();
    const firstLine = desc.split('\n')[0]?.trim();
    return firstLine || '—';
  }

  createRx(form: NgForm): void {
    this.errorMsg = '';
    this.successMsg = '';
    if (!this.doctorId) { this.errorMsg = 'Doctor profile missing.'; return; }
    if (form.invalid || !this.newPatientId) {
      Object.values(form.controls).forEach(c => c.markAsTouched());
      if (!this.newPatientId) this.errorMsg = 'Please choose a patient.';
      return;
    }
    if (this.patientComplaints.length > 0 && !this.selectedComplaintId) {
      this.errorMsg = 'Please select which problem this prescription is for.';
      return;
    }

    const items = this.newMedications
      .map(m => ({ medication: m.medication.trim(), dosage: m.dosage.trim() }))
      .filter(m => m.medication && m.dosage);
    if (items.length === 0) {
      this.errorMsg = 'Please enter at least one medication with dosage.';
      return;
    }

    this.creating = true;
    const calls = items.map(m =>
      this.patients.createPrescription({
        patientId: this.newPatientId!,
        doctorId: this.doctorId!,
        medication: m.medication,
        dosage: m.dosage,
        date: this.newDate,
      }).pipe(
        catchError(err => of({ __failed: true, err } as any)),
      ),
    );

    forkJoin(calls).subscribe({
      next: results => {
        this.creating = false;
        const failed = (results as any[]).filter(r => r && r.__failed);
        const ok = results.length - failed.length;
        if (failed.length === 0) {
          this.successMsg = ok === 1
            ? 'New prescription created.'
            : `${ok} prescriptions created.`;
          this.showCreate = false;
          this.resetCreateForm();
        } else {
          this.errorMsg = failed.length === results.length
            ? this.extractError(failed[0].err, 'Could not create the prescriptions.')
            : `${ok} saved, ${failed.length} failed — ${this.extractError(failed[0].err, 'see logs.')}`;
        }
        this.load();
        setTimeout(() => { this.successMsg = ''; this.cdr.detectChanges(); }, 2500);
      },
    });
  }

  cancelRx(row: RxRow): void {
    if (row.saving) return;
    row.saving = true;
    this.patients.cancelPrescription(row.prescriptionId).subscribe({
      next: res => {
        row.saving = false;
        const updated = (res as any)?.data as Prescription | undefined;
        if (updated) {
          row.status = updated.status;
          row.statusLabel = this.statusLabel(updated.status);
          row.statusTone = this.toneFor(row.statusLabel);
        } else {
          row.statusLabel = 'Cancelled';
          row.statusTone = 'cancelled';
        }
        this.successMsg = 'Prescription cancelled.';
        setTimeout(() => { this.successMsg = ''; this.cdr.detectChanges(); }, 2000);
        this.cdr.detectChanges();
      },
      error: err => {
        row.saving = false;
        this.errorMsg = this.extractError(err, 'Could not cancel.');
        this.cdr.detectChanges();
      },
    });
  }

  startRenew(row: RxRow): void {
    for (const r of this.rows) if (r !== row) r.renewing = false;
    row.renewing = true;
    row.renewDate = this.todayIso();
    row.renewMedication = row.medication;
    row.renewDosage = row.dosage;
  }

  cancelRenew(row: RxRow): void {
    row.renewing = false;
  }

  confirmRenew(row: RxRow): void {
    if (row.saving || !row.renewDate) return;
    const med = (row.renewMedication ?? '').trim();
    const dos = (row.renewDosage ?? '').trim();
    if (!med || !dos) {
      this.errorMsg = 'Medication and dosage are required to renew.';
      this.cdr.detectChanges();
      return;
    }
    row.saving = true;
    this.errorMsg = '';
    this.patients.renewPrescription(row.prescriptionId, row.renewDate, med, dos).subscribe({
      next: () => {
        row.saving = false;
        row.renewing = false;
        this.successMsg = 'Prescription renewed.';
        this.load();
        setTimeout(() => { this.successMsg = ''; this.cdr.detectChanges(); }, 2200);
      },
      error: err => {
        row.saving = false;
        this.errorMsg = this.extractError(err, 'Could not renew.');
        this.cdr.detectChanges();
      },
    });
  }

  initials(name: string | null | undefined): string {
    return (name ?? '').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase() || '?';
  }

  private toRow(p: Prescription, nameById: Map<number, string>): RxRow {
    const label = this.statusLabel(p.status);
    return {
      ...p,
      patientName: nameById.get(p.patientId) ?? `Patient #${p.patientId}`,
      statusLabel: label,
      statusTone: this.toneFor(label),
      renewing: false,
      renewDate: this.todayIso(),
      renewMedication: p.medication,
      renewDosage: p.dosage,
      saving: false,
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

  todayIso(): string {
    return new Date().toISOString().slice(0, 10);
  }

  private extractError(err: any, fallback: string): string {
    const e = err?.error;
    if (!e) return fallback;
    if (Array.isArray(e.errors) && e.errors.length) {
      return e.errors.map((x: any) => x.message ?? x).join(' ');
    }
    if (e.errors && typeof e.errors === 'object') {
      const msgs = ([] as string[]).concat(...(Object.values(e.errors) as string[][]));
      if (msgs.length) return msgs.join(' ');
    }
    return e.message ?? e.title ?? fallback;
  }
}
