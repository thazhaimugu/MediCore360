import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { SharedModule } from '../../../shared/shared-module';
import { MedicalRecord, PatientService } from '../../../core/services/patient.service';
import { AppointmentService } from '../../../core/services/appointment.service';
import { PATIENT_NAV_ITEMS } from '../patient-nav';

type StatusFilter = 'All' | 'Active' | 'Closed';

@Component({
  selector: 'app-patient-records',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './records.component.html',
  styleUrls: ['./records.component.css'],
})
export class PatientRecordsComponent implements OnInit {
  navItems = PATIENT_NAV_ITEMS;
  unreadCount = 0;

  loading = false;
  errorMessage = '';

  allRecords: MedicalRecord[] = [];

  appliedSearch = '';
  appliedStatus: StatusFilter = 'All';

  searchInput = '';
  statusInput: StatusFilter = 'All';

  private doctorNameByUserId = new Map<number, string>();

  doctorName(iamUserId: number): string {
    return this.doctorNameByUserId.get(iamUserId) ?? 'Your Doctor';
  }

  private patientService = inject(PatientService);
  private appointmentService = inject(AppointmentService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit() {
    this.load();
  }

  load() {
    this.loading = true;
    this.errorMessage = '';
    this.allRecords = [];

    this.patientService.getMyProfile().subscribe({
      next: profileRes => {
        const patientId = profileRes?.data?.patientID;
        if (!patientId) {
          this.loading = false;
          this.cdr.detectChanges();
          return;
        }
        this.fetchRecords(patientId);
      },
      error: (err: HttpErrorResponse) => {
        console.warn('[My Records] Profile fetch failed — showing empty state.', err);
        if (err.status === 401) {
          this.errorMessage = 'Your session has expired. Please sign in again.';
        }
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  private fetchRecords(patientId: number) {
    forkJoin({
      records: this.patientService.getRecordsByPatient(patientId).pipe(
        catchError(() => of({ data: [] as MedicalRecord[] }))
      ),
      doctors: this.appointmentService.getDoctorProfiles().pipe(
        catchError(() => of({ data: [] as any[] }))
      ),
    }).subscribe({
      next: ({ records, doctors }) => {
        this.doctorNameByUserId.clear();
        for (const d of (doctors as any)?.data ?? []) {
          if (d.userId != null) {
            this.doctorNameByUserId.set(d.userId, d.name ?? 'Your Doctor');
          }
        }

        this.allRecords = ((records as any)?.data ?? [])
          .slice()
          .sort((a: MedicalRecord, b: MedicalRecord) =>
            new Date(b.date).getTime() - new Date(a.date).getTime()
          );
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: (err: HttpErrorResponse) => {
        if (err.status === 401) {
          this.errorMessage = 'Your session has expired. Please sign in again.';
        }
        this.loading = false;
        this.cdr.detectChanges();
      },
    });
  }

  applyFilter() {
    this.appliedSearch = this.searchInput.trim().toLowerCase();
    this.appliedStatus = this.statusInput;
  }

  clearFilter() {
    this.searchInput = '';
    this.statusInput = 'All';
    this.appliedSearch = '';
    this.appliedStatus = 'All';
  }

  get visibleRecords(): MedicalRecord[] {
    return this.allRecords.filter(r => this.matches(r));
  }

  private matches(r: MedicalRecord): boolean {
    if (this.appliedStatus !== 'All' && !this.equalsIgnoreCase(r.status, this.appliedStatus)) {
      return false;
    }
    if (this.appliedSearch) {
      const hay = `${r.diagnosis ?? ''} ${r.treatment ?? ''}`.toLowerCase();
      if (!hay.includes(this.appliedSearch)) return false;
    }
    return true;
  }

  private equalsIgnoreCase(a?: string | null, b?: string | null): boolean {
    return (a ?? '').toLowerCase() === (b ?? '').toLowerCase();
  }

  get totalCount(): number  { return this.allRecords.length; }
  get activeCount(): number { return this.allRecords.filter(r => this.equalsIgnoreCase(r.status, 'Active')).length; }
  get closedCount(): number { return this.allRecords.filter(r => this.equalsIgnoreCase(r.status, 'Closed')).length; }

  statusTone(s: string): string {
    const v = (s ?? '').toLowerCase();
    if (v === 'active')    return 'active';
    if (v === 'closed')    return 'closed';
    if (v === 'follow-up' || v === 'followup') return 'followup';
    return 'other';
  }
}
