import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { PatientService } from '../../../core/services/patient.service';
import { SharedModule } from '../../../shared/shared-module';
import { ADMIN_NAV_ITEMS } from '../admin-nav';

type ComplaintFilter = 'all' | 'unread' | 'active' | 'reviewed' | 'closed';

interface ComplaintRow {
  patientRequestId: number;
  patientId: number;
  patientName: string;
  description: string;
  submittedAt: Date;
  statusRaw: string | number;
  statusLabel: string;
  statusClass: string;
  readLabel: string;
  responderName: string;
}

@Component({
  selector: 'app-all-complaints',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './all-complaints.component.html',
})
export class AllComplaintsComponent implements OnInit {
  navItems = ADMIN_NAV_ITEMS;

  loading = false;
  errorMsg = '';

  allRows: ComplaintRow[] = [];
  rows: ComplaintRow[] = [];

  search = '';
  activeFilter: ComplaintFilter = 'all';
  filters: { key: ComplaintFilter; label: string }[] = [
    { key: 'all',      label: 'All' },
    { key: 'unread',   label: 'Unread' },
    { key: 'active',   label: 'Active' },
    { key: 'reviewed', label: 'Reviewed' },
    { key: 'closed',   label: 'Closed' },
  ];

  private http = inject(HttpClient);
  private patientService = inject(PatientService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.errorMsg = '';

    forkJoin({
      complaints: this.http.get<any>('/api/patientrequests').pipe(catchError(() => of({ data: [] as any[] }))),
      patients:   this.patientService.searchPatients(1, 500).pipe(catchError(() => of({ data: { items: [] as any[], totalCount: 0 } } as any))),
      doctors:    this.http.get<any>('/api/doctorprofiles').pipe(catchError(() => of({ data: [] as any[] }))),
    }).subscribe({
      next: ({ complaints, patients, doctors }) => {
        const patientNameById = new Map<number, string>();
        for (const p of patients?.data?.items ?? []) patientNameById.set(p.patientID, p.name);

        const doctorNameById = new Map<number, string>();
        for (const d of doctors?.data ?? []) doctorNameById.set(d.doctorId, d.name);

        const list: any[] = complaints?.data ?? [];
        this.allRows = list
          .map(r => {
            const desc = (r.problemDescription ?? '').trim();
            const [title] = desc.split('\n');
            return {
              patientRequestId: r.patientRequestId,
              patientId: r.patientId,
              patientName: patientNameById.get(r.patientId) ?? '—',
              description: title || '—',
              submittedAt: new Date(r.createdAtUtc),
              statusRaw: r.status,
              statusLabel: this.statusLabel(r.status),
              statusClass: this.statusClass(r.status),
              readLabel: this.isUnread(r.status) ? 'Unread' : 'Read',
              responderName: r.assignedDoctorId ? (doctorNameById.get(r.assignedDoctorId) ?? '—') : '—',
            } as ComplaintRow;
          })
          .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime());

        this.applyFilter();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load complaints.';
        this.cdr.detectChanges();
      },
    });
  }

  setFilter(f: ComplaintFilter): void {
    this.activeFilter = f;
    this.applyFilter();
  }

  applyFilter(): void {
    const q = this.search.trim().toLowerCase();
    this.rows = this.allRows.filter(c => {
      if (!this.matchesFilter(c)) return false;
      if (!q) return true;
      return (
        c.patientName.toLowerCase().includes(q) ||
        c.description.toLowerCase().includes(q)
      );
    });
  }

  clearFilters(): void {
    this.search = '';
    this.activeFilter = 'all';
    this.applyFilter();
  }

  private matchesFilter(c: ComplaintRow): boolean {
    switch (this.activeFilter) {
      case 'all':      return true;
      case 'unread':   return this.isUnread(c.statusRaw);
      case 'active':   return this.statusLabel(c.statusRaw) === 'Pending' || this.statusLabel(c.statusRaw) === 'Reviewed';
      case 'reviewed': return this.statusLabel(c.statusRaw) === 'Reviewed';
      case 'closed':   return this.statusLabel(c.statusRaw) === 'Resolved' || this.statusLabel(c.statusRaw) === 'Cancelled';
    }
  }

  private isUnread(s: string | number): boolean {
    return s === 'Pending' || s === 0 || s === '0';
  }

  statusLabel(s: any): string {
    const m: Record<string, string> = {
      '0': 'Pending', '1': 'Reviewed', '2': 'Resolved', '3': 'Cancelled',
      Pending: 'Pending', Assigned: 'Reviewed', Completed: 'Resolved', Cancelled: 'Cancelled',
    };
    return m[String(s)] ?? String(s);
  }

  statusClass(s: any): string {
    const m: Record<string, string> = {
      Pending: 'pill-a', Reviewed: 'pill-r', Resolved: 'pill-d', Cancelled: 'pill-x',
    };
    return m[this.statusLabel(s)] ?? 'pill-x';
  }

  readPill(label: string): string {
    return label === 'Read' ? 'pill-d' : 'pill-a';
  }

  trackById(_i: number, c: { patientRequestId: number }) { return c.patientRequestId; }
}
