import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../core/services/auth.service';
import { SharedModule } from '../../shared/shared-module';
import { ADMIN_NAV_ITEMS } from './admin-nav';

interface PendingUser {
  userId: number;
  name: string;
  email: string;
  role: string;
}

@Component({
  selector: 'app-admin',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './admin.component.html'
})
export class AdminComponent implements OnInit {
  navItems = ADMIN_NAV_ITEMS;

  loading = false;
  errorMsg = '';
  approveMsg = '';

  pendingApprovals = 0;
  doctorCount = 0;
  nurseCount = 0;
  receptionistCount = 0;

  pendingUsers: PendingUser[] = [];

  private auth = inject(AuthService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void { this.loadDashboard(); }

  loadDashboard(): void {
    this.loading = true;
    this.errorMsg = '';
    this.approveMsg = '';

    const emptyPaged = { data: { items: [] as any[], totalCount: 0 } };

    forkJoin({
      users:   this.auth.getAllUsers(1, 200).pipe(catchError(() => of(emptyPaged))),
      pending: this.auth.getPendingUsers(1, 50).pipe(catchError(() => of(emptyPaged))),
    }).subscribe({
      next: ({ users, pending }) => {
        const usersList: any[] = users?.data?.items ?? [];
        this.doctorCount       = usersList.filter(u => this.roleOf(u) === 'Doctor').length;
        this.nurseCount        = usersList.filter(u => this.roleOf(u) === 'Nurse').length;
        this.receptionistCount = usersList.filter(u => this.roleOf(u) === 'Receptionist').length;

        const pendingList: any[] = pending?.data?.items ?? [];
        this.pendingApprovals = pending?.data?.totalCount ?? pendingList.length;
        this.pendingUsers = pendingList.slice(0, 8).map(u => ({
          userId: u.userId,
          name:   u.name ?? '—',
          email:  u.email ?? '—',
          role:   this.roleOf(u),
        }));

        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load dashboard data. Please refresh.';
        this.cdr.detectChanges();
      },
    });
  }

  approve(user: PendingUser): void {
    this.approveMsg = '';
    this.auth.approveUser(user.userId).subscribe({
      next: () => {
        this.approveMsg = `✓ ${user.name} approved.`;
        this.loadDashboard();
      },
      error: (e: any) => {
        this.approveMsg = '✗ ' + (e?.error?.message ?? 'Failed to approve.');
        this.cdr.detectChanges();
      },
    });
  }

  deleteRequest(user: PendingUser): void {
    if (!confirm(`Delete the registration request for "${user.name}"? This cannot be undone.`)) return;
    this.approveMsg = '';
    this.auth.deleteUser(user.userId).subscribe({
      next: () => {
        this.approveMsg = `✓ Registration request for ${user.name} deleted.`;
        this.loadDashboard();
      },
      error: (e: any) => {
        this.approveMsg = '✗ ' + (e?.error?.message ?? 'Failed to delete.');
        this.cdr.detectChanges();
      },
    });
  }

  go(path: string): void { this.router.navigateByUrl(path); }

  private roleOf(u: any): string { return u?.roleName ?? u?.role ?? ''; }

  rolePill(role: string): string {
    const m: Record<string, string> = {
      Doctor: 'pill-b', Nurse: 'pill-r', Receptionist: 'pill-a',
      ComplianceOfficer: 'pill-p', Admin: 'pill-x',
    };
    return m[role] ?? 'pill-x';
  }
}
