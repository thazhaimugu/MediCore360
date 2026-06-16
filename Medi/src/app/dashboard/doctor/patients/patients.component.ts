import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { SharedModule } from '../../../shared/shared-module';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../../core/services/auth.service';
import { MedicalRecord, PatientProfile, PatientService, Prescription } from '../../../core/services/patient.service';
import {
  AppointmentResponse,
  AppointmentService,
  DoctorProfileResponse,
} from '../../../core/services/appointment.service';
import { LookupCacheService } from '../../../core/services/lookup-cache.service';
import { DOCTOR_NAV_ITEMS } from '../doctor-nav';

type PatientFilter = 'all' | 'recent' | 'plans' | 'rx';

interface PatientCard {
  patientID: number;
  name: string;
  age: number | null;
  gender: string;
  bloodGroup: string;
  phone: string;
  lastVisit: string | null;
  activeCondition: string | null;
  activePlansCount: number;
  activeRxCount: number;
}

@Component({
  selector: 'app-doctor-patients',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './patients.component.html',
  styleUrls: ['./patients.component.css'],
})
export class DoctorPatientsComponent implements OnInit {
  navItems = DOCTOR_NAV_ITEMS;

  loading = false;
  errorMsg = '';

  doctorId: number | null = null;

  rows: PatientCard[] = [];
  filtered: PatientCard[] = [];

  search = '';
  activeFilter: PatientFilter = 'all';
  filters: { key: PatientFilter; label: string }[] = [
    { key: 'all',    label: 'All' },
    { key: 'recent', label: 'Recent' },
    { key: 'plans',  label: 'Active Plans' },
    { key: 'rx',     label: 'Active Prescription' },
  ];

  private auth = inject(AuthService);
  private appts = inject(AppointmentService);
  private patients = inject(PatientService);
  private lookup = inject(LookupCacheService);
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void { this.load(); }

  load(): void {
    const user = this.auth.getUser();
    if (!user?.userId) { this.errorMsg = 'You must be logged in.'; return; }

    this.loading = true;
    this.errorMsg = '';

    forkJoin({
      doctors:  this.lookup.doctors$().pipe(catchError(() => of([] as DoctorProfileResponse[]))),
      patients: this.lookup.patientsFull$().pipe(catchError(() => of([] as PatientProfile[]))),
      appts:    this.appts.getAllAppointments().pipe(catchError(() => of({ data: [] as AppointmentResponse[] } as any))),
      rx:       this.http.get<{ data: Prescription[] }>('/api/prescriptions').pipe(catchError(() => of({ data: [] as Prescription[] }))),
    }).subscribe({
      next: ({ doctors, patients, appts, rx }) => {
        const profiles = doctors;
        const me = profiles.find(d => d.userId === user.userId);
        this.doctorId = me?.doctorId ?? null;

        if (this.doctorId == null) {
          this.loading = false;
          this.errorMsg = 'Doctor profile not found. Set up your profile first.';
          this.cdr.detectChanges();
          return;
        }

        const patientList = patients;
        const patientById = new Map<number, PatientProfile>();
        for (const p of patientList) patientById.set(p.patientID, p);

        const myAppts = ((appts?.data ?? []) as AppointmentResponse[]).filter(a => a.doctorId === this.doctorId);
        const myPatientIds = new Set<number>(myAppts.map(a => a.patientId));

        const lastApptByPatient = new Map<number, string>();
        for (const a of myAppts) {
          const prev = lastApptByPatient.get(a.patientId);
          if (!prev || (a.date && a.date > prev)) lastApptByPatient.set(a.patientId, a.date);
        }

        const myRx = ((rx?.data ?? []) as Prescription[]).filter(p => p.doctorId === this.doctorId);
        const activeRxByPatient = new Map<number, number>();
        for (const p of myRx) {
          if (this.rxStatusLabel(p.status) !== 'Active') continue;
          activeRxByPatient.set(p.patientId, (activeRxByPatient.get(p.patientId) ?? 0) + 1);
        }

        this.patients.getRecordsForPatients(Array.from(myPatientIds)).subscribe({
          next: (recList) => {
            const myRecords = recList.filter(r => r.doctorID === user.userId);
            const activePlansByPatient = new Map<number, number>();
            const activeConditionByPatient = new Map<number, { date: string; diagnosis: string }>();
            for (const r of myRecords) {
              if ((r.status || '').toLowerCase() !== 'active') continue;
              activePlansByPatient.set(r.patientID, (activePlansByPatient.get(r.patientID) ?? 0) + 1);
              const cur = activeConditionByPatient.get(r.patientID);
              if (!cur || new Date(r.date) > new Date(cur.date)) {
                activeConditionByPatient.set(r.patientID, { date: r.date, diagnosis: r.diagnosis });
              }
            }

            this.rows = Array.from(myPatientIds).map<PatientCard>(id => {
              const p = patientById.get(id);
              return {
                patientID:        id,
                name:             p?.name ?? `Patient #${id}`,
                age:              this.age(p?.dob),
                gender:           p?.gender || '—',
                bloodGroup:       p?.bloodGroup || '—',
                phone:            p?.phone || p?.contactInfo || '—',
                lastVisit:        lastApptByPatient.get(id) ?? null,
                activeCondition:  activeConditionByPatient.get(id)?.diagnosis ?? null,
                activePlansCount: activePlansByPatient.get(id) ?? 0,
                activeRxCount:    activeRxByPatient.get(id) ?? 0,
              };
            }).sort((a, b) => (b.lastVisit ?? '').localeCompare(a.lastVisit ?? ''));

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
        this.errorMsg = 'Failed to load patients.';
        this.cdr.detectChanges();
      },
    });
  }

  setFilter(f: PatientFilter): void { this.activeFilter = f; this.applyFilter(); }

  applyFilter(): void {
    const q = this.search.trim().toLowerCase();
    const now = new Date();
    const thirty = new Date(now);
    thirty.setDate(now.getDate() - 30);
    const cutoff = thirty.toISOString().slice(0, 10);

    this.filtered = this.rows.filter(r => {
      if (this.activeFilter === 'recent' && (!r.lastVisit || r.lastVisit.slice(0, 10) < cutoff)) return false;
      if (this.activeFilter === 'plans'  && r.activePlansCount === 0) return false;
      if (this.activeFilter === 'rx'     && r.activeRxCount === 0) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        r.bloodGroup.toLowerCase().includes(q) ||
        (r.activeCondition || '').toLowerCase().includes(q)
      );
    });
  }

  counts(): Record<PatientFilter, number> {
    const now = new Date();
    const thirty = new Date(now);
    thirty.setDate(now.getDate() - 30);
    const cutoff = thirty.toISOString().slice(0, 10);
    return {
      all:    this.rows.length,
      recent: this.rows.filter(r => r.lastVisit && r.lastVisit.slice(0, 10) >= cutoff).length,
      plans:  this.rows.filter(r => r.activePlansCount > 0).length,
      rx:     this.rows.filter(r => r.activeRxCount > 0).length,
    };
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

  rxStatusLabel(s: any): string {
    const m: Record<string, string> = {
      '0': 'Active', '1': 'Completed', '2': 'Cancelled', '3': 'Renewed',
      Active: 'Active', Completed: 'Completed', Cancelled: 'Cancelled', Renewed: 'Renewed',
    };
    return m[String(s)] ?? String(s);
  }
}
