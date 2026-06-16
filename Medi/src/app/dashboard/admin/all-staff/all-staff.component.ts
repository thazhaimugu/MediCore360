import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { AuthService } from '../../../core/services/auth.service';
import { SharedModule } from '../../../shared/shared-module';
import { ADMIN_NAV_ITEMS } from '../admin-nav';

interface StaffRow {
  userId: number;
  name: string;
  email: string;
  role: string;
  roleName?: string;
  phone?: string | null;
  isApproved?: boolean;
  createdAt?: string | null;
}

@Component({
  selector: 'app-all-staff',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './all-staff.component.html',
})
export class AllStaffComponent implements OnInit {
  navItems = ADMIN_NAV_ITEMS;

  loading = false;
  successMsg = '';
  errorMsg = '';

  allRows: StaffRow[] = [];
  rows: StaffRow[] = [];

  page = 1;
  pageSize = 20;
  totalCount = 0;

  search = '';
  role = '';
  roles = ['Admin', 'Doctor', 'Nurse', 'Receptionist', 'ComplianceOfficer'];

  private auth = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.errorMsg = '';
    this.auth.getAllUsers(this.page, this.pageSize).subscribe({
      next: (res: any) => {
        const items: StaffRow[] = res?.data?.items ?? [];
        this.allRows = items.filter(u => this.roleOf(u) !== 'Patient');
        this.totalCount = res?.data?.totalCount ?? this.allRows.length;
        this.applyFilter();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load staff list.';
        this.cdr.detectChanges();
      },
    });
  }

  applyFilter(): void {
    const q = this.search.trim().toLowerCase();
    const r = this.role;
    this.rows = this.allRows.filter(u => {
      if (r && this.roleOf(u) !== r) return false;
      if (!q) return true;
      return (
        (u.name ?? '').toLowerCase().includes(q) ||
        (u.email ?? '').toLowerCase().includes(q) ||
        (u.roleName ?? u.role ?? '').toLowerCase().includes(q)
      );
    });
  }

  clearFilters(): void {
    this.search = '';
    this.role = '';
    this.applyFilter();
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

  deleteUser(u: StaffRow): void {
    if (!confirm(`Delete "${u.name}" permanently?`)) return;
    this.successMsg = '';
    this.errorMsg = '';
    this.auth.deleteUser(u.userId).subscribe({
      next: () => {
        this.successMsg = `${u.name} deleted.`;
        this.load();
      },
      error: (e: any) => {
        this.errorMsg = e?.error?.message ?? 'Failed to delete user.';
      },
    });
  }

  rolePill(role: string): string {
    const map: Record<string, string> = {
      Admin: 'pill-p', Doctor: 'pill-r', Nurse: 'pill-d',
      Patient: 'pill-b', Receptionist: 'pill-a', ComplianceOfficer: 'pill-x',
    };
    return map[role] ?? 'pill-x';
  }

  roleOf(u: StaffRow): string {
    return u.roleName ?? u.role ?? '';
  }

  trackById(_i: number, u: { userId: number }) { return u.userId; }
}
