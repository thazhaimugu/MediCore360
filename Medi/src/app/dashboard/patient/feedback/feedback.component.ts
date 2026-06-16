import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { NgForm } from '@angular/forms';
import { SharedModule } from '../../../shared/shared-module';
import {
  AppointmentService,
  PatientRequestResponse,
  PatientRequestStatus,
} from '../../../core/services/appointment.service';
import { PATIENT_NAV_ITEMS } from '../patient-nav';

const FEEDBACK_MARKER = '[FEEDBACK]';

const STATUS_MAP: Record<string, { label: string; tone: string; icon: string }> = {
  '0': { label: 'Submitted',         tone: 'pending',   icon: 'bi-hourglass-split' },
  '1': { label: 'Under Review',      tone: 'progress',  icon: 'bi-eye' },
  '2': { label: 'Reviewed',          tone: 'resolved',  icon: 'bi-check2-circle' },
  '3': { label: 'Closed',            tone: 'cancelled', icon: 'bi-x-circle' },
  Pending:   { label: 'Submitted',    tone: 'pending',   icon: 'bi-hourglass-split' },
  Assigned:  { label: 'Under Review', tone: 'progress',  icon: 'bi-eye' },
  Completed: { label: 'Reviewed',     tone: 'resolved',  icon: 'bi-check2-circle' },
  Cancelled: { label: 'Closed',       tone: 'cancelled', icon: 'bi-x-circle' },
};

@Component({
  selector: 'app-patient-feedback',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './feedback.component.html',
  styleUrls: ['./feedback.component.css'],
})
export class PatientFeedbackComponent implements OnInit {
  navItems = PATIENT_NAV_ITEMS;
  unreadCount = 0;

  category: FeedbackCategory = 'ServiceQuality';
  rating = 0;
  message = '';

  readonly categories: { key: FeedbackCategory; label: string; icon: string }[] = [
    { key: 'Doctor',         label: 'Doctor',           icon: 'bi-person-badge' },
    { key: 'Receptionist',   label: 'Receptionist',     icon: 'bi-headset' },
    { key: 'ServiceQuality', label: 'Service Quality',  icon: 'bi-stars' },
    { key: 'Facilities',     label: 'Facilities',       icon: 'bi-building' },
    { key: 'Billing',        label: 'Billing',          icon: 'bi-credit-card' },
    { key: 'Other',          label: 'Other',            icon: 'bi-three-dots' },
  ];

  submitting = false;
  loading = false;
  successMessage = '';
  errorMessage = '';

  hoverRating = 0;

  pastFeedback: PatientRequestResponse[] = [];

  private appointments = inject(AppointmentService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.loadPast();
  }

  loadPast(): void {
    this.loading = true;
    this.appointments.getMyPatientRequests().subscribe({
      next: res => {
        this.loading = false;
        const list = (res?.data ?? []).filter(r => this.isFeedback(r.problemDescription));
        this.pastFeedback = list.sort(
          (a, b) => new Date(b.createdAtUtc).getTime() - new Date(a.createdAtUtc).getTime()
        );
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  setRating(n: number): void { this.rating = n; }

  private isFeedback(text: string | null | undefined): boolean {
    return !!text && /^\[FEEDBACK\]/.test(text.trim());
  }

  submit(form: NgForm): void {
    this.successMessage = '';
    this.errorMessage = '';
    if (form.invalid) {
      Object.values(form.controls).forEach(c => c.markAsTouched());
      return;
    }
    if (this.rating < 1) {
      this.errorMessage = 'Please pick a star rating before submitting.';
      return;
    }

    const body =
      `Category: ${this.category} · Rating: ${this.rating}/5\n\n${this.message.trim()}`;
    const problemDescription = `${FEEDBACK_MARKER} ${body}`;

    this.submitting = true;
    this.appointments.createPatientRequest({
      problemDescription,
      preferredSpecialization: this.categoryLabel(this.category),
    }).subscribe({
      next: res => {
        this.submitting = false;
        if (res?.success) {
          this.successMessage = 'Thank you — your feedback has been sent to the compliance team.';
          this.message = '';
          this.rating = 0;
          this.category = 'ServiceQuality';
          form.resetForm({ category: 'ServiceQuality', rating: 0 });
          this.loadPast();
        } else {
          this.errorMessage = res?.message ?? 'Could not send your feedback. Please try again.';
        }
        this.cdr.detectChanges();
      },
      error: err => {
        this.submitting = false;
        this.errorMessage = this.extractError(err, 'Could not send your feedback. Please try again.');
        this.cdr.detectChanges();
      },
    });
  }

  statusInfo(status: PatientRequestStatus | number | string) {
    return STATUS_MAP[String(status)] ?? { label: String(status), tone: 'pending', icon: 'bi-circle' };
  }

  shortMessage(text: string): string {
    const stripped = (text ?? '').replace(/^\[FEEDBACK\]\s*/, '').trim();
    const lines = stripped.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length <= 1) return stripped;
    return lines.slice(1).join(' ');
  }

  ratingOf(text: string): number {
    const m = text?.match(/Rating:\s*(\d)\/5/i);
    return m ? Math.min(5, Math.max(0, parseInt(m[1], 10))) : 0;
  }

  starsArray(n: number): number[] {
    const safe = Math.max(0, Math.min(5, Math.floor(n)));
    return Array.from({ length: safe }, (_, i) => i + 1);
  }

  categoryOf(text: string): string {
    const m = text?.match(/Category:\s*([A-Za-z]+)/);
    return m ? this.categoryLabel(m[1] as FeedbackCategory) : '';
  }

  private categoryLabel(key: FeedbackCategory): string {
    return this.categories.find(c => c.key === key)?.label ?? String(key);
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

type FeedbackCategory =
  | 'Doctor'
  | 'Receptionist'
  | 'ServiceQuality'
  | 'Facilities'
  | 'Billing'
  | 'Other';
