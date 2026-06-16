import { ChangeDetectorRef, Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { SharedModule } from '../../shared/shared-module';
import { HttpClient } from '@angular/common/http';
import { ActivatedRoute } from '@angular/router';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AuthService } from '../../core/services/auth.service';
import { PatientService } from '../../core/services/patient.service';
import {
  AnalyticsService,
  AppointmentMetrics,
  DashboardMetrics,
  PatientVolume,
  PrescriptionMetrics,
  Revenue,
} from '../../core/services/analytics.service';
import { NavItem } from '../../shared/layout/layout.component';
import { ADMIN_NAV_ITEMS } from '../admin/admin-nav';
import { COMPLIANCE_NAV_ITEMS } from '../compliance/compliance-nav';

interface GenderBucket { label: string; count: number; pct: number; }
interface ComplaintBucket { label: string; count: number; pct: number; }
interface BloodBucket { group: string; count: number; }
interface StaffCounts { doctors: number; nurses: number; receptionists: number; total: number; }
interface Segment { label: string; count: number; pct: number; color: string; }

@Component({
  selector: 'app-analytics-page',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './analytics-page.component.html',
  styleUrls: ['./analytics-page.component.css'],
})
export class AnalyticsPageComponent implements OnInit {
  navItems: NavItem[] = ADMIN_NAV_ITEMS;
  roleLabel = 'Overview';
  profileRoute: string | null = null;

  loading = false;
  errorMsg = '';
  analyticsWarning = '';

  range: '7d' | '30d' | '90d' | 'all' = '30d';

  totalPatients = 0;
  totalRecords = 0;
  totalComplaints = 0;
  resolvedComplaints = 0;
  genderBuckets: GenderBucket[] = [];
  complaintBuckets: ComplaintBucket[] = [];
  bloodBuckets: BloodBucket[] = [];
  staff: StaffCounts = { doctors: 0, nurses: 0, receptionists: 0, total: 0 };

  patientVolume: PatientVolume | null = null;
  revenue: Revenue | null = null;
  appointments: AppointmentMetrics | null = null;
  prescriptions: PrescriptionMetrics | null = null;

