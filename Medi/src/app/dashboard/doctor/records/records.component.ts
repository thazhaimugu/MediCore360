import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { NgForm } from '@angular/forms';
import { SharedModule } from '../../../shared/shared-module';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../../core/services/auth.service';
import { MedicalRecord, PatientProfile, PatientService } from '../../../core/services/patient.service';
import {
  AppointmentResponse,
  AppointmentService,
  DoctorProfileResponse,
} from '../../../core/services/appointment.service';
import { LookupCacheService } from '../../../core/services/lookup-cache.service';
import { DOCTOR_NAV_ITEMS } from '../doctor-nav';

type RecordFilter = 'all' | 'active' | 'closed';

interface RecordRow extends MedicalRecord {
  statusTone: 'active' | 'closed' | 'other';
  editing: boolean;
  editStatus: string;
  editTreatment: string;
  saving: boolean;
}

interface PatientChoice {
  patientID: number;
  name: string;
  bloodGroup: string;
  lastVisit: string | null;
}

@Component({
  selector: 'app-doctor-records',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './records.component.html',
  styleUrls: ['./records.component.css'],
})
export class DoctorRecordsComponent implements OnInit {
  navItems = DOCTOR_NAV_ITEMS;

  loading = false;
  errorMsg = '';
  successMsg = '';

  doctorId: number | null = null;

  allRows: RecordRow[] = [];
  rows: RecordRow[] = [];

  patientChoices: PatientChoice[] = [];
  private patientNameById = new Map<number, string>();

  search = '';
  activeFilter: RecordFilter = 'all';
  filters: { key: RecordFilter; label: string }[] = [
    { key: 'all',    label: 'All' },
    { key: 'active', label: 'Active' },
    { key: 'closed', label: 'Closed' },
  ];

  showCreate = false;
  newPatientId: number | null = null;
  newDiagnosis = '';
  newTreatment = '';
  newDate = this.todayIso();
  creating = false;

