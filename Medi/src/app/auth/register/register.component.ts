import { Component, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule, NgForm } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-register',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterModule],
  templateUrl: './register.component.html',
  styleUrls: ['./register.component.css']
})
export class RegisterComponent {
  name = ''; email = ''; password = ''; confirmPassword = '';
  role = ''; phone = ''; dateOfBirth = '';
  loading = false; error = ''; success = '';

  roles = ['Patient', 'Doctor', 'Nurse', 'Receptionist', 'ComplianceOfficer'];

  emailPattern    = '^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$';
  phonePattern    = '^[0-9]{10}$';
  passwordPattern = '(?=.*[A-Z])(?=.*\\d)(?=.*[@$!%*?&])[A-Za-z\\d@$!%*?&]{8,}';
  today = new Date().toISOString().split('T')[0];

  private authService = inject(AuthService);
  private router = inject(Router);

  submit(form: NgForm) {
    this.error = ''; this.success = '';

    const mismatch = this.password !== this.confirmPassword;
    if (form.invalid || mismatch) {
      Object.values(form.controls).forEach(c => c.markAsTouched());
      return;
    }

    this.loading = true;
    this.authService.register({
      name: this.name, email: this.email,
      password: this.password, confirmPassword: this.confirmPassword,
      role: this.role, dateOfBirth: this.dateOfBirth,
      phone: this.phone || undefined
    }).subscribe({
      next: res => {
        this.loading = false;
        if (res.success) {
          const isApproved = res.data?.user?.isApproved;
          if (isApproved) {
            this.success = 'Registration successful! Redirecting to login...';
            setTimeout(() => this.router.navigate(['/login'], {
              state: { info: 'Registration successful! You can now sign in.' }
            }), 2000);
          } else {
            this.router.navigate(['/login'], {
              state: { info: 'Registration successful! Your account is awaiting Admin approval before you can sign in.' }
            });
          }
        } else {
          this.error = res.message || 'Registration failed.';
        }
      },
      error: err => {
        this.loading = false;
        this.error = this.extractError(err, 'Registration failed. Please try again.');
      }
    });
  }

  private extractError(err: any, fallback: string): string {
    const e = err?.error;
    if (!e) return fallback;
    if (Array.isArray(e.errors) && e.errors.length) {
      return e.errors.map((x: any) => x.message ?? x).join(' ');
    }
    if (e.errors && typeof e.errors === 'object') {
      const msgs = ([] as string[]).concat(...Object.values(e.errors) as string[][]);
      if (msgs.length) return msgs.join(' ');
    }
    return e.message ?? e.title ?? fallback;
  }
}
