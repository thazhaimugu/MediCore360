import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { SharedModule } from '../../shared/shared-module';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../core/services/auth.service';
import { UserResponse } from '../../core/models/auth.models';
import { MedicalRecord, PatientProfile, PatientService, Prescription } from '../../core/services/patient.service';
import {
  AppointmentResponse,
  AppointmentService,
  DoctorProfileResponse,
  PatientRequestResponse,
} from '../../core/services/appointment.service';
import { LookupCacheService } from '../../core/services/lookup-cache.service';
import { DOCTOR_NAV_ITEMS } from './doctor-nav';

interface ApptRow {
  appointmentId: number;
  patientName: string;
  time: string;
  date: string;
  statusLabel: string;
  statusClass: string;
}

interface RequestRow extends PatientRequestResponse {
  patientName: string;
  statusLabel: string;
  statusClass: string;
}

interface RecordRow extends MedicalRecord {
  pillClass: string;
}

@Component({
  selector: 'app-doctor',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './doctor.component.html',
  styleUrls: ['./doctor.component.css'],
})
export class DoctorComponent implements OnInit {
  navItems = DOCTOR_NAV_ITEMS;

  user: UserResponse | null = null;
  doctorId: number | null = null;

  loading = false;
  errorMsg = '';

  // KPIs
  todaysCount = 0;
  myPatientsCount = 0;
  pendingRequestsCount = 0;
  activeRxCount = 0;

  // Recent panels
  todayAppointments: ApptRow[] = [];
  pendingRequests: RequestRow[] = [];
  recentRecords: RecordRow[] = [];

  // Toggle between the today list and my-patients list under the same panel
  activeListTab: 'appointments' | 'patients' = 'appointments';
  myPatients: { patientID: number; name: string; bloodGroup: string; lastVisit: string | null; condition: string | null }[] = [];

