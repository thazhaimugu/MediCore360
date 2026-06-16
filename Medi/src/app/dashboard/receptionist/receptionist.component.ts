import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../core/services/auth.service';
import { PatientService } from '../../core/services/patient.service';
import {
  AppointmentResponse,
  AppointmentService,
  AppointmentStatus,
  PatientRequestResponse,
} from '../../core/services/appointment.service';
import { LookupCacheService } from '../../core/services/lookup-cache.service';
import { UserResponse } from '../../core/models/auth.models';
import { SharedModule } from '../../shared/shared-module';
import { RECEPTIONIST_NAV_ITEMS } from './receptionist-nav';

interface RecentPatient {
  id: number;
  name: string;
  gender: string;
  registeredOn: Date | null;
}

interface DoctorRow {
  index: number;
  doctorId: number;
  name: string;
  email: string;
  isActive: boolean;
}

interface TodayApptRow {
  appointmentId: number;
  patientName: string;
  doctorName: string;
  timeLabel: string;
  status: string;
  statusClass: string;
}

interface PendingReqRow {
  patientRequestId: number;
  patientName: string;
  message: string;
  submittedAt: Date;
}

@Component({
  selector: 'app-receptionist',
  standalone: true,
  imports: [SharedModule],
  templateUrl: './receptionist.component.html',
  styleUrls: ['./receptionist.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ReceptionistComponent implements OnInit {
  navItems = RECEPTIONIST_NAV_ITEMS;

  user: UserResponse | null = null;
  loading = false;
  errorMsg = '';


  totalPatients = 0;
  totalDoctors = 0;
  pendingRequestsCount = 0;
  todayAppointmentsCount = 0;

  todayLabel = '';
  greeting = '';

  recentPatients: RecentPatient[] = [];
  doctors: DoctorRow[] = [];
  todayAppointments: TodayApptRow[] = [];
  pendingRequests: PendingReqRow[] = [];

  private auth = inject(AuthService);
  private patientService = inject(PatientService);
  private appointments = inject(AppointmentService);
  private lookup = inject(LookupCacheService);
  private http = inject(HttpClient);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.user = this.auth.getUser();
    this.computeGreeting();
    this.load();
  }

  private computeGreeting(): void {
    const now = new Date();
    const h = now.getHours();
    this.greeting = h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
    this.todayLabel = now.toLocaleDateString(undefined, {
      weekday: 'long', day: 'numeric', month: 'long', year: 'numeric',
    });
  }

  load(): void {
    this.loading = true;
    this.errorMsg = '';

   
    forkJoin({
      patients: this.patientService.searchPatients(1, 5).pipe(
        catchError(() => of({ data: { items: [] as any[], totalCount: 0 } } as any))
      ),
      doctors:  this.lookup.doctors$().pipe(catchError(() => of([] as any[]))),
      patNames: this.lookup.patientNameMap$().pipe(catchError(() => of(new Map<number, string>()))),
      appts:    this.appointments.getAllAppointments().pipe(catchError(() => of({ data: [] as AppointmentResponse[] } as any))),
      requests: this.http.get<any>('/api/patientrequests').pipe(catchError(() => of({ data: [] as PatientRequestResponse[] }))),
    }).subscribe({
      next: ({ patients, doctors, patNames, appts, requests }) => {
        const patientList: any[] = patients?.data?.items ?? [];
        const docList:     any[] = doctors ?? [];
        const apptList:    AppointmentResponse[] = appts?.data ?? [];
        
        const reqList: PatientRequestResponse[] = (requests?.data ?? [])
          .filter((r: PatientRequestResponse) => !/^\[FEEDBACK\]/.test((r.problemDescription ?? '').trim()));

        
        this.totalPatients = patients?.data?.totalCount ?? patientList.length;
        this.totalDoctors  = docList.length;
        this.pendingRequestsCount = reqList.filter(r => this.isPending(r.status)).length;

        const today = new Date();
        const todaysAppts = apptList.filter(a => this.sameDay(new Date(a.date), today));
        this.todayAppointmentsCount = todaysAppts.length;

       
        const docNameById = new Map<number, string>();
        for (const d of docList) docNameById.set(d.doctorId, d.name);
       
        const patNameById = patNames;

       
        this.recentPatients = [...patientList]
          .sort((a, b) => (b.patientID ?? 0) - (a.patientID ?? 0))
          .slice(0, 5)
          .map(p => ({
            id: p.patientID,
            name: p.name ?? '—',
            gender: p.gender ?? '—',
            registeredOn: this.fallbackRegisteredDate(p.patientID),
          }));

       
        this.doctors = docList.slice(0, 5).map((d, i) => ({
          index: i + 1,
          doctorId: d.doctorId,
          name: d.name,
          email: d.contactInfo ?? '—',
          isActive: true,
        }));

        
        this.todayAppointments = todaysAppts
          .map(a => {
            const status = this.statusLabel(a.status);
            return {
              appointmentId: a.appointmentId,
              patientName: patNameById.get(a.patientId) ?? `Patient #${a.patientId}`,
              doctorName:  docNameById.get(a.doctorId)  ?? `Doctor #${a.doctorId}`,
              timeLabel:   this.formatTime(a.time),
              status,
              statusClass: this.statusClass(status),
            };
          })
          .sort((a, b) => a.timeLabel.localeCompare(b.timeLabel))
          .slice(0, 6);

       
        this.pendingRequests = reqList
          .filter(r => this.isPending(r.status))
          .sort((a, b) => new Date(b.createdAtUtc).getTime() - new Date(a.createdAtUtc).getTime())
          .slice(0, 5)
          .map(r => ({
            patientRequestId: r.patientRequestId,
            patientName: patNameById.get(r.patientId) ?? `Patient #${r.patientId}`,
            message: this.stripMarker(r.problemDescription ?? '').split('\n')[0],
            submittedAt: new Date(r.createdAtUtc),
          }));

        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load dashboard data.';
        this.cdr.detectChanges();
      },
    });
  }

  go(path: string): void { this.router.navigateByUrl(path); }

 
  bookForRequest(req: PendingReqRow): void {
    this.router.navigate(['/receptionist/book-appointment'], {
      queryParams: { requestId: req.patientRequestId },
    });
  }


  private isPending(s: any): boolean {
    return s === 0 || s === '0' || s === 'Pending';
  }

  private sameDay(a: Date, b: Date): boolean {
    return a.getFullYear() === b.getFullYear()
      && a.getMonth()    === b.getMonth()
      && a.getDate()     === b.getDate();
  }

  private formatTime(t: string | null | undefined): string {
    if (!t) return '—';
    const [hStr, mStr] = t.split(':');
    let h = parseInt(hStr, 10);
    const m = mStr ?? '00';
    const suffix = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return `${String(h).padStart(2, '0')}:${m} ${suffix}`;
  }

  private statusLabel(s: AppointmentStatus | number | string): string {
    const m: Record<string, string> = {
      '0': 'Scheduled', '1': 'Confirmed', '2': 'Completed', '3': 'Cancelled', '4': 'NoShow',
    };
    return m[String(s)] ?? String(s);
  }

  private statusClass(label: string): string {
    const m: Record<string, string> = {
      Scheduled: 'pill-a', Confirmed: 'pill-b', Completed: 'pill-d', Cancelled: 'pill-x', NoShow: 'pill-x',
    };
    return m[label] ?? 'pill-x';
  }

  private stripMarker(text: string): string {
    return text.replace(/^\[APPT\]\s*/, '');
  }

  private fallbackRegisteredDate(id: number | null | undefined): Date | null {
    if (id == null) return null;
    const d = new Date();
    d.setDate(d.getDate() - Math.max(0, id));
    return d;
  }
}
