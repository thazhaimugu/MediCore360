import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { MedicalRecord, PatientProfile, PatientService, Prescription } from '../../../core/services/patient.service';
import {
  AppointmentResponse,
  AppointmentService,
  DoctorProfileResponse,
} from '../../../core/services/appointment.service';
import { LookupCacheService } from '../../../core/services/lookup-cache.service';
import { NURSE_NAV_ITEMS } from '../nurse-nav';
import { SharedModule } from '../../../shared/shared-module';

type PlanFilter = 'all' | 'meds' | 'nomeds';

interface DiagnosisItem {
  recordID: number;
  diagnosis: string;
  treatment: string | null;
  date: string;
  doctorName: string;
}

interface MedItem {
  prescriptionId: number;
  medication: string;
  dosage: string;
  date: string;
  doctorName: string;
}

interface PatientPlan {
  patientID: number;
  name: string;
  bloodGroup: string;
  age: number | null;
  gender: string;
  phone: string;
  lastVisit: string | null;
  diagnoses: DiagnosisItem[];
  medications: MedItem[];
}

@Component({
  selector: 'app-nurse-care-plans',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './care-plans.component.html',
  styleUrls: ['./care-plans.component.css'],
})
export class NurseCarePlansComponent implements OnInit {
  navItems = NURSE_NAV_ITEMS;

  loading = false;
  errorMsg = '';
  /** Set when the prescriptions endpoint 500s (likely DB tables missing).
   *  We still show records — just hide the meds block. */
  rxUnavailable = false;

  allPlans: PatientPlan[] = [];
  plans: PatientPlan[] = [];

  search = '';
  activeFilter: PlanFilter = 'all';
  filters: { key: PlanFilter; label: string }[] = [
    { key: 'all',    label: 'All patients' },
    { key: 'meds',   label: 'With active meds' },
    { key: 'nomeds', label: 'No active meds' },
  ];

