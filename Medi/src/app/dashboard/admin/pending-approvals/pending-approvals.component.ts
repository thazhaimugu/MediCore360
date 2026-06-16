import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { SharedModule } from '../../../shared/shared-module';
import { ADMIN_NAV_ITEMS } from '../admin-nav';

interface PendingUserRow {
  userId: number;
  name: string;
  email: string;
  role: string;
  roleName?: string;
  phone?: string | null;
  createdAt?: string | null;
}

@Component({
  selector: 'app-pending-approvals',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pending-approvals.component.html',
})
export class PendingApprovalsComponent implements OnInit {
  navItems = ADMIN_NAV_ITEMS;

  loading = false;
  successMsg = '';
  errorMsg = '';
  rows: PendingUserRow[] = [];

  page = 1;
  pageSize = 20;
  totalCount = 0;

  private auth = inject(AuthService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.errorMsg = '';
    this.auth.getPendingUsers(this.page, this.pageSize).subscribe({
      next: (res: any) => {
        this.rows = res?.data?.items ?? [];
        this.totalCount = res?.data?.totalCount ?? this.rows.length;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load pending approvals.';
        this.cdr.detectChanges();
      },
    });
  }

  onPageChange(p: number): void {
    this.page = p;
    this.load();
  }

  onPageSizeChange(n: number): void {
    this.pageSize = n;
    this.page = 1;
    this.load();
  }

  approve(u: PendingUserRow): void {
    this.successMsg = '';
    this.errorMsg = '';
    this.auth.approveUser(u.userId).subscribe({
      next: () => {
        this.successMsg = `${u.name} approved successfully.`;
        this.load();
      },
      error: (e: any) => {
        this.errorMsg = e?.error?.message ?? 'Failed to approve.';
      },
    });
  }

  reject(u: PendingUserRow): void {
    if (!confirm(`Delete the registration request for "${u.name}"? This cannot be undone.`)) return;
    this.successMsg = '';
    this.errorMsg = '';
    this.auth.deleteUser(u.userId).subscribe({
      next: () => {
        this.successMsg = `Registration request for ${u.name} deleted.`;
        this.load();
      },
      error: (e: any) => {
        this.errorMsg = e?.error?.message ?? 'Failed to delete.';
      },
    });
  }

  backToDashboard(): void {
    this.router.navigateByUrl('/admin/dashboard');
  }

  rolePill(role: string): string {
    const map: Record<string, string> = {
      Admin: 'pill-p', Doctor: 'pill-r', Nurse: 'pill-d',
      Patient: 'pill-b', Receptionist: 'pill-a', ComplianceOfficer: 'pill-x',
    };
    return map[role] ?? 'pill-x';
  }

  initials(name: string): string {
    return (name ?? '').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase() || '?';
  }

  trackById(_i: number, u: { userId: number }) { return u.userId; }
}
