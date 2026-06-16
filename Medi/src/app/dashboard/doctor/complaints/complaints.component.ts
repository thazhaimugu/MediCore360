import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { SharedModule } from '../../../shared/shared-module';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AppointmentService, PatientRequestResponse } from '../../../core/services/appointment.service';
import { LookupCacheService } from '../../../core/services/lookup-cache.service';
import { PatientProfile } from '../../../core/services/patient.service';
import { DOCTOR_NAV_ITEMS } from '../doctor-nav';

type ComplaintFilter = 'all' | 'unread' | 'active' | 'reviewed';

interface ComplaintRow {
  id: number;
  patientName: string;
  problemTitle: string;
  submittedAt: Date;
  updatedAt: Date;
  statusLabel: 'Pending' | 'Reviewed' | 'Resolved' | 'Cancelled';
  statusTone: 'pending' | 'progress' | 'resolved' | 'cancelled';
  unread: boolean;
}

@Component({
  selector: 'app-doctor-complaints',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './complaints.component.html',
  styleUrls: ['./complaints.component.css'],
})
export class DoctorComplaintsComponent implements OnInit {
  navItems = DOCTOR_NAV_ITEMS;

  loading = false;
  errorMsg = '';

  allRows: ComplaintRow[] = [];
  rows: ComplaintRow[] = [];

  activeFilter: ComplaintFilter = 'all';
  filters: { key: ComplaintFilter; label: string }[] = [
    { key: 'all',      label: 'All' },
    { key: 'unread',   label: 'Unread' },
    { key: 'active',   label: 'Active' },
    { key: 'reviewed', label: 'Reviewed' },
  ];

  private appointments = inject(AppointmentService);
  private lookup = inject(LookupCacheService);
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.route.queryParamMap.subscribe(q => {
      const f = (q.get('filter') ?? 'all') as ComplaintFilter;
      this.activeFilter = (['all','unread','active','reviewed'] as ComplaintFilter[]).includes(f) ? f : 'all';
      this.applyFilter();
    });
    this.load();
  }

  load(): void {
    this.loading = true;
    this.errorMsg = '';

    forkJoin({
      complaints: this.appointments.getAssignedComplaints().pipe(
        catchError(() => of({ data: [] as PatientRequestResponse[] } as any))
      ),
      patients: this.lookup.patientsFull$().pipe(catchError(() => of([] as PatientProfile[]))),
    }).subscribe({
      next: ({ complaints, patients }) => {
        const nameById     = new Map<number, string>();
        const nameByUserId = new Map<number, string>();
        for (const p of patients) {
          nameById.set(p.patientID, p.name);
          if (p.userId != null) nameByUserId.set(p.userId, p.name);
        }

        const list: PatientRequestResponse[] = (complaints as any)?.data ?? [];
        this.allRows = list
          .map(r => {
            const desc = (r.problemDescription ?? '').trim();
            const [title] = desc.split('\n');
            const label = this.statusLabel(r.status);
            return {
              id: r.patientRequestId,
              patientName: nameByUserId.get(r.patientId) ?? nameById.get(r.patientId) ?? `Patient #${r.patientId}`,
              problemTitle: title || '—',
              submittedAt: new Date(r.createdAtUtc),
              updatedAt: new Date(r.createdAtUtc),
              statusLabel: label,
              statusTone: this.statusTone(label),
              unread: !r.doctorNotes && (label === 'Pending' || label === 'Reviewed'),
            } as ComplaintRow;
          })
          .sort((a, b) => b.submittedAt.getTime() - a.submittedAt.getTime());

        this.applyFilter();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load complaints. Please try again.';
        this.cdr.detectChanges();
      },
    });
  }

  setFilter(f: ComplaintFilter): void {
    this.activeFilter = f;
    const qp = f === 'all' ? null : f;
    this.router.navigate([], {
      relativeTo: this.route,
      queryParams: { filter: qp },
      queryParamsHandling: 'merge',
    });
  }

  applyFilter(): void {
    this.rows = this.allRows.filter(r => {
      switch (this.activeFilter) {
        case 'all':      return true;
        case 'unread':   return r.unread;
        case 'active':   return r.statusLabel === 'Pending' || r.statusLabel === 'Reviewed';
        case 'reviewed': return r.statusLabel === 'Reviewed';
      }
    });
  }

  open(row: ComplaintRow): void {
    this.router.navigate(['/doctor/complaints', row.id]);
  }

  private statusLabel(s: any): 'Pending' | 'Reviewed' | 'Resolved' | 'Cancelled' {
    const m: Record<string, 'Pending' | 'Reviewed' | 'Resolved' | 'Cancelled'> = {
      '0': 'Pending', '1': 'Reviewed', '2': 'Resolved', '3': 'Cancelled',
      Pending: 'Pending', Assigned: 'Reviewed', Completed: 'Resolved', Cancelled: 'Cancelled',
    };
    return m[String(s)] ?? 'Pending';
  }

  private statusTone(label: 'Pending' | 'Reviewed' | 'Resolved' | 'Cancelled'): ComplaintRow['statusTone'] {
    switch (label) {
      case 'Pending':   return 'pending';
      case 'Reviewed':  return 'progress';
      case 'Resolved':  return 'resolved';
      case 'Cancelled': return 'cancelled';
    }
  }
}
