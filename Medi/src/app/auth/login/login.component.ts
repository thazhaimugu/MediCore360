import { ChangeDetectionStrategy, ChangeDetectorRef, Component, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterModule } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, RouterModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.css'],
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class LoginComponent {
  email = '';
  password = '';
  loading = false;
  error = '';
  info = '';

  private authService = inject(AuthService);
  private router = inject(Router);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);

  constructor() {
    const nav = this.router.getCurrentNavigation();
    this.info = nav?.extras?.state?.['info'] ?? '';

    if (this.route.snapshot.queryParamMap.get('sessionExpired') === '1') {
      this.error = 'Your session has expired. Please sign in again.';
    }

    if (this.authService.isLoggedIn()) {
      const roleRoutes: Record<string, string> = {
        admin:             '/admin/dashboard',
        patient:           '/patient/dashboard',
        receptionist:      '/receptionist/dashboard',
        complianceofficer: '/compliance/dashboard',
        doctor:            '/doctor/dashboard',
        nurse:             '/nurse/dashboard',
      };
      const role = this.authService.getRole().toLowerCase();
      this.router.navigate([roleRoutes[role] ?? '/admin/dashboard']);
    }
  }

  submit() {
    if (this.loading) return;
    this.error = '';
    this.info = '';
    if (!this.email || !this.password) { this.error = 'Please fill in all fields.'; return; }
    this.loading = true;
    this.authService.login({ email: this.email, password: this.password }).subscribe({
      next: res => {
        this.loading = false;
        if (res.success) {
          const roleRoutes: Record<string, string> = {
            admin:             '/admin/dashboard',
            patient:           '/patient/dashboard',
            receptionist:      '/receptionist/dashboard',
            complianceofficer: '/compliance/dashboard',
            doctor:            '/doctor/dashboard',
            nurse:             '/nurse/dashboard',
          };
          const role = (res.data?.user?.role ?? '').toLowerCase();
          this.router.navigate([roleRoutes[role] ?? '/admin/dashboard']);
        } else {
          this.error = res.message || 'Login failed.';
        }
        this.cdr.detectChanges();
      },
      error: err => {
        this.loading = false;
        this.error = err.error?.message || 'Invalid email or password.';
        this.cdr.detectChanges();
      }
    });
  }
}
