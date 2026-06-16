import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { SharedModule } from '../../../shared/shared-module';
import { AuthService } from '../../../core/services/auth.service';
import {
  AppointmentResponse,
  AppointmentService,
  AppointmentStatus,
  DoctorProfileResponse,
  PatientRequestResponse,
} from '../../../core/services/appointment.service';
import { PatientService } from '../../../core/services/patient.service';
import { PATIENT_NAV_ITEMS } from '../patient-nav';

interface AppointmentRow {
  appointmentId: number;
  doctorName: string;
  date: Date;
  time: string;
  note: string;
  status: AppointmentStatus | number;
  isMissed: boolean;
}

interface PendingRequestRow {
  patientRequestId: number;
  submittedAt: Date;
  message: string;
  preferredDate: string;
  preferredTime: string;
}

const STATUS_MAP: Record<string, { label: string; tone: string }> = {
  '0': { label: 'Scheduled',   tone: 'scheduled' },
  '1': { label: 'Confirmed',   tone: 'confirmed' },
  '2': { label: 'Completed',   tone: 'completed' },
  '3': { label: 'Cancelled',   tone: 'cancelled' },
  '4': { label: 'No Show',     tone: 'noshow' },
  '5': { label: 'Rescheduled', tone: 'rescheduled' },
  Scheduled:   { label: 'Scheduled',   tone: 'scheduled' },
  Confirmed:   { label: 'Confirmed',   tone: 'confirmed' },
  Completed:   { label: 'Completed',   tone: 'completed' },
  Cancelled:   { label: 'Cancelled',   tone: 'cancelled' },
  NoShow:      { label: 'No Show',     tone: 'noshow' },
  Rescheduled: { label: 'Rescheduled', tone: 'rescheduled' },
};

@Component({
  selector: 'app-patient-appointments',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './appointments.component.html',
  styleUrls: ['./appointments.component.css'],
})
export class PatientAppointmentsComponent implements OnInit {
  navItems = PATIENT_NAV_ITEMS;
  unreadCount = 0;

  loading = false;
  errorMessage = '';
  rows: AppointmentRow[] = [];
  pendingRequests: PendingRequestRow[] = [];

  private auth = inject(AuthService);
  private appointments = inject(AppointmentService);
  private patientService = inject(PatientService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit() {
    this.load();
  }

  load() {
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
          this.loadWithoutProfile();
          return;
        }
        this.loadForPatientId(patientId);
      },
      error: () => {
        this.loadWithoutProfile();
      },
    });
  }

  private loadForPatientId(patientId: number) {
    forkJoin({
      appts:    this.appointments.getAppointmentsByPatient(patientId).pipe(catchError(() => of({ data: [] as AppointmentResponse[] } as any))),
      doctors:  this.appointments.getDoctorProfiles().pipe(catchError(() => of({ data: [] as DoctorProfileResponse[] } as any))),
      requests: this.appointments.getMyPatientRequests().pipe(catchError(() => of({ data: [] as PatientRequestResponse[] } as any))),
    }).subscribe({
      next: ({ appts, doctors, requests }) => {
        this.loading = false;

        const doctorNameById = new Map<number, string>();
        for (const d of doctors?.data ?? []) {
          doctorNameById.set(d.doctorId, d.name);
        }

        const requestList: PatientRequestResponse[] = requests?.data ?? [];

        const requestNoteByApptId = new Map<number, string>();
        for (const r of requestList) {
          if (r.appointmentId) {
            requestNoteByApptId.set(r.appointmentId, this.firstLine(r.problemDescription));
          }
        }

        const apptList: AppointmentResponse[] = appts?.data ?? [];
        this.rows = apptList
          .map(a => this.toRow(a, doctorNameById, requestNoteByApptId))
          .sort((a: AppointmentRow, b: AppointmentRow) => b.date.getTime() - a.date.getTime());

        this.pendingRequests = requestList
          .filter(r => !r.appointmentId
                       && this.isPendingStatus(r.status)
                       && this.isAppointmentRequest(r.problemDescription))
          .map(r => this.toPendingRow(r))
          .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime());
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMessage = 'Could not load your appointments. Please try again.';
        this.cdr.detectChanges();
      },
    });
  }

  private loadWithoutProfile() {
    this.appointments.getMyPatientRequests().pipe(
      catchError(() => of({ data: [] as PatientRequestResponse[] } as any))
    ).subscribe({
      next: requests => {
        const requestList: PatientRequestResponse[] = requests?.data ?? [];
        this.rows = [];
        this.pendingRequests = requestList
          .filter(r => !r.appointmentId
                       && this.isPendingStatus(r.status)
                       && this.isAppointmentRequest(r.problemDescription))
          .map(r => this.toPendingRow(r))
          .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime());
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  private toRow(
    a: AppointmentResponse,
    doctorNameById: Map<number, string>,
    requestNoteByApptId: Map<number, string>,
  ): AppointmentRow {
    const [hh = '0', mm = '0'] = (a.time ?? '').split(':');
    const d = new Date(a.date);
    d.setHours(parseInt(hh, 10), parseInt(mm, 10), 0, 0);

    const statusStr = String(a.status);
    const isActive  = statusStr === 'Scheduled' || statusStr === 'Confirmed' || statusStr === 'Rescheduled'
                   || statusStr === '0'         || statusStr === '1'         || statusStr === '5';
    const todayStart = new Date(); todayStart.setHours(0,0,0,0);
    const apptDay = new Date(a.date); apptDay.setHours(0,0,0,0);

    return {
      appointmentId: a.appointmentId,
      doctorName: doctorNameById.get(a.doctorId) ?? `Doctor #${a.doctorId}`,
      date: d,
      time: this.formatTime(a.time ?? ''),
      note: requestNoteByApptId.get(a.appointmentId) ?? '',
      status: a.status,
      isMissed: isActive && apptDay < todayStart,
    };
  }

  private formatTime(t: string): string {
    const [hStr, mStr] = t.split(':');
    let h = parseInt(hStr, 10);
    const m = parseInt(mStr ?? '0', 10);
    if (isNaN(h) || isNaN(m)) return t;
    const am = h < 12;
    if (h === 0) h = 12;
    else if (h > 12) h -= 12;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')} ${am ? 'AM' : 'PM'}`;
  }

  private firstLine(s: string | null | undefined): string {
    return s ? s.split('\n')[0] : '';
  }

  private isPendingStatus(s: any): boolean {
    return s === 0 || s === '0' || s === 'Pending';
  }

  private toPendingRow(r: PatientRequestResponse): PendingRequestRow {
    const desc = this.stripMarker((r.problemDescription ?? '').trim());
    return {
      patientRequestId: r.patientRequestId,
      submittedAt: new Date(r.createdAtUtc),
      message: this.firstLine(desc) || '(no description)',
      preferredDate: this.matchHint(desc, /Preferred date:\s*([^·\n]+)/i),
      preferredTime: this.matchHint(desc, /Preferred time:\s*([^·\n]+)/i),
    };
  }

  private matchHint(text: string, re: RegExp): string {
    const m = text?.match(re);
    return m ? m[1].trim() : '';
  }

  private isAppointmentRequest(description: string | null | undefined): boolean {
    return !!description && /^\[APPT\]/.test(description.trim());
  }

  private stripMarker(text: string): string {
    return text.replace(/^\[APPT\]\s*/, '');
  }

  statusInfo(s: AppointmentStatus | number) {
    return STATUS_MAP[String(s)] ?? { label: String(s), tone: 'scheduled' };
  }

  requestAppointment() {
    this.router.navigateByUrl('/patient/request-appointment');
  }
}
