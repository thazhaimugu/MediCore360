import { ChangeDetectorRef, Component, OnInit, ChangeDetectionStrategy, inject } from '@angular/core';
import { SharedModule } from '../../../shared/shared-module';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { FeedbackService, PatientFeedback } from '../../../core/services/feedback.service';
import { PatientService } from '../../../core/services/patient.service';
import { COMPLIANCE_NAV_ITEMS } from '../compliance-nav';

type FeedbackFilter = 'all' | 'pending' | 'reviewed';

interface FeedbackRow extends PatientFeedback {
  patientName: string;
  statusLabel: string;
  statusClass: string;
  rating: number;
  categoryLabel: string;
  messageBody: string;
}

@Component({
  selector: 'app-compliance-feedback',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './compliance-feedback.component.html',
  styleUrls: ['./compliance-feedback.component.css'],
})
export class ComplianceFeedbackComponent implements OnInit {
  navItems = COMPLIANCE_NAV_ITEMS;

  loading = false;
  errorMsg = '';
  successMsg = '';

  allRows: FeedbackRow[] = [];
  rows: FeedbackRow[] = [];
  selected: FeedbackRow | null = null;

  search = '';
  activeFilter: FeedbackFilter = 'all';
  filters: { key: FeedbackFilter; label: string }[] = [
    { key: 'all',      label: 'All' },
    { key: 'pending',  label: 'Pending' },
    { key: 'reviewed', label: 'Reviewed' },
  ];

  private reviewedIds = new Set<number>();

  private feedback = inject(FeedbackService);
  private patients = inject(PatientService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.errorMsg = '';

    forkJoin({
      feedback: this.feedback.list().pipe(catchError(() => of({ data: [] as PatientFeedback[] }))),
      patients: this.patients.searchPatients(1, 500).pipe(catchError(() => of({ data: { items: [] as any[], totalCount: 0 } } as any))),
    }).subscribe({
      next: ({ feedback, patients }) => {
        const nameById = new Map<number, string>();
        for (const p of (patients?.data?.items ?? [])) nameById.set(p.patientID, p.name);

        const feedbackOnly = (feedback?.data ?? []).filter(
          f => /^\[FEEDBACK\]/.test((f.problemDescription ?? '').trim())
        );

        this.allRows = feedbackOnly.map(f => {
          const overridden = this.reviewedIds.has(f.patientRequestId)
            ? 'Reviewed'
            : this.statusLabel(f.status);
          const desc = f.problemDescription ?? '';
          return {
            ...f,
            patientName: nameById.get(f.patientId) ?? `Patient #${f.patientId}`,
            statusLabel: overridden,
            statusClass: this.statusClass(overridden),
            rating: this.parseRating(desc),
            categoryLabel: this.parseCategory(desc),
            messageBody: this.parseMessage(desc),
          };
        }).sort((a, b) => new Date(b.createdAtUtc).getTime() - new Date(a.createdAtUtc).getTime());

        this.applyFilter();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load patient feedback.';
        this.cdr.detectChanges();
      },
    });
  }

  setFilter(f: FeedbackFilter): void {
    this.activeFilter = f;
    this.applyFilter();
  }

  applyFilter(): void {
    const q = this.search.trim().toLowerCase();
    this.rows = this.allRows.filter(r => {
      if (!this.matchesFilter(r)) return false;
      if (!q) return true;
      return (
        r.patientName.toLowerCase().includes(q) ||
        (r.problemDescription || '').toLowerCase().includes(q) ||
        (r.preferredSpecialization || '').toLowerCase().includes(q)
      );
    });
  }

  private matchesFilter(r: FeedbackRow): boolean {
    switch (this.activeFilter) {
      case 'all':      return true;
      case 'pending':  return r.statusLabel === 'Pending';
      case 'reviewed': return r.statusLabel === 'Reviewed';
    }
  }

  open(row: FeedbackRow): void {
    this.selected = row;
  }

  close(): void {
    this.selected = null;
  }

  markReviewed(row: FeedbackRow): void {
    this.successMsg = '';
    this.errorMsg = '';
    this.feedback.markReviewed(row).subscribe({
      next: () => {
        this.reviewedIds.add(row.patientRequestId);
        row.statusLabel = 'Reviewed';
        row.statusClass = this.statusClass('Reviewed');
        if (this.selected?.patientRequestId === row.patientRequestId) {
          this.selected.statusLabel = 'Reviewed';
          this.selected.statusClass = this.statusClass('Reviewed');
        }
        this.applyFilter();
        this.successMsg = `Feedback #${row.patientRequestId} marked as reviewed by compliance.`;
        this.close();
        this.cdr.detectChanges();
        setTimeout(() => { this.successMsg = ''; this.cdr.detectChanges(); }, 4000);
      },
      error: () => {
        this.errorMsg = 'Failed to record compliance review.';
        this.cdr.detectChanges();
      },
    });
  }

  counts(): Record<FeedbackFilter, number> {
    return {
      all:      this.allRows.length,
      pending:  this.allRows.filter(r => r.statusLabel === 'Pending').length,
      reviewed: this.allRows.filter(r => r.statusLabel === 'Reviewed').length,
    };
  }

  statusLabel(s: any): string {
    const m: Record<string, string> = {
      '0': 'Pending', '1': 'Reviewed', '2': 'Resolved', '3': 'Cancelled',
      Pending: 'Pending', Assigned: 'Reviewed', Completed: 'Resolved', Cancelled: 'Cancelled',
    };
    return m[String(s)] ?? String(s);
  }

  statusClass(label: string): string {
    const m: Record<string, string> = {
      Pending: 'pill-a', Reviewed: 'pill-r', Resolved: 'pill-d', Cancelled: 'pill-x',
    };
    return m[label] ?? 'pill-x';
  }

  private parseRating(text: string): number {
    const m = text?.match(/Rating:\s*(\d)\/5/i);
    return m ? Math.min(5, Math.max(0, parseInt(m[1], 10))) : 0;
  }

  private parseCategory(text: string): string {
    const m = text?.match(/Category:\s*([A-Za-z]+)/);
    if (!m) return '';
    const map: Record<string, string> = {
      Doctor: 'Doctor',
      Receptionist: 'Receptionist',
      ServiceQuality: 'Service Quality',
      Facilities: 'Facilities',
      Billing: 'Billing',
      Other: 'Other',
    };
    return map[m[1]] ?? m[1];
  }

  starsArray(n: number): number[] {
    const safe = Math.max(0, Math.min(5, Math.floor(n || 0)));
    return Array.from({ length: safe }, (_, i) => i + 1);
  }

  private parseMessage(text: string): string {
    const stripped = (text ?? '').replace(/^\[FEEDBACK\]\s*/, '').trim();
    const lines = stripped.split('\n').map(l => l.trim()).filter(Boolean);
    if (lines.length <= 1) return stripped;
    return lines.slice(1).join(' ');
  }
}
