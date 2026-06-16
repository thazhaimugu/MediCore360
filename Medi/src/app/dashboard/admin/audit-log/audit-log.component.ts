import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { AuditLogEntry, AuditLogService } from '../../../core/services/audit-log.service';
import { SharedModule } from '../../../shared/shared-module';
import { ADMIN_NAV_ITEMS } from '../admin-nav';

@Component({
  selector: 'app-audit-log',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './audit-log.component.html',
  styleUrls: ['./audit-log.component.css'],
})
export class AuditLogComponent implements OnInit {
  navItems = ADMIN_NAV_ITEMS;

  loading = false;
  errorMsg = '';
  entries: AuditLogEntry[] = [];

  page = 1;
  pageSize = 20;
  totalCount = 0;

  category = '';

  readonly categories = ['', 'User', 'Appointment', 'Complaint', 'Record', 'Billing', 'Notification'];

  private auditLogs = inject(AuditLogService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.errorMsg = '';

    this.auditLogs.list(this.page, this.pageSize, this.category || undefined).subscribe({
      next: res => {
        this.entries = res?.data?.items ?? [];
        this.totalCount = res?.data?.totalCount ?? this.entries.length;
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load audit log.';
        this.cdr.detectChanges();
      },
    });
  }

  onCategoryChange(value: string): void {
    this.category = value;
    this.page = 1;
    this.load();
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

  pillClass(category: string): string {
    switch (category) {
      case 'User':         return 'pill-p';
      case 'Appointment':  return 'pill-r';
      case 'Complaint':    return 'pill-a';
      case 'Record':       return 'pill-d';
      case 'Billing':      return 'pill-b';
      case 'Notification': return 'pill-x';
      default:             return 'pill-x';
    }
  }

  trackById(_i: number, e: { id: number }) { return e.id; }
}
