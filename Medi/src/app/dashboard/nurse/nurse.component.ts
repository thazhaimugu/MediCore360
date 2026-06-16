import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../core/services/auth.service';
import { UserResponse } from '../../core/models/auth.models';
import {
  MedicalRecord,
  PatientProfile,
  PatientService,
  Prescription,
} from '../../core/services/patient.service';
import {
  AppointmentResponse,
  AppointmentService,
} from '../../core/services/appointment.service';
import { LookupCacheService } from '../../core/services/lookup-cache.service';
import { NURSE_NAV_ITEMS } from './nurse-nav';
import { SharedModule } from '../../shared/shared-module';

@Component({
  selector: 'app-nurse',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './nurse.component.html',
  styleUrls: ['./nurse.component.css'],
})
export class NurseComponent implements OnInit {
  navItems = NURSE_NAV_ITEMS;
  user: UserResponse | null = null;

  loading = false;
  errorMsg = '';

  totalPatients = 0;
  activePlans = 0;
  activeMeds = 0;
  activeDiagnoses = 0;

  recentPatients: PatientProfile[] = [];

  private auth = inject(AuthService);
  private patients = inject(PatientService);
  private appts = inject(AppointmentService);
  private lookup = inject(LookupCacheService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.user = this.auth.getUser();
    this.load();
  }

  go(route: string): void { this.router.navigateByUrl(route); }

  private load(): void {
    this.loading = true;
    this.errorMsg = '';

    // Nurse has no access to the global /api/records endpoint, so we mirror the
    // Care Plans page strategy: pull active prescriptions + appointments, then
    // fetch records per-patient for those that actually have a clinical footprint.
    forkJoin({
      patients: this.patients.searchPatients(1, 500).pipe(catchError(() => of({ data: { items: [] as PatientProfile[], totalCount: 0 } } as any))),
      appts:    this.appts.getAllAppointments().pipe(catchError(() => of({ data: [] as AppointmentResponse[] } as any))),
      rx:       this.patients.listPrescriptions({ status: 'Active' }).pipe(catchError(() => of({ data: [] as Prescription[] } as any))),
    }).subscribe({
      next: ({ patients, appts, rx }) => {
        const patientList: PatientProfile[] = patients?.data?.items ?? [];
        const apptList: AppointmentResponse[]  = (appts as any)?.data ?? [];
        const rxList: Prescription[]           = (rx as any)?.data ?? [];

        this.totalPatients = patients?.data?.totalCount ?? patientList.length;
        this.recentPatients = [...patientList]
          .sort((a, b) => (b.patientID ?? 0) - (a.patientID ?? 0))
          .slice(0, 5);

        this.activeMeds = rxList.length;

        // Candidate set = patients with appointments or active rx — same as Care Plans.
        const candidates = new Set<number>();
        for (const a of apptList) candidates.add(a.patientId);
        for (const p of rxList)   candidates.add(p.patientId);
        const patientsOnMeds = new Set<number>(rxList.map(p => p.patientId));

        if (candidates.size === 0) {
          this.activePlans = patientsOnMeds.size;
          this.activeDiagnoses = 0;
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
            const patientsWithActiveDx = new Set<number>();
            let activeDxCount = 0;
            for (const k of Object.keys(results)) {
              const list: MedicalRecord[] = (results[k] as any)?.data ?? [];
              for (const r of list) {
                if ((r.status || '').toLowerCase() !== 'active') continue;
                activeDxCount++;
                patientsWithActiveDx.add(r.patientID);
              }
            }

            const planPatients = new Set<number>([...patientsOnMeds, ...patientsWithActiveDx]);
            this.activePlans = planPatients.size;
            this.activeDiagnoses = activeDxCount;

            this.loading = false;
            this.cdr.detectChanges();
          },
          error: () => {
            this.activePlans = patientsOnMeds.size;
            this.activeDiagnoses = 0;
            this.loading = false;
            this.cdr.detectChanges();
          },
        });
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load dashboard.';
        this.cdr.detectChanges();
      },
    });
  }

  initials(name: string | null | undefined): string {
    return (name ?? '').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase() || '?';
  }
}
