import { Component, inject } from '@angular/core';
import { NgForm } from '@angular/forms';
import { Router } from '@angular/router';
import { SharedModule } from '../../../../shared/shared-module';
import { AppointmentService } from '../../../../core/services/appointment.service';
import { PATIENT_NAV_ITEMS } from '../../patient-nav';

@Component({
  selector: 'app-patient-new-problem',
  standalone: true,
  imports: [SharedModule],
  templateUrl: './new-problem.component.html',
  styleUrls: ['./new-problem.component.css'],
})
export class NewProblemComponent {
  navItems = PATIENT_NAV_ITEMS;
  unreadCount = 0;

  mainProblem = '';
  additionalDetails = '';
  submitting = false;
  errorMessage = '';

  private appointments = inject(AppointmentService);
  private router = inject(Router);

  submit(form: NgForm) {
    this.errorMessage = '';
    if (form.invalid) {
      Object.values(form.controls).forEach(c => c.markAsTouched());
      return;
    }

    const main = this.mainProblem.trim();
    const extra = this.additionalDetails.trim();
    const problemDescription = extra ? `${main}\n\n${extra}` : main;

    this.submitting = true;
    this.appointments.createPatientRequest({ problemDescription }).subscribe({
      next: res => {
        this.submitting = false;
        if (res?.success) {
          this.router.navigateByUrl('/patient/problems');
        } else {
          this.errorMessage = res?.message ?? 'Could not submit your problem. Please try again.';
        }
      },
      error: err => {
        this.submitting = false;
        this.errorMessage = this.extractError(err, 'Could not submit your problem. Please try again.');
      },
    });
  }

  cancel() {
    this.router.navigateByUrl('/patient/problems');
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
