import { ChangeDetectorRef, Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { SharedModule } from '../../shared/shared-module';
import { Router } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../core/services/auth.service';
import { UserResponse } from '../../core/models/auth.models';
import { AuditLogEntry, AuditLogService } from '../../core/services/audit-log.service';
import { AnalyticsService, DashboardMetrics } from '../../core/services/analytics.service';
import { COMPLIANCE_NAV_ITEMS } from './compliance-nav';

@Component({
  selector: 'app-compliance',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './compliance.component.html',
  styleUrls: ['./compliance.component.css'],
})
export class ComplianceComponent implements OnInit {
  navItems = COMPLIANCE_NAV_ITEMS;
  user: UserResponse | null = null;

  loading = false;
  errorMsg = '';

  totalEvents = 0;
  totalRevenue = 0;
  appointmentCompletion = 0;
  patientVolume = 0;

  recentAudit: AuditLogEntry[] = [];

  private auth = inject(AuthService);
  private auditLogs = inject(AuditLogService);
  private analytics = inject(AnalyticsService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.user = this.auth.getUser();
    this.load();
  }

  load(): void {
    this.loading = true;
    this.errorMsg = '';

    forkJoin({
      audit:   this.auditLogs.list(1, 100).pipe(catchError(() => of(null))),
      metrics: this.analytics.getDashboard().pipe(catchError(() => of(null))),
    }).subscribe({
      next: ({ audit, metrics }) => {
        const auditItems = audit?.data?.items ?? [];
        this.totalEvents = audit?.data?.totalCount ?? auditItems.length;
        this.recentAudit = auditItems.slice(0, 6);

        const m = metrics?.data as DashboardMetrics | undefined;
        this.patientVolume         = m?.patients?.totalPatients ?? 0;
        this.totalRevenue          = m?.revenue?.totalCollected ?? 0;
        this.appointmentCompletion = Math.round((m?.appointments?.completionRate ?? 0) * 100);

        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load compliance dashboard.';
        this.cdr.detectChanges();
      },
    });
  }

  go(route: string): void { this.router.navigateByUrl(route); }

  categoryPill(category: string): string {
    switch (category) {
      case 'User':        return 'pill-p';
      case 'Appointment': return 'pill-r';
      case 'Complaint':   return 'pill-a';
      case 'Record':      return 'pill-d';
      case 'Billing':     return 'pill-b';
      default:            return 'pill-x';
    }
  }
}
