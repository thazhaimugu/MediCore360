import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { NgForm } from '@angular/forms';
import { SharedModule } from '../../../shared/shared-module';
import {
  AppointmentService,
  PatientRequestResponse,
  PatientRequestStatus,
} from '../../../core/services/appointment.service';
import { PATIENT_NAV_ITEMS } from '../patient-nav';

const STATUS_MAP: Record<string, { label: string; tone: string; icon: string }> = {
  '0': { label: 'Pending',   tone: 'pending',   icon: 'bi-hourglass-split' },
  '1': { label: 'Assigned',  tone: 'assigned',  icon: 'bi-person-check' },
  '2': { label: 'Handled',   tone: 'handled',   icon: 'bi-check2-circle' },
  '3': { label: 'Cancelled', tone: 'cancelled', icon: 'bi-x-circle' },
  Pending:   { label: 'Pending',   tone: 'pending',   icon: 'bi-hourglass-split' },
  Assigned:  { label: 'Assigned',  tone: 'assigned',  icon: 'bi-person-check' },
  Completed: { label: 'Handled',   tone: 'handled',   icon: 'bi-check2-circle' },
  Cancelled: { label: 'Cancelled', tone: 'cancelled', icon: 'bi-x-circle' },
};

@Component({
  selector: 'app-patient-request-appointment',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './request-appointment.component.html',
  styleUrls: ['./request-appointment.component.css'],
})
export class RequestAppointmentComponent implements OnInit {
  navItems = PATIENT_NAV_ITEMS;
  unreadCount = 0;

  problem = '';
  preferredDate = '';
  preferredTime = '';

  readonly today = new Date().toISOString().substring(0, 10);

  submitting = false;
  loading = false;
  successMessage = '';
  errorMessage = '';

  pastRequests: PatientRequestResponse[] = [];

  private appointments = inject(AppointmentService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit() {
    this.loadPast();
  }

  loadPast() {
    this.loading = true;
    this.appointments.getMyPatientRequests().subscribe({
      next: res => {
        this.loading = false;
        this.pastRequests = (res?.data ?? []).sort(
          (a, b) => new Date(b.createdAtUtc).getTime() - new Date(a.createdAtUtc).getTime()
        );
        this.cdr.detectChanges();
      },
      error: () => { this.loading = false; this.cdr.detectChanges(); },
    });
  }

  submit(form: NgForm) {
    this.successMessage = '';
    this.errorMessage = '';
    if (form.invalid) {
      Object.values(form.controls).forEach(c => c.markAsTouched());
      return;
    }

    const hints: string[] = [];
    if (this.preferredDate) {
      const d = new Date(this.preferredDate + 'T00:00:00');
      const readable = d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
      hints.push(`Preferred date: ${readable}`);
    }
    if (this.preferredTime) {
      const [hh, mm] = this.preferredTime.split(':').map(Number);
      const suffix = hh >= 12 ? 'PM' : 'AM';
      const h12 = (hh % 12 || 12).toString().padStart(2, '0');
      hints.push(`Preferred time: ${h12}:${String(mm).padStart(2, '0')}${suffix}`);
    }
    const body = hints.length
      ? `${this.problem.trim()}\n\n${hints.join(' · ')}`
      : this.problem.trim();
    const problemDescription = `[APPT] ${body}`;

    this.submitting = true;
    this.appointments.createPatientRequest({ problemDescription }).subscribe({
      next: res => {
        this.submitting = false;
        if (res?.success) {
          this.successMessage = 'Your request has been sent to the receptionist.';
          this.problem = '';
          this.preferredDate = '';
          this.preferredTime = '';
          form.resetForm();
          this.loadPast();
        } else {
          this.errorMessage = res?.message ?? 'Could not send your request. Please try again.';
        }
        this.cdr.detectChanges();
      },
      error: err => {
        this.submitting = false;
        this.errorMessage = this.extractError(err, 'Could not send your request. Please try again.');
        this.cdr.detectChanges();
      },
    });
  }

  statusInfo(status: PatientRequestStatus | number | string) {
    return STATUS_MAP[String(status)] ?? { label: String(status), tone: 'pending', icon: 'bi-circle' };
  }

  shortMessage(text: string): string {
    if (!text) return '';
    return this.stripMarker(text).split('\n')[0];
  }

  private stripMarker(text: string): string {
    return text.replace(/^\[APPT\]\s*/, '');
  }

  preferredDateOf(text: string): string {
    const m = text?.match(/Preferred date:\s*([^·\n]+)/i);
    return m ? m[1].trim() : '';
  }

  preferredTimeOf(text: string): string {
    const m = text?.match(/Preferred time:\s*([^·\n]+)/i);
    return m ? m[1].trim() : '';
  }

  private extractError(err: any, fallback: string): string {
    const e = err?.error;
    if (!e) return fallback;
    if (Array.isArray(e.errors) && e.errors.length) {
      return e.errors.map((x: any) => x.message ?? x).join(' ');
    }
    if (e.errors && typeof e.errors === 'object') {
      const msgs = ([] as string[]).concat(...(Object.values(e.errors) as string[][]));
      if (msgs.length) return msgs.join(' ');
    }
    return e.message ?? e.title ?? fallback;
  }
}