  private auth = inject(AuthService);
  private patients = inject(PatientService);
  private appts = inject(AppointmentService);
  private lookup = inject(LookupCacheService);
  private http = inject(HttpClient);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.user = this.auth.getUser();
    this.load();
  }

  go(route: string): void { this.router.navigateByUrl(route); }

  greeting(): string {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }

  private load(): void {
    if (!this.user?.userId) {
      this.errorMsg = 'You must be logged in.';
      return;
    }

    this.loading = true;
    this.errorMsg = '';

    // /api/records is Admin/ComplianceOfficer only — for Doctor we aggregate per patient.
    // Doctor + patient lists come from the 5-min cache.
    forkJoin({
      doctors:    this.lookup.doctors$().pipe(catchError(() => of([] as DoctorProfileResponse[]))),
      patients:   this.lookup.patientsFull$().pipe(catchError(() => of([] as PatientProfile[]))),
      appts:      this.appts.getAllAppointments().pipe(catchError(() => of({ data: [] as AppointmentResponse[] } as any))),
      requests:   this.http.get<{ data: PatientRequestResponse[] }>('/api/patientrequests').pipe(catchError(() => of({ data: [] as PatientRequestResponse[] }))),
      rx:         this.http.get<{ data: Prescription[] }>('/api/prescriptions').pipe(catchError(() => of({ data: [] as Prescription[] }))),
    }).subscribe({
      next: ({ doctors, patients, appts, requests, rx }) => {
        // Resolve "my" doctorId from doctor profiles using the JWT userId
        const profiles = doctors;
        const me = profiles.find(d => d.userId === this.user!.userId);
        this.doctorId = me?.doctorId ?? null;
        // PatientRequests.AssignedDoctorId and Records.DoctorID are both stored as
        // the doctor's User.UserId (set from JWT by the backend). DoctorProfile.DoctorId
        // is only used by Appointments and Prescriptions.
        const myUserId = this.user?.userId ?? null;

        // Patient name lookup
        const patientList = patients;
        const nameById      = new Map<number, string>();      // patientID  → name
        const nameByUserId  = new Map<number, string>();      // IAM userId → name
        const patientById   = new Map<number, PatientProfile>();
        for (const p of patientList) {
          nameById.set(p.patientID, p.name);
          patientById.set(p.patientID, p);
          // PatientRequests store the patient's IAM userId — build a separate lookup
          if (p.userId != null) nameByUserId.set(p.userId, p.name);
        }

        // ── Appointments ─────────────────────────────────────────────
        const today = new Date().toISOString().slice(0, 10);
        const allAppts = (appts?.data ?? []) as AppointmentResponse[];
        const myAppts = this.doctorId != null
          ? allAppts.filter(a => a.doctorId === this.doctorId)
          : allAppts;
        const todayList = myAppts.filter(a => (a.date || '').slice(0, 10) === today);

        this.todaysCount = todayList.length;
        this.todayAppointments = todayList
          .sort((a, b) => (a.time || '').localeCompare(b.time || ''))
          .slice(0, 6)
          .map(a => {
            const label = this.apptStatusLabel(a.status);
            return {
              appointmentId: a.appointmentId,
              patientName:   nameById.get(a.patientId) ?? `Patient #${a.patientId}`,
              time:          (a.time || '').slice(0, 5),
              date:          a.date,
              statusLabel:   label,
              statusClass:   this.apptStatusClass(label),
            };
          });

        // My patients = unique patients from my appointments
        const myPatientIds = new Set<number>();
        for (const a of myAppts) myPatientIds.add(a.patientId);
        this.myPatientsCount = myPatientIds.size;

        // ── Requests (complaints assigned to me) ─────────────────────
        // PatientRequest.AssignedDoctorId is stored as the doctor's User.UserId
        // (the backend's /assigned and /respond endpoints compare against the JWT userId).
        const reqList = (requests?.data ?? []) as PatientRequestResponse[];
        const myReqs = myUserId != null
          ? reqList.filter(r => r.assignedDoctorId === myUserId)
          : reqList;
        const pendingForMe = myReqs.filter(r => this.requestStatusLabel(r.status) !== 'Completed' && this.requestStatusLabel(r.status) !== 'Cancelled');
        this.pendingRequestsCount = pendingForMe.length;
        this.pendingRequests = [...pendingForMe]
          .sort((a, b) => new Date(b.createdAtUtc).getTime() - new Date(a.createdAtUtc).getTime())
          .slice(0, 5)
          .map(r => {
            const label = this.requestStatusLabel(r.status);
            return {
              ...r,
              // r.patientId is the IAM userId stored by the backend from the JWT.
              // Try the userId map first; fall back to patientID map, then to a placeholder.
              patientName: nameByUserId.get(r.patientId) ?? nameById.get(r.patientId) ?? `Patient #${r.patientId}`,
              statusLabel: label,
              statusClass: this.requestStatusClass(label),
            };
          });

        // ── Prescriptions (active by this doctor) ────────────────────
        const rxList = (rx?.data ?? []) as Prescription[];
        const myRx = this.doctorId != null ? rxList.filter(p => p.doctorId === this.doctorId) : rxList;
        this.activeRxCount = myRx.filter(p => this.rxStatusLabel(p.status) === 'Active').length;

        // ── Records (aggregate per assigned patient) ─────────────────
        this.patients.getRecordsForPatients(Array.from(myPatientIds)).subscribe({
          next: (recList) => {
            const myRecords = myUserId != null
              ? recList.filter(r => r.doctorID === myUserId)
              : recList;
            this.recentRecords = [...myRecords]
              .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
              .slice(0, 5)
              .map(r => ({ ...r, pillClass: this.recordPillClass(r.status) }));

            // My-patients quick list (uses records for "last visit" + active condition).
            const lastVisitById = new Map<number, string>();
            const conditionById = new Map<number, string>();
            for (const r of myRecords) {
              const prev = lastVisitById.get(r.patientID);
              if (!prev || new Date(r.date) > new Date(prev)) lastVisitById.set(r.patientID, r.date);
              if (!conditionById.has(r.patientID) && (r.status || '').toLowerCase() === 'active') {
                conditionById.set(r.patientID, r.diagnosis);
              }
            }
            this.myPatients = Array.from(myPatientIds).map(id => {
              const p = patientById.get(id);
              return {
                patientID:  id,
                name:       p?.name ?? `Patient #${id}`,
                bloodGroup: p?.bloodGroup ?? '—',
                lastVisit:  lastVisitById.get(id) ?? null,
                condition:  conditionById.get(id) ?? null,
              };
            }).sort((a, b) => a.name.localeCompare(b.name));

            this.loading = false;
            this.cdr.detectChanges();
          },
          error: () => {
            this.recentRecords = [];
            this.myPatients = Array.from(myPatientIds).map(id => {
              const p = patientById.get(id);
              return {
                patientID:  id,
                name:       p?.name ?? `Patient #${id}`,
                bloodGroup: p?.bloodGroup ?? '—',
                lastVisit:  null,
                condition:  null,
              };
            }).sort((a, b) => a.name.localeCompare(b.name));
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

  // ── status helpers ──────────────────────────────────────────────

  apptStatusLabel(s: any): string {
    const m: Record<string, string> = {
      '0': 'Scheduled', '1': 'Confirmed', '2': 'Completed', '3': 'Cancelled', '4': 'NoShow',
      Scheduled: 'Scheduled', Confirmed: 'Confirmed', Completed: 'Completed', Cancelled: 'Cancelled', NoShow: 'NoShow',
    };
    return m[String(s)] ?? String(s);
  }
  apptStatusClass(label: string): string {
    const m: Record<string, string> = {
      Scheduled: 'pill-b', Confirmed: 'pill-r', Completed: 'pill-d', Cancelled: 'pill-x', NoShow: 'pill-a',
    };
    return m[label] ?? 'pill-x';
  }

  requestStatusLabel(s: any): string {
    const m: Record<string, string> = {
      '0': 'Pending', '1': 'Assigned', '2': 'Completed', '3': 'Cancelled',
      Pending: 'Pending', Assigned: 'Assigned', Completed: 'Completed', Cancelled: 'Cancelled',
    };
    return m[String(s)] ?? String(s);
  }
  requestStatusClass(label: string): string {
    const m: Record<string, string> = { Pending: 'pill-a', Assigned: 'pill-r', Completed: 'pill-d', Cancelled: 'pill-x' };
    return m[label] ?? 'pill-x';
  }

  rxStatusLabel(s: any): string {
    const m: Record<string, string> = {
      '0': 'Active', '1': 'Completed', '2': 'Cancelled', '3': 'Renewed',
      Active: 'Active', Completed: 'Completed', Cancelled: 'Cancelled', Renewed: 'Renewed',
    };
    return m[String(s)] ?? String(s);
  }

  recordPillClass(status: string): string {
    const m: Record<string, string> = { Active: 'pill-d', Inactive: 'pill-x', Archived: 'pill-a' };
    return m[status] ?? 'pill-b';
  }
}
