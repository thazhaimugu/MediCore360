import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  MedicalRecord,
  PatientProfile,
  PatientService,
} from '../../../core/services/patient.service';
import {
  AppointmentResponse,
  AppointmentService,
} from '../../../core/services/appointment.service';
import { NURSE_NAV_ITEMS } from '../nurse-nav';
import { SharedModule } from '../../../shared/shared-module';

interface VitalRow {
  patientID: number;
  name: string;
  gender: string;
  bloodGroup: string;
  age: number | null;
  phone: string;
  emergencyContact: string;
  lastSeen: string | null;
  activePlan: string | null;
  riskPill: string;
}

@Component({
  selector: 'app-nurse-vitals',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './vitals.component.html',
  styleUrls: ['./vitals.component.css'],
})
export class NurseVitalsComponent implements OnInit {
  navItems = NURSE_NAV_ITEMS;

  loading = false;
  errorMsg = '';

  rows: VitalRow[] = [];
  filtered: VitalRow[] = [];
  search = '';

  private patients = inject(PatientService);
  private appts = inject(AppointmentService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.errorMsg = '';

    // Nurse can't hit the global /api/records endpoint, so we discover which
    // patients have clinical activity via appointments, then pull their records
    // one by one (same authorisation surface the Care Plans page uses).
    forkJoin({
      patients: this.patients.searchPatients(1, 500).pipe(catchError(() => of({ data: { items: [] as PatientProfile[] } } as any))),
      appts:    this.appts.getAllAppointments().pipe(catchError(() => of({ data: [] as AppointmentResponse[] } as any))),
    }).subscribe({
      next: ({ patients, appts }) => {
        const patientList: PatientProfile[] = patients?.data?.items ?? [];
        const apptList: AppointmentResponse[] = (appts as any)?.data ?? [];

        const lastApptByPatient = new Map<number, string>();
        for (const a of apptList) {
          const prev = lastApptByPatient.get(a.patientId);
          if (!prev || (a.date && a.date > prev)) lastApptByPatient.set(a.patientId, a.date);
        }

        const candidates = Array.from(new Set(apptList.map(a => a.patientId)));

        if (candidates.length === 0) {
          this.rows = patientList.map(p => this.toRow(p, null, null)).sort((a, b) => a.name.localeCompare(b.name));
          this.applyFilter();
          this.loading = false;
          this.cdr.detectChanges();
          return;
        }

        const calls: Record<string, any> = {};
        for (const id of candidates) {
          calls['p_' + id] = this.patients.getRecordsByPatient(id).pipe(catchError(() => of({ data: [] as MedicalRecord[] } as any)));
        }

        forkJoin(calls).subscribe({
          next: (results: any) => {
            const lastRecByPatient = new Map<number, MedicalRecord>();
            const activeByPatient = new Map<number, string>();

            for (const k of Object.keys(results)) {
              const list: MedicalRecord[] = (results[k] as any)?.data ?? [];
              for (const r of list) {
                const cur = lastRecByPatient.get(r.patientID);
                if (!cur || new Date(r.date) > new Date(cur.date)) lastRecByPatient.set(r.patientID, r);
                if ((r.status || '').toLowerCase() === 'active' && !activeByPatient.has(r.patientID)) {
                  activeByPatient.set(r.patientID, r.diagnosis || '');
                }
              }
            }

            this.rows = patientList.map(p => {
              const lastRec = lastRecByPatient.get(p.patientID);
              const lastAppt = lastApptByPatient.get(p.patientID);
              // "Last seen" = whichever is more recent: a clinical record or an appointment.
              const lastSeen = this.maxIsoDate(lastRec?.date, lastAppt);
              return this.toRow(p, lastSeen, activeByPatient.get(p.patientID) ?? null);
            }).sort((a, b) => a.name.localeCompare(b.name));

            this.applyFilter();
            this.loading = false;
            this.cdr.detectChanges();
          },
          error: () => {
            this.rows = patientList.map(p => this.toRow(p, lastApptByPatient.get(p.patientID) ?? null, null))
              .sort((a, b) => a.name.localeCompare(b.name));
            this.applyFilter();
            this.loading = false;
            this.cdr.detectChanges();
          },
        });
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load vitals.';
        this.cdr.detectChanges();
      },
    });
  }

  applyFilter(): void {
    const q = this.search.trim().toLowerCase();
    if (!q) { this.filtered = this.rows; return; }
    this.filtered = this.rows.filter(r =>
      (r.name || '').toLowerCase().includes(q) ||
      (r.bloodGroup || '').toLowerCase().includes(q) ||
      (r.activePlan || '').toLowerCase().includes(q)
    );
  }

  initials(name: string | null | undefined): string {
    return (name ?? '').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase() || '?';
  }

  private toRow(p: PatientProfile, lastSeen: string | null, activePlan: string | null): VitalRow {
    return {
      patientID:        p.patientID,
      name:             p.name,
      gender:           p.gender || '—',
      bloodGroup:       p.bloodGroup || '—',
      age:              this.calcAge(p.dob),
      phone:            p.phone || p.contactInfo || '—',
      emergencyContact: p.emergencyContact || '—',
      lastSeen,
      activePlan,
      riskPill:         this.riskPill(p.bloodGroup, activePlan),
    };
  }

  private maxIsoDate(a: string | null | undefined, b: string | null | undefined): string | null {
    if (!a) return b ?? null;
    if (!b) return a;
    return new Date(a) > new Date(b) ? a : b;
  }

  private calcAge(dob: string | null | undefined): number | null {
    if (!dob) return null;
    const d = new Date(dob);
    if (isNaN(d.getTime())) return null;
    const now = new Date();
    let age = now.getFullYear() - d.getFullYear();
    const m = now.getMonth() - d.getMonth();
    if (m < 0 || (m === 0 && now.getDate() < d.getDate())) age--;
    return age >= 0 ? age : null;
  }

  /** Lightweight "flag" — patients with active plans or rare blood types stand out. */
  private riskPill(bloodGroup: string | null | undefined, activePlan: string | null): string {
    if (activePlan) return 'pill-a';
    const rare = ['AB-', 'B-', 'O-', 'A-'];
    if (bloodGroup && rare.includes(bloodGroup)) return 'pill-r';
    return 'pill-d';
  }
}
