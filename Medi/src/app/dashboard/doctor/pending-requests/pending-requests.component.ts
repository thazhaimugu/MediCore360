import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { SharedModule } from '../../../shared/shared-module';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { AppointmentService, PatientRequestResponse } from '../../../core/services/appointment.service';
import { PatientService } from '../../../core/services/patient.service';
import { DOCTOR_NAV_ITEMS } from '../doctor-nav';

type QueueFilter = 'all' | 'unread' | 'inreview';

interface QueueCard {
  id: number;
  patientName: string;
  patientId: number;
  problemTitle: string;
  problemDetails: string;
  submittedAt: Date;
  ageHours: number;
  ageLabel: string;
  priority: 'hot' | 'warm' | 'cool';
  statusLabel: 'Pending' | 'Reviewed';
  unread: boolean;
}

@Component({
  selector: 'app-doctor-pending-requests',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './pending-requests.component.html',
  styleUrls: ['./pending-requests.component.css'],
})
export class DoctorPendingRequestsComponent implements OnInit {
  navItems = DOCTOR_NAV_ITEMS;

  loading = false;
  errorMsg = '';

  allCards: QueueCard[] = [];
  cards: QueueCard[] = [];

  activeFilter: QueueFilter = 'all';
  filters: { key: QueueFilter; label: string }[] = [
    { key: 'all',      label: 'All pending' },
    { key: 'unread',   label: 'Untouched' },
    { key: 'inreview', label: 'In review' },
  ];

  // Inline response (per-card)
  expandedId: number | null = null;
  responseText = '';
  markResolved = true;
  submittingId: number | null = null;
  flashId: number | null = null;

  private appointments = inject(AppointmentService);
  private patients = inject(PatientService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  get summary() {
    const total   = this.allCards.length;
    const hot     = this.allCards.filter(c => c.priority === 'hot').length;
    const oldest  = this.allCards[0]?.ageLabel ?? '—';
    const untouched = this.allCards.filter(c => c.unread).length;
    return { total, hot, oldest, untouched };
  }

  load(): void {
    this.loading = true;
    this.errorMsg = '';

    forkJoin({
      complaints: this.appointments.getAssignedComplaints().pipe(
        catchError(() => of({ data: [] as PatientRequestResponse[] } as any))
      ),
      patients: this.patients.searchPatients(1, 500).pipe(
        catchError(() => of({ data: { items: [] as any[], totalCount: 0 } } as any))
      ),
    }).subscribe({
      next: ({ complaints, patients }) => {
        const nameById     = new Map<number, string>(); // Patient.API patientID → name
        const nameByUserId = new Map<number, string>(); // IAM userId → name  (used by PatientRequests)
        for (const p of (patients as any)?.data?.items ?? []) {
          nameById.set(p.patientID, p.name);
          if (p.userId != null) nameByUserId.set(p.userId, p.name);
        }

        const list: PatientRequestResponse[] = (complaints as any)?.data ?? [];
        this.allCards = list
          .filter(r => {
            const lbl = this.statusLabel(r.status);
            return lbl === 'Pending' || lbl === 'Reviewed';
          })
          .map(r => {
            const desc = (r.problemDescription ?? '').trim();
            const [title, ...rest] = desc.split('\n');
            const submittedAt = new Date(r.createdAtUtc);
            const ageHours = Math.max(0, (Date.now() - submittedAt.getTime()) / 36e5);
            const label = this.statusLabel(r.status) as 'Pending' | 'Reviewed';
            return {
              id: r.patientRequestId,
              patientName: nameByUserId.get(r.patientId) ?? nameById.get(r.patientId) ?? `Patient #${r.patientId}`,
              patientId: r.patientId,
              problemTitle: title || '—',
              problemDetails: rest.join('\n').trim(),
              submittedAt,
              ageHours,
              ageLabel: this.formatAge(ageHours),
              priority: this.priorityFor(ageHours, label),
              statusLabel: label,
              unread: !r.doctorNotes && label === 'Pending',
            } as QueueCard;
          })
          // Oldest first — triage urgency
          .sort((a, b) => a.submittedAt.getTime() - b.submittedAt.getTime());

        this.applyFilter();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load pending requests. Please try again.';
        this.cdr.detectChanges();
      },
    });
  }

  setFilter(f: QueueFilter): void {
    this.activeFilter = f;
    this.applyFilter();
  }

  private applyFilter(): void {
    this.cards = this.allCards.filter(c => {
      switch (this.activeFilter) {
        case 'all':      return true;
        case 'unread':   return c.unread;
        case 'inreview': return c.statusLabel === 'Reviewed';
      }
    });
  }

  toggleExpand(card: QueueCard): void {
    if (this.expandedId === card.id) {
      this.expandedId = null;
      this.responseText = '';
      return;
    }
    this.expandedId = card.id;
    this.responseText = '';
    this.markResolved = true;
  }

  openFull(card: QueueCard, ev: Event): void {
    ev.stopPropagation();
    this.router.navigate(['/doctor/complaints', card.id]);
  }

  sendInline(card: QueueCard): void {
    const text = (this.responseText ?? '').trim();
    if (text.length < 4 || this.submittingId === card.id) return;
    this.submittingId = card.id;
    this.appointments.respondToComplaint(card.id, {
      doctorNotes: text,
      markAsCompleted: this.markResolved,
    }).subscribe({
      next: () => {
        this.submittingId = null;
        this.flashId = card.id;
        this.expandedId = null;
        this.responseText = '';
        this.load();
        setTimeout(() => { this.flashId = null; this.cdr.detectChanges(); }, 1400);
      },
      error: () => {
        this.submittingId = null;
        this.errorMsg = 'Failed to send response. Please try again.';
        this.cdr.detectChanges();
      },
    });
  }

  initials(name: string | null | undefined): string {
    return (name ?? '').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase() || '?';
  }

  private statusLabel(s: any): 'Pending' | 'Reviewed' | 'Resolved' | 'Cancelled' {
    const m: Record<string, 'Pending' | 'Reviewed' | 'Resolved' | 'Cancelled'> = {
      '0': 'Pending', '1': 'Reviewed', '2': 'Resolved', '3': 'Cancelled',
      Pending: 'Pending', Assigned: 'Reviewed', Completed: 'Resolved', Cancelled: 'Cancelled',
    };
    return m[String(s)] ?? 'Pending';
  }

  private priorityFor(ageHours: number, status: 'Pending' | 'Reviewed'): 'hot' | 'warm' | 'cool' {
    if (status === 'Pending' && ageHours >= 24) return 'hot';
    if (status === 'Pending') return 'warm';
    return 'cool';
  }

  private formatAge(hours: number): string {
    if (hours < 1)  return 'just now';
    if (hours < 24) return `${Math.round(hours)}h ago`;
    const days = Math.round(hours / 24);
    return days === 1 ? '1 day ago' : `${days} days ago`;
  }
}
