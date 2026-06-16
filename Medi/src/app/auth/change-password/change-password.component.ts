import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject } from '@angular/core';
import { CommonModule, Location } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-change-password-page',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './change-password.component.html',
  styleUrls: ['./change-password.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class ChangePasswordPageComponent {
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
  private router = inject(Router);
  private location = inject(Location);
  private cdr = inject(ChangeDetectorRef);

  toggle(field: 'current' | 'new' | 'confirm'): void {
    if (field === 'current') this.showCurrent = !this.showCurrent;
    if (field === 'new')     this.showNew = !this.showNew;
    if (field === 'confirm') this.showConfirm = !this.showConfirm;
  }

  back(): void {
    // Prefer the browser back stack so users return to whatever profile sent
    // them here; if there's nothing to go back to, fall through to login.
    if (window.history.length > 1) this.location.back();
    else this.router.navigateByUrl('/login');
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
