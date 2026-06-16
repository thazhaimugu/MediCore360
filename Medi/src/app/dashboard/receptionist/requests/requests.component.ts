import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { SharedModule } from '../../../shared/shared-module';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AppointmentService } from '../../../core/services/appointment.service';
import { AuthService } from '../../../core/services/auth.service';
import { PatientService } from '../../../core/services/patient.service';
import { RECEPTIONIST_NAV_ITEMS } from '../receptionist-nav';

interface RequestRow {
  patientRequestId: number;
  patientId: number;
  patientName: string;
  patientEmail: string;
  message: string;
  preferredDate: string;
  preferredTime: string;
  submittedAt: Date;
}

@Component({
  selector: 'app-receptionist-requests',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './requests.component.html',
  styleUrls: ['./requests.component.css'],
})
export class ReceptionistRequestsComponent implements OnInit {
  navItems = RECEPTIONIST_NAV_ITEMS;

  loading = false;
  successMsg = '';
  errorMsg = '';

  rows: RequestRow[] = [];

  private http = inject(HttpClient);
  private authService = inject(AuthService);
  private patientService = inject(PatientService);
  private appointments = inject(AppointmentService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.errorMsg = '';

    forkJoin({
      requests: this.http.get<any>('/api/patientrequests').pipe(catchError(() => of({ data: [] as any[] }))),
      users:    this.authService.getUserLookup().pipe(catchError(() => of({ data: [] as any[] }))),
      patients: this.patientService.searchPatients(1, 1000).pipe(catchError(() => of({ data: { items: [] as any[] } } as any))),
    }).subscribe({
      next: ({ requests, users, patients }) => {
        // Build a string-keyed record to avoid any number/string type-mismatch.
        // Structure: userId (string) → { name, email }
        const infoByUserId: Record<string, { name: string; email: string }> = {};

        // Step 1 — IAM baseline (always present for every registered user).
        const userList: any[] = Array.isArray(users?.data) ? users.data : [];
        for (const u of userList) {
          const key = String(u.userId);
          if (key && key !== 'undefined' && key !== 'null') {
            infoByUserId[key] = {
              name:  u.name?.trim()  || '',
              email: u.email?.trim() || '',
            };
          }
        }

        // Step 2 — Patient.API profile name overrides the IAM name when the patient
        // has filled in their proper medical name (may differ from the registration name).
        const patientList: any[] = Array.isArray(patients?.data?.items)
          ? patients.data.items
          : Array.isArray(patients?.data) ? patients.data : [];
        for (const p of patientList) {
          const key = String(p.userId);
          if (p.userId != null && key !== 'null' && p.name?.trim()) {
            if (infoByUserId[key]) {
              infoByUserId[key].name = p.name.trim();
            } else {
              infoByUserId[key] = { name: p.name.trim(), email: '' };
            }
          }
        }

        const list: any[] = requests?.data ?? [];
        this.rows = list
          .filter(r => this.isPending(r.status))
          .filter(r => !/^\[FEEDBACK\]/.test((r.problemDescription ?? '').trim()))
          .map(r => {
            const desc = this.stripMarker(r.problemDescription ?? '');
            const key  = String(r.patientId);
            const info = infoByUserId[key];
            return {
              patientRequestId: r.patientRequestId,
              patientId:        r.patientId,
              patientName:      info?.name  || `Patient #${r.patientId}`,
              patientEmail:     info?.email || '',
              message:          this.firstLine(desc) || '—',
              preferredDate:    this.matchHint(desc, /Preferred date:\s*([^·\n]+)/i),
              preferredTime:    this.matchHint(desc, /Preferred time:\s*([^·\n]+)/i),
              submittedAt:      new Date(r.createdAtUtc),
            } as RequestRow;
          })
          .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime());

        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load patient requests.';
        this.cdr.detectChanges();
      },
    });
  }

  book(r: RequestRow): void {
    this.router.navigate(['/receptionist/book-appointment'], {
      queryParams: { requestId: r.patientRequestId },
    });
  }

  markDone(r: RequestRow): void {
    if (!confirm(`Mark request #${r.patientRequestId} as handled?`)) return;
    this.http.put<any>(`/api/patientrequests/${r.patientRequestId}/cancel`, {
      notes: 'Marked as handled by receptionist.',
    }).subscribe({
      next: () => {
        this.successMsg = `Request #${r.patientRequestId} marked as handled.`;
        this.load();
        setTimeout(() => { this.successMsg = ''; this.cdr.detectChanges(); }, 3500);
      },
      error: (e: any) => {
        this.errorMsg = e?.error?.message ?? 'Failed to update request.';
      },
    });
  }

  private isPending(s: any): boolean {
    return s === 0 || s === '0' || s === 'Pending';
  }

  private firstLine(s: string | null | undefined): string {
    return s ? s.split('\n')[0].trim() : '';
  }

  private matchHint(text: string, re: RegExp): string {
    const m = text?.match(re);
    return m ? m[1].trim() : '';
  }

  private stripMarker(text: string): string {
    return text.replace(/^\[APPT\]\s*/, '');
  }
}