  private auth = inject(AuthService);
  private appts = inject(AppointmentService);
  private patients = inject(PatientService);
  private lookup = inject(LookupCacheService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    const user = this.auth.getUser();
    if (!user?.userId) {
      this.errorMsg = 'You must be logged in.';
      return;
    }

    this.loading = true;
    this.errorMsg = '';

    forkJoin({
      doctors:  this.lookup.doctors$().pipe(catchError(() => of([] as DoctorProfileResponse[]))),
      patients: this.lookup.patientsFull$().pipe(catchError(() => of([] as PatientProfile[]))),
      appts:    this.appts.getAllAppointments().pipe(catchError(() => of({ data: [] as AppointmentResponse[] } as any))),
    }).subscribe({
      next: ({ doctors, patients, appts }) => {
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
        for (const p of patientList) this.patientNameById.set(p.patientID, p.name);

        const apptList: AppointmentResponse[] = (appts as any)?.data ?? [];
        const myAppts = apptList.filter(a => a.doctorId === this.doctorId);

        const lastVisitByPatient = new Map<number, string>();
        const myPatientIds = new Set<number>();
        for (const a of myAppts) {
          myPatientIds.add(a.patientId);
          const prev = lastVisitByPatient.get(a.patientId);
          if (!prev || (a.date && a.date > prev)) lastVisitByPatient.set(a.patientId, a.date);
        }

        this.patientChoices = Array.from(myPatientIds)
          .map(id => {
            const p = patientList.find(x => x.patientID === id);
            return {
              patientID: id,
              name: p?.name ?? `Patient #${id}`,
              bloodGroup: p?.bloodGroup ?? '—',
              lastVisit: lastVisitByPatient.get(id) ?? null,
            };
          })
          .sort((a, b) => a.name.localeCompare(b.name));

        if (myPatientIds.size === 0) {
          this.allRows = [];
          this.applyFilter();
          this.loading = false;
          this.cdr.detectChanges();
          return;
        }

        const calls: Record<string, any> = {};
        for (const id of myPatientIds) {
          calls['p_' + id] = this.patients.getRecordsByPatient(id).pipe(catchError(() => of({ data: [] as MedicalRecord[] } as any)));
        }
        forkJoin(calls).subscribe({
          next: (results: any) => {
            const collected: MedicalRecord[] = [];
            for (const k of Object.keys(results)) {
              const list: MedicalRecord[] = (results[k] as any)?.data ?? [];
              for (const r of list) if (r.doctorID === user.userId) collected.push(r);
            }
            this.allRows = collected
              .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
              .map(r => this.toRow(r));
            this.applyFilter();
            this.loading = false;
            this.cdr.detectChanges();
          },
          error: () => {
            this.loading = false;
            this.errorMsg = 'Failed to load medical records.';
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

  get summary() {
    const total  = this.allRows.length;
    const active = this.allRows.filter(r => (r.status || '').toLowerCase() === 'active').length;
    const closed = total - active;
    const patients = new Set(this.allRows.map(r => r.patientID)).size;
    return { total, active, closed, patients };
  }

  setFilter(f: RecordFilter): void {
    this.activeFilter = f;
    this.applyFilter();
  }

  applyFilter(): void {
    const q = this.search.trim().toLowerCase();
    this.rows = this.allRows.filter(r => {
      switch (this.activeFilter) {
        case 'active': if ((r.status || '').toLowerCase() !== 'active') return false; break;
        case 'closed': if ((r.status || '').toLowerCase() === 'active') return false; break;
        case 'all':    break;
      }
      if (!q) return true;
      return (
        (r.patientName || '').toLowerCase().includes(q) ||
        (r.diagnosis   || '').toLowerCase().includes(q) ||
        (r.treatment   || '').toLowerCase().includes(q)
      );
    });
  }

  toggleCreate(): void {
    this.showCreate = !this.showCreate;
    if (!this.showCreate) this.resetCreateForm();
  }

  resetCreateForm(): void {
    this.newPatientId = null;
    this.newDiagnosis = '';
    this.newTreatment = '';
    this.newDate = this.todayIso();
  }

  createRecord(form: NgForm): void {
    this.errorMsg = '';
    this.successMsg = '';
    if (form.invalid || !this.newPatientId) {
      Object.values(form.controls).forEach(c => c.markAsTouched());
      if (!this.newPatientId) this.errorMsg = 'Please choose a patient.';
      return;
    }
    this.creating = true;
    this.patients
      .createRecord(this.newPatientId, {
        diagnosis: this.newDiagnosis.trim(),
        treatment: (this.newTreatment || '').trim() || null,
        date: this.newDate || null,
      })
      .subscribe({
        next: () => {
          this.creating = false;
          this.successMsg = 'New medical record created.';
          this.showCreate = false;
          this.resetCreateForm();
          this.load();
          setTimeout(() => { this.successMsg = ''; this.cdr.detectChanges(); }, 2500);
        },
        error: err => {
          this.creating = false;
          this.errorMsg = this.extractError(err, 'Could not create the record.');
          this.cdr.detectChanges();
        },
      });
  }

  startEdit(row: RecordRow): void {
    for (const r of this.rows) if (r !== row) r.editing = false;
    row.editing = true;
    row.editStatus = row.status || 'Active';
    row.editTreatment = row.treatment || '';
  }

  cancelEdit(row: RecordRow): void {
    row.editing = false;
  }

  saveEdit(row: RecordRow): void {
    if (!row.editStatus || row.saving) return;
    row.saving = true;
    this.patients
      .updateRecord(row.recordID, {
        status: row.editStatus,
        treatment: row.editTreatment.trim() || null,
      })
      .subscribe({
        next: res => {
          row.saving = false;
          const updated = (res as any)?.data as MedicalRecord | undefined;
          if (updated) {
            row.status = updated.status;
            row.treatment = updated.treatment ?? null;
            row.statusTone = this.toneFor(updated.status);
          } else {
            row.status = row.editStatus;
            row.treatment = row.editTreatment;
            row.statusTone = this.toneFor(row.editStatus);
          }
          row.editing = false;
          this.successMsg = 'Record updated.';
          setTimeout(() => { this.successMsg = ''; this.cdr.detectChanges(); }, 2000);
          this.cdr.detectChanges();
        },
        error: err => {
          row.saving = false;
          this.errorMsg = this.extractError(err, 'Could not update record.');
          this.cdr.detectChanges();
        },
      });
  }

  initials(name: string | null | undefined): string {
    return (name ?? '').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase() || '?';
  }

  private toRow(r: MedicalRecord): RecordRow {
    return {
      ...r,
      statusTone: this.toneFor(r.status),
      editing: false,
      editStatus: r.status || 'Active',
      editTreatment: r.treatment || '',
      saving: false,
    };
  }

  private toneFor(status: string): RecordRow['statusTone'] {
    const s = (status || '').toLowerCase();
    if (s === 'active') return 'active';
    if (s === 'closed' || s === 'inactive' || s === 'archived') return 'closed';
    return 'other';
  }

  private todayIso(): string {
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
