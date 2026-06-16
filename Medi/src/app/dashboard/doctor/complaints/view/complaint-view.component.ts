import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { NgForm } from '@angular/forms';
import { SharedModule } from '../../../../shared/shared-module';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AppointmentService, PatientRequestResponse } from '../../../../core/services/appointment.service';
import { LookupCacheService } from '../../../../core/services/lookup-cache.service';
import { PatientProfile } from '../../../../core/services/patient.service';
import { DOCTOR_NAV_ITEMS } from '../../doctor-nav';

type StatusChoice = 'Reviewed' | 'Resolved';

@Component({
  selector: 'app-doctor-complaint-view',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './complaint-view.component.html',
  styleUrls: ['./complaint-view.component.css'],
})
export class DoctorComplaintViewComponent implements OnInit {
  navItems = DOCTOR_NAV_ITEMS;

  loading = false;
  submitting = false;
  errorMsg = '';
  successMsg = '';

  complaintId = 0;
  request: PatientRequestResponse | null = null;
  patientName = '';

  problemTitle = '';
  problemDetails = '';
  previousResponse = '';
  submittedAt: Date | null = null;
  statusLabel: 'Pending' | 'Reviewed' | 'Resolved' | 'Cancelled' = 'Pending';
  statusTone: 'pending' | 'progress' | 'resolved' | 'cancelled' = 'pending';

  response = '';
  status: StatusChoice = 'Resolved';

  private appointments = inject(AppointmentService);
  private lookup = inject(LookupCacheService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.complaintId = Number(this.route.snapshot.paramMap.get('id') ?? 0);
    if (!this.complaintId) {
      this.router.navigateByUrl('/doctor/complaints');
      return;
    }
    this.load();
  }

  load(): void {
    this.loading = true;
    this.errorMsg = '';

    // Fetch the complaint + patient list IN PARALLEL — the page used to wait
    // for getPatientRequestById to finish, THEN start a second 500-row patient
    // download just to resolve the name. That serial chain is what made
    // "Loading complaint..." sit there for so long. Now they run together and
    // the patient list itself is a 5-min cache hit on revisits.
    forkJoin({
      request:  this.appointments.getPatientRequestById(this.complaintId).pipe(catchError(() => of(null as any))),
      patients: this.lookup.patientsFull$().pipe(catchError(() => of([] as PatientProfile[]))),
    }).subscribe({
      next: ({ request, patients }) => {
        const r: PatientRequestResponse | undefined = request?.data;
        if (!r) {
          this.loading = false;
          this.errorMsg = 'Complaint not found.';
          // Without this, the "Loading complaint..." placeholder doesn't
          // disappear until the user clicks somewhere — Angular's change
          // detector isn't woken by the HTTP completion in this view.
          this.cdr.detectChanges();
          return;
        }
        this.request = r;
        this.hydrate(r);
        this.patientName = this.resolvePatientName(patients, r.patientId);
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Could not load this complaint.';
        this.cdr.detectChanges();
      },
    });
  }

  private hydrate(r: PatientRequestResponse): void {
    const desc = (r.problemDescription ?? '').trim();
    const [title, ...rest] = desc.split('\n');
    this.problemTitle = title || '—';
    this.problemDetails = rest.join('\n').trim();
    this.previousResponse = (r.doctorNotes ?? '').trim();
    this.submittedAt = new Date(r.createdAtUtc);
    this.statusLabel = this.toStatusLabel(r.status);
    this.statusTone = this.toStatusTone(this.statusLabel);
    this.status = this.statusLabel === 'Resolved' ? 'Resolved' : 'Reviewed';
  }

  /** PatientRequests stores the patient's IAM userId in `patientId`, but some legacy
   *  rows carry the Patient.API patientID — accept either so the name resolves. */
  private resolvePatientName(items: PatientProfile[], iamUserId: number): string {
    const byUserId = items.find(x => x.userId    === iamUserId);
    const byPtId   = items.find(x => x.patientID === iamUserId);
    return byUserId?.name ?? byPtId?.name ?? `Patient #${iamUserId}`;
  }

  submit(form: NgForm): void {
    this.errorMsg = ''; this.successMsg = '';
    if (form.invalid) { Object.values(form.controls).forEach(c => c.markAsTouched()); return; }
    this.submitting = true;
    this.appointments.respondToComplaint(this.complaintId, {
      doctorNotes: this.response.trim(),
      markAsCompleted: this.status === 'Resolved',
    }).subscribe({
      next: res => {
        this.submitting = false;
        if (res?.success !== false) {
          this.successMsg = 'Response sent to the patient.';
          this.response = '';
          this.cdr.detectChanges();
          this.load();
        } else {
          this.errorMsg = res?.message ?? 'Could not send response.';
          this.cdr.detectChanges();
        }
      },
      error: err => {
        this.submitting = false;
        this.errorMsg = this.extractError(err, 'Could not send response.');
        this.cdr.detectChanges();
      },
    });
  }

  back(): void { this.router.navigateByUrl('/doctor/complaints'); }

  private toStatusLabel(s: any): 'Pending' | 'Reviewed' | 'Resolved' | 'Cancelled' {
    const m: Record<string, 'Pending' | 'Reviewed' | 'Resolved' | 'Cancelled'> = {
      '0': 'Pending', '1': 'Reviewed', '2': 'Resolved', '3': 'Cancelled',
      Pending: 'Pending', Assigned: 'Reviewed', Completed: 'Resolved', Cancelled: 'Cancelled',
    };
    return m[String(s)] ?? 'Pending';
  }

  private toStatusTone(label: 'Pending' | 'Reviewed' | 'Resolved' | 'Cancelled'): typeof this.statusTone {
    switch (label) {
      case 'Pending':   return 'pending';
      case 'Reviewed':  return 'progress';
      case 'Resolved':  return 'resolved';
      case 'Cancelled': return 'cancelled';
    }
  }

  private extractError(err: any, fallback: string): string {
    const e = err?.error;
    if (!e) return fallback;
    if (Array.isArray(e.errors) && e.errors.length) return e.errors.map((x: any) => x.message ?? x).join(' ');
    if (e.errors && typeof e.errors === 'object') {
      const msgs = ([] as string[]).concat(...(Object.values(e.errors) as string[][]));
      if (msgs.length) return msgs.join(' ');
    }
    return e.message ?? e.title ?? fallback;
  }
}
