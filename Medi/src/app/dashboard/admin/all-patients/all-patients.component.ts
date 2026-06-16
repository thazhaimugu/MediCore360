import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, forkJoin, of } from 'rxjs';
import { catchError, shareReplay } from 'rxjs/operators';
import { PatientService } from '../../../core/services/patient.service';
import { SharedModule } from '../../../shared/shared-module';
import { ADMIN_NAV_ITEMS } from '../admin-nav';

interface PatientRow {
  patientID: number;
  name: string;
  dob?: string | null;
  gender?: string | null;
  bloodGroup?: string | null;
  phone?: string | null;
  email?: string | null;
  records: number;
  complaints: number;
  registeredOn: Date | null;
}

@Component({
  selector: 'app-all-patients',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './all-patients.component.html',
})
export class AllPatientsComponent implements OnInit {
  navItems = ADMIN_NAV_ITEMS;

  loading = false;
  successMsg = '';
  errorMsg = '';

  allRows: PatientRow[] = [];
  rows: PatientRow[] = [];

  page = 1;
  pageSize = 20;
  totalCount = 0;

  search = '';
  gender = '';
  genders = ['Male', 'Female', 'Other'];

  private records$: Observable<any> | null = null;
  private complaints$: Observable<any> | null = null;

  private patientService = inject(PatientService);
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.errorMsg = '';

    if (!this.records$) {
      this.records$ = this.http.get<any>('/api/records').pipe(
        catchError(() => of({ data: [] as any[] })),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    }
    if (!this.complaints$) {
      this.complaints$ = this.http.get<any>('/api/patientrequests').pipe(
        catchError(() => of({ data: [] as any[] })),
        shareReplay({ bufferSize: 1, refCount: false }),
      );
    }

    forkJoin({
      patients: this.patientService.searchPatients(this.page, this.pageSize, this.search || undefined).pipe(
        catchError(() => of({ data: { items: [] as any[], totalCount: 0 } } as any))
      ),
      records:    this.records$,
      complaints: this.complaints$,
    }).subscribe({
      next: ({ patients, records, complaints }) => {
        const list: any[] = patients?.data?.items ?? [];
        this.totalCount = patients?.data?.totalCount ?? list.length;
        const recCount = new Map<number, number>();
        for (const r of records?.data ?? []) {
          recCount.set(r.patientID, (recCount.get(r.patientID) ?? 0) + 1);
        }
        const compCount = new Map<number, number>();
        for (const c of complaints?.data ?? []) {
          compCount.set(c.patientId, (compCount.get(c.patientId) ?? 0) + 1);
        }

        this.allRows = list.map(p => ({
          patientID: p.patientID,
          name: p.name ?? '—',
          dob: p.dob,
          gender: p.gender,
          bloodGroup: p.bloodGroup,
          phone: p.phone,
          email: p.contactInfo,
          records: recCount.get(p.patientID) ?? 0,
          complaints: compCount.get(p.patientID) ?? 0,
          registeredOn: this.fallbackRegisteredDate(p.patientID),
        }));

        this.applyFilter();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load patient registry.';
        this.cdr.detectChanges();
      },
    });
  }

  applyFilter(): void {
    const q = this.search.trim().toLowerCase();
    const g = this.gender;
    this.rows = this.allRows
      .filter(p => {
        if (g && (p.gender ?? '') !== g) return false;
        if (!q) return true;
        return (
          (p.name ?? '').toLowerCase().includes(q) ||
          (p.email ?? '').toLowerCase().includes(q) ||
          (p.phone ?? '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => b.patientID - a.patientID);
  }

  search$(): void {
    this.page = 1;
    this.load();
  }

  clearFilters(): void {
    this.search = '';
    this.gender = '';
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

  archive(p: PatientRow): void {
    if (!confirm(`Archive patient "${p.name}"? This removes the patient and their records.`)) return;
    this.successMsg = '';
    this.errorMsg = '';
    this.patientService.archivePatient(p.patientID).subscribe({
      next: () => {
        this.successMsg = `${p.name} archived.`;
        this.records$ = null;
        this.complaints$ = null;
        this.load();
      },
      error: (e: any) => {
        this.errorMsg = e?.error?.message ?? 'Failed to archive patient.';
      },
    });
  }

  view(p: PatientRow): void {
    alert(`${p.name}\nDOB: ${p.dob ?? '—'}\nGender: ${p.gender ?? '—'}\nBlood: ${p.bloodGroup ?? '—'}\nPhone: ${p.phone ?? '—'}`);
  }

  bloodPill(g?: string | null): string {
    if (!g) return 'pill-x';
    return 'pill-r';
  }

  private fallbackRegisteredDate(id: number | null | undefined): Date | null {
    if (id == null) return null;
    const d = new Date();
    d.setDate(d.getDate() - Math.max(0, id));
    return d;
  }

  trackById(_i: number, p: { patientID: number }) { return p.patientID; }
}
