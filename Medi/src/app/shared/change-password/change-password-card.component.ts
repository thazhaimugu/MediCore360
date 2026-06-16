import { ChangeDetectionStrategy, ChangeDetectorRef, Component, Input, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { AuthService } from '../../core/services/auth.service';

/**
 * Theme accent for the card — picks a colour for the title icon, focus-ring,
 * and the submit-button gradient. One token per role keeps the change-password
 * UI visually consistent with the surrounding profile page.
 */
export type ChangePasswordAccent =
  | 'teal'    // receptionist, compliance, patient
  | 'purple'  // nurse
  | 'slate'   // admin
  | 'indigo'  // doctor
  ;

/**
 * Self-contained "Change Password" card. Drop it into any profile page:
 *   <app-change-password-card accent="teal"></app-change-password-card>
 *
 * Wraps:
 *   - the form (current / new / confirm with eye-toggles)
 *   - client-side validation (match check, reuse check, strong-password regex)
 *   - the POST /api/auth/change-password call (via AuthService)
 *   - success / error alerts
 *
 * Re-used by every staff/patient profile page so this code only lives here.
 */
@Component({
  selector: 'app-change-password-card',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './change-password-card.component.html',
  styleUrls: ['./change-password-card.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangePasswordCardComponent {
  /** Picks the colour theme — defaults to teal to match the rest of the app. */
  @Input() accent: ChangePasswordAccent = 'teal';
  /** Override the section title if a host page wants something different. */
  @Input() title = 'Change Password';

  currentPassword = '';
  newPassword = '';
  confirmPassword = '';

  showCurrent = false;
  showNew = false;
  showConfirm = false;

  saving = false;
  successMsg = '';
  errorMsg = '';
  fieldErrors: Record<string, string> = {};

  private auth = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  toggle(field: 'current' | 'new' | 'confirm'): void {
    if (field === 'current') this.showCurrent = !this.showCurrent;
    if (field === 'new')     this.showNew = !this.showNew;
    if (field === 'confirm') this.showConfirm = !this.showConfirm;
  }

  submit(form: NgForm): void {
    this.successMsg = '';
    this.errorMsg = '';
    this.fieldErrors = {};

    if (form.invalid) {
      Object.values(form.controls).forEach(c => c.markAsTouched());
      return;
    }
    if (this.newPassword !== this.confirmPassword) {
      this.fieldErrors['confirmPassword'] = 'Passwords do not match.';
      return;
    }
    if (this.newPassword === this.currentPassword) {
      this.fieldErrors['newPassword'] = 'New password must be different from the current password.';
      return;
    }

    this.saving = true;
    this.auth.changePassword({
      currentPassword: this.currentPassword,
      newPassword: this.newPassword,
      confirmPassword: this.confirmPassword,
    }).subscribe({
      next: res => {
        this.saving = false;
        if (res?.success) {
          this.successMsg = 'Password changed successfully.';
          this.currentPassword = '';
          this.newPassword = '';
          this.confirmPassword = '';
          form.resetForm();
        } else {
          this.errorMsg = res?.message ?? 'Could not change your password.';
        }
        this.cdr.detectChanges();
      },
      error: err => {
        this.saving = false;
        this.errorMsg = this.extractError(err, 'Could not change your password.');
        this.cdr.detectChanges();
      },
    });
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