  private patients = inject(PatientService);
  private appts = inject(AppointmentService);
  private lookup = inject(LookupCacheService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void { this.load(); }

  /* ── Summary ──────────────────────────────────────── */
  get summary() {
    const totalPatients = this.allPlans.length;
    const activeDiagnoses = this.allPlans.reduce((s, p) => s + p.diagnoses.length, 0);
    const activeMeds = this.allPlans.reduce((s, p) => s + p.medications.length, 0);
    const doctors = new Set<string>();
    for (const p of this.allPlans) {
      for (const d of p.diagnoses) if (d.doctorName) doctors.add(d.doctorName);
      for (const m of p.medications) if (m.doctorName) doctors.add(m.doctorName);
    }
    return { totalPatients, activeDiagnoses, activeMeds, doctors: doctors.size };
  }

  /* ── Data ─────────────────────────────────────────── */
  load(): void {
    this.loading = true;
    this.errorMsg = '';
    this.rxUnavailable = false;

    // Patient + doctor lists come from the 5-min cache so re-visits to this
    // page only pay for the appointments + prescriptions calls.
    forkJoin({
      patients: this.lookup.patientsFull$().pipe(catchError(() => of([] as PatientProfile[]))),
      appts:    this.appts.getAllAppointments().pipe(catchError(() => of({ data: [] as AppointmentResponse[] } as any))),
      doctors:  this.lookup.doctors$().pipe(catchError(() => of([] as DoctorProfileResponse[]))),
      // Active-prescriptions snapshot across all patients. Marked unavailable if it 500s.
      rx:       this.patients.listPrescriptions({ status: 'Active' }).pipe(catchError(err => {
        if ((err?.status ?? 0) >= 500) this.rxUnavailable = true;
        return of({ data: [] as Prescription[] } as any);
      })),
    }).subscribe({
      next: ({ patients, appts, doctors, rx }) => {
        const patientList: PatientProfile[] = patients;
        const apptList: AppointmentResponse[] = (appts as any)?.data ?? [];
        const doctorList: DoctorProfileResponse[] = doctors;
        const rxList: Prescription[] = (rx as any)?.data ?? [];

        // Prescriptions store doctorId = DoctorProfile.DoctorId (sent from client),
        // but Records store doctorID = User.UserId (set from JWT). Two lookups needed.
        const doctorNameByProfileId = new Map<number, string>();
        const doctorNameByUserId    = new Map<number, string>();
        for (const d of doctorList) {
          doctorNameByProfileId.set(d.doctorId, d.name);
          if (d.userId != null) doctorNameByUserId.set(d.userId, d.name);
        }

        // Last appointment per patient — drives "lastVisit"
        const lastApptByPatient = new Map<number, string>();
        for (const a of apptList) {
          const prev = lastApptByPatient.get(a.patientId);
          if (!prev || (a.date && a.date > prev)) lastApptByPatient.set(a.patientId, a.date);
        }

        // Group prescriptions by patient
        const rxByPatient = new Map<number, MedItem[]>();
        for (const p of rxList) {
          const item: MedItem = {
            prescriptionId: p.prescriptionId,
            medication: p.medication,
            dosage: p.dosage,
            date: p.date,
            doctorName: doctorNameByProfileId.get(p.doctorId) ?? `Dr. #${p.doctorId}`,
          };
          const arr = rxByPatient.get(p.patientId) ?? [];
          arr.push(item);
          rxByPatient.set(p.patientId, arr);
        }

        // Determine patients to load records for: anyone with an appointment OR an active rx.
        const candidates = new Set<number>([...lastApptByPatient.keys(), ...rxByPatient.keys()]);

        if (candidates.size === 0) {
          this.allPlans = [];
          this.applyFilter();
          this.loading = false;
          this.cdr.detectChanges();
          return;
        }

        // forkJoin per-patient records calls (the only nurse-allowed records endpoint).
        const calls: Record<string, any> = {};
        for (const id of candidates) {
          calls['p_' + id] = this.patients.getRecordsByPatient(id).pipe(catchError(() => of({ data: [] as MedicalRecord[] } as any)));
        }
        forkJoin(calls).subscribe({
          next: (results: any) => {
            const recsByPatient = new Map<number, DiagnosisItem[]>();
            for (const k of Object.keys(results)) {
              const list: MedicalRecord[] = (results[k] as any)?.data ?? [];
              for (const r of list) {
                if ((r.status || '').toLowerCase() !== 'active') continue;
                const item: DiagnosisItem = {
                  recordID: r.recordID,
                  diagnosis: r.diagnosis,
                  treatment: r.treatment ?? null,
                  date: r.date,
                  // r.doctorID is a User.UserId here (set from JWT in RecordService).
                  doctorName: doctorNameByUserId.get(r.doctorID) ?? `Dr. #${r.doctorID}`,
                };
                const arr = recsByPatient.get(r.patientID) ?? [];
                arr.push(item);
                recsByPatient.set(r.patientID, arr);
              }
            }

            // Build plans for patients that have records OR meds
            const result: PatientPlan[] = [];
            const allInteresting = new Set<number>([...recsByPatient.keys(), ...rxByPatient.keys()]);
            for (const id of allInteresting) {
              const p = patientList.find(x => x.patientID === id);
              const diagnoses = (recsByPatient.get(id) ?? [])
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
              const medications = (rxByPatient.get(id) ?? [])
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
              result.push({
                patientID:   id,
                name:        p?.name ?? `Patient #${id}`,
                bloodGroup:  p?.bloodGroup || '—',
                age:         this.age(p?.dob),
                gender:      p?.gender || '—',
                phone:       p?.phone || p?.contactInfo || '—',
                lastVisit:   lastApptByPatient.get(id) ?? null,
                diagnoses,
                medications,
              });
            }

            this.allPlans = result
              // Most recent activity first
              .sort((a, b) => {
                const aLast = Math.max(
                  ...a.diagnoses.map(d => new Date(d.date).getTime()),
                  ...a.medications.map(m => new Date(m.date).getTime()),
                  a.lastVisit ? new Date(a.lastVisit).getTime() : 0,
                );
                const bLast = Math.max(
                  ...b.diagnoses.map(d => new Date(d.date).getTime()),
                  ...b.medications.map(m => new Date(m.date).getTime()),
                  b.lastVisit ? new Date(b.lastVisit).getTime() : 0,
                );
                return bLast - aLast;
              });

            this.applyFilter();
            this.loading = false;
            this.cdr.detectChanges();
          },
          error: () => {
            this.loading = false;
            this.errorMsg = 'Failed to load patient records.';
            this.cdr.detectChanges();
          },
        });
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load care plans.';
        this.cdr.detectChanges();
      },
    });
  }

  /* ── Filter / search ──────────────────────────────── */
  setFilter(f: PlanFilter): void {
    this.activeFilter = f;
    this.applyFilter();
  }

  applyFilter(): void {
    const q = this.search.trim().toLowerCase();
    this.plans = this.allPlans.filter(p => {
      switch (this.activeFilter) {
        case 'meds':   if (p.medications.length === 0) return false; break;
        case 'nomeds': if (p.medications.length > 0)   return false; break;
        case 'all':    break;
      }
      if (!q) return true;
      const hay = [
        p.name,
        p.bloodGroup,
        ...p.diagnoses.map(d => d.diagnosis + ' ' + (d.treatment || '')),
        ...p.medications.map(m => m.medication + ' ' + m.dosage),
      ].join(' ').toLowerCase();
      return hay.includes(q);
    });
  }

  /* ── Helpers ──────────────────────────────────────── */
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
}
