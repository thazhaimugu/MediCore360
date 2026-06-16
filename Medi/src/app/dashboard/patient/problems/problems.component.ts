import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { SharedModule } from '../../../shared/shared-module';
import {
  AppointmentService,
  DoctorProfileResponse,
  PatientRequestResponse,
  PatientRequestStatus,
} from '../../../core/services/appointment.service';
import { PATIENT_NAV_ITEMS } from '../patient-nav';

interface ProblemRow {
  patientRequestId: number;
  submittedAt: Date;
  status: PatientRequestStatus | number;
  problemTitle: string;
  problemDetails: string;
  doctorName: string | null;
  doctorReply: string | null;
}

const STATUS_MAP: Record<string, { label: string; tone: string }> = {
  '0': { label: 'Pending Review', tone: 'pending'   },
  '1': { label: 'In Progress',    tone: 'progress'  },
  '2': { label: 'Resolved',       tone: 'resolved'  },
  '3': { label: 'Cancelled',      tone: 'cancelled' },
  Pending:   { label: 'Pending Review', tone: 'pending'   },
  Assigned:  { label: 'In Progress',    tone: 'progress'  },
  Completed: { label: 'Resolved',       tone: 'resolved'  },
  Cancelled: { label: 'Cancelled',      tone: 'cancelled' },
};

@Component({
  selector: 'app-patient-problems',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './problems.component.html',
  styleUrls: ['./problems.component.css'],
})
export class PatientProblemsComponent implements OnInit {
  navItems = PATIENT_NAV_ITEMS;
  unreadCount = 0;

  loading = false;
  errorMessage = '';
  rows: ProblemRow[] = [];

  private appointments = inject(AppointmentService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit() {
    this.load();
  }

  load() {
    this.loading = true;
    this.errorMessage = '';

    forkJoin({
      requests: this.appointments.getMyPatientRequests().pipe(
        catchError(() => of({ data: [] as PatientRequestResponse[] } as any))
      ),
      doctors: this.appointments.getDoctorProfiles().pipe(
        catchError(() => of({ data: [] as DoctorProfileResponse[] } as any))
      ),
    }).subscribe({
      next: ({ requests, doctors }) => {
        this.loading = false;

        const doctorNameById = new Map<number, string>();
        for (const d of doctors?.data ?? []) {
          doctorNameById.set(d.doctorId, d.name);
        }

        const reqList: PatientRequestResponse[] = requests?.data ?? [];
        this.rows = reqList
          .filter(r => !this.isAppointmentRequest(r.problemDescription))
          .filter(r => !this.isFeedback(r.problemDescription))
          .map(r => this.toRow(r, doctorNameById))
          .sort((a: ProblemRow, b: ProblemRow) => b.submittedAt.getTime() - a.submittedAt.getTime());
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMessage = 'Could not load your problems. Please try again.';
        this.cdr.detectChanges();
      },
    });
  }

  private toRow(r: PatientRequestResponse, doctorNameById: Map<number, string>): ProblemRow {
    const desc = (r.problemDescription ?? '').trim();
    const [title, ...rest] = desc.split('\n');
    return {
      patientRequestId: r.patientRequestId,
      submittedAt: new Date(r.createdAtUtc),
      status: r.status,
      problemTitle: title || '(no description)',
      problemDetails: rest.join('\n').trim(),
      doctorName: r.assignedDoctorId ? (doctorNameById.get(r.assignedDoctorId) ?? null) : null,
      doctorReply: (r.doctorNotes ?? '').trim() || null,
    };
  }

  statusInfo(s: PatientRequestStatus | number) {
    return STATUS_MAP[String(s)] ?? { label: String(s), tone: 'pending' };
  }

  private isAppointmentRequest(description: string | null | undefined): boolean {
    return !!description && /^\[APPT\]/.test(description.trim());
  }

  private isFeedback(description: string | null | undefined): boolean {
    return !!description && /^\[FEEDBACK\]/.test(description.trim());
  }

  reportNewProblem() {
    this.router.navigateByUrl('/patient/problems/new');
  }
}