  private auth = inject(AuthService);
  private patients = inject(PatientService);
  private analytics = inject(AnalyticsService);
  private http = inject(HttpClient);
  private route = inject(ActivatedRoute);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    const nav = this.route.snapshot.data['nav'];
    if (nav === 'compliance') {
      this.navItems = COMPLIANCE_NAV_ITEMS;
      this.roleLabel = 'Compliance Officer';
      this.profileRoute = '/compliance/profile';
    } else {
      this.navItems = ADMIN_NAV_ITEMS;
      this.roleLabel = 'Administrator';
      this.profileRoute = '/admin/profile';
    }
    this.load();
  }

  setRange(r: '7d' | '30d' | '90d' | 'all'): void {
    this.range = r;
    this.load();
  }

  load(): void {
    this.loading = true;
    this.errorMsg = '';
    this.analyticsWarning = '';

    const { from, to } = this.windowDates();

    let analyticsFailureReason = '';

    forkJoin({
      patients:   this.patients.searchPatients(1, 500).pipe(catchError(() => of({ data: { items: [] as any[], totalCount: 0 } } as any))),
      records:    this.patients.getAllRecords().pipe(catchError(() => of({ data: [] as any[] } as any))),
      complaints: this.http.get<any>('/api/patientrequests').pipe(catchError(() => of({ data: [] as any[] }))),
      staff:      this.auth.getStaffCounts().pipe(catchError(() => of({ data: { doctors: 0, nurses: 0, receptionists: 0, total: 0 } } as any))),
      dashboard:  this.analytics.getDashboard(from, to).pipe(catchError((err: any) => {
        analyticsFailureReason = this.describeAnalyticsError(err);
        return of(null);
      })),
    }).subscribe({
      next: ({ patients, records, complaints, staff, dashboard }) => {
        const patientList: any[]   = patients?.data?.items ?? [];
        const recordList: any[]    = records?.data ?? [];
        const complaintList: any[] = complaints?.data ?? [];

        this.totalPatients = patients?.data?.totalCount ?? patientList.length;
        this.totalRecords  = recordList.length;
        this.totalComplaints = complaintList.length;
        this.resolvedComplaints = complaintList.filter(c => this.isResolved(c.status)).length;

        this.genderBuckets    = this.bucketGender(patientList);
        this.complaintBuckets = this.bucketComplaints(complaintList);
        this.bloodBuckets     = this.bucketBloodGroups(patientList);

        const s = staff?.data ?? {};
        this.staff = {
          doctors:       s.doctors       ?? 0,
          nurses:        s.nurses        ?? 0,
          receptionists: s.receptionists ?? 0,
          total:         s.total ?? ((s.doctors ?? 0) + (s.nurses ?? 0) + (s.receptionists ?? 0)),
        };

        const d = dashboard?.data as DashboardMetrics | undefined;
        this.patientVolume = d?.patients      ?? null;
        this.revenue       = d?.revenue       ?? null;
        this.appointments  = d?.appointments  ?? null;
        this.prescriptions = d?.prescriptions ?? null;

        if (analyticsFailureReason) {
          this.analyticsWarning = analyticsFailureReason;
        }

        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load analytics.';
        this.cdr.detectChanges();
      },
    });
  }

  resolutionRate(): number {
    if (this.totalComplaints === 0) return 0;
    return Math.round((this.resolvedComplaints / this.totalComplaints) * 100);
  }

  collectionPct(): number {
    const r = this.revenue;
    if (!r || !r.totalBilled) return 0;
    return Math.round((r.totalCollected / r.totalBilled) * 100);
  }

  appointmentSegments(): Segment[] {
    const a = this.appointments;
    if (!a || !a.totalAppointments) return [];
    const total = a.totalAppointments;
    return [
      { label: 'Completed', count: a.completed, pct: (a.completed / total) * 100, color: '#16a34a' },
      { label: 'Scheduled', count: a.scheduled, pct: (a.scheduled / total) * 100, color: '#0f766e' },
      { label: 'Confirmed', count: a.confirmed, pct: (a.confirmed / total) * 100, color: '#1d4ed8' },
      { label: 'Cancelled', count: a.cancelled, pct: (a.cancelled / total) * 100, color: '#dc2626' },
      { label: 'No-show',   count: a.noShow,    pct: (a.noShow / total) * 100,    color: '#854d0e' },
    ].filter(s => s.count > 0);
  }

  rxSegments(): Segment[] {
    const p = this.prescriptions;
    if (!p || !p.totalIssued) return [];
    const total = p.totalIssued;
    return [
      { label: 'Active',    count: p.active,    pct: (p.active / total) * 100,    color: '#16a34a' },
      { label: 'Renewed',   count: p.renewed,   pct: (p.renewed / total) * 100,   color: '#0f766e' },
      { label: 'Cancelled', count: p.cancelled, pct: (p.cancelled / total) * 100, color: '#dc2626' },
    ].filter(s => s.count > 0);
  }

  private bucketGender(patients: any[]): GenderBucket[] {
    const total = patients.length || 1;
    let male = 0, female = 0, other = 0;
    for (const p of patients) {
      const g = (p?.gender ?? '').toString().toLowerCase();
      if (g === 'male' || g === 'm') male++;
      else if (g === 'female' || g === 'f') female++;
      else other++;
    }
    return [
      { label: 'Male',                  count: male,   pct: (male / total) * 100 },
      { label: 'Female',                count: female, pct: (female / total) * 100 },
      { label: 'Other / Not Specified', count: other,  pct: (other / total) * 100 },
    ];
  }

  private bucketComplaints(list: any[]): ComplaintBucket[] {
    const total = list.length || 1;
    const active   = list.filter(c => this.statusLabel(c.status) === 'Pending').length;
    const reviewed = list.filter(c => this.statusLabel(c.status) === 'Reviewed').length;
    const closed   = list.filter(c => this.statusLabel(c.status) === 'Resolved' || this.statusLabel(c.status) === 'Cancelled').length;
    return [
      { label: 'Active',   count: active,   pct: (active / total) * 100 },
      { label: 'Reviewed', count: reviewed, pct: (reviewed / total) * 100 },
      { label: 'Closed',   count: closed,   pct: (closed / total) * 100 },
    ];
  }

  private bucketBloodGroups(patients: any[]): BloodBucket[] {
    const map = new Map<string, number>();
    for (const p of patients) {
      const bg = (p?.bloodGroup ?? '').toString().trim();
      if (!bg) continue;
      map.set(bg, (map.get(bg) ?? 0) + 1);
    }
    const order = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
    const buckets: BloodBucket[] = [];
    for (const g of order) if (map.has(g)) buckets.push({ group: g, count: map.get(g)! });
    for (const [g, count] of map.entries()) if (!order.includes(g)) buckets.push({ group: g, count });
    return buckets;
  }

  private isResolved(s: any): boolean {
    const label = this.statusLabel(s);
    return label === 'Resolved' || label === 'Reviewed';
  }

  statusLabel(s: any): string {
    const m: Record<string, string> = {
      '0': 'Pending', '1': 'Reviewed', '2': 'Resolved', '3': 'Cancelled',
      Pending: 'Pending', Assigned: 'Reviewed', Completed: 'Resolved', Cancelled: 'Cancelled',
    };
    return m[String(s)] ?? String(s);
  }

  private describeAnalyticsError(err: any): string {
    const status = err?.status;
    if (status === 0)   return 'Analytics service is unreachable. Start Analytics.API and reload.';
    if (status === 401) return 'Analytics service rejected the request (session expired). Please sign in again.';
    if (status === 403) return 'Your role is not allowed to view analytics.';
    if (status === 404) return 'Analytics endpoint not found. Check that Analytics.API is running and exposed via the gateway.';
    if (status >= 500)  return `Analytics service returned an error (${status}). Check the Analytics.API logs.`;
    return `Could not load analytics (HTTP ${status ?? '?'}). Revenue / appointment / prescription totals may be wrong.`;
  }

  private windowDates(): { from?: Date; to?: Date } {
    if (this.range === 'all') return {};
    const days = this.range === '7d' ? 7 : this.range === '30d' ? 30 : 90;
    const to = new Date();
    const from = new Date();
    from.setDate(from.getDate() - days);
    return { from, to };
  }
}
