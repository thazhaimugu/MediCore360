import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { MedicalRecord, PatientService } from '../../../core/services/patient.service';
import { SharedModule } from '../../../shared/shared-module';
import { ADMIN_NAV_ITEMS } from '../admin-nav';

interface RecordRow {
  recordID: number;
  patientName: string;
  date: Date;
  diagnosis: string;
  treatment: string;
  doctorName: string;
  status: string;
}

@Component({
  selector: 'app-medical-records',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './medical-records.component.html',
})
export class MedicalRecordsComponent implements OnInit {
  navItems = ADMIN_NAV_ITEMS;

  loading = false;
  errorMsg = '';

  allRows: RecordRow[] = [];
  rows: RecordRow[] = [];

  search = '';
  status = '';
  statuses = ['Active', 'Closed'];

  private patientService = inject(PatientService);
  private http = inject(HttpClient);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.errorMsg = '';

    forkJoin({
      records: this.patientService.getAllRecords().pipe(catchError(() => of({ data: [] as MedicalRecord[] }))),
      doctors: this.http.get<any>('/api/doctorprofiles').pipe(catchError(() => of({ data: [] as any[] }))),
    }).subscribe({
      next: ({ records, doctors }) => {
        const doctorNameByUserId = new Map<number, string>();
        for (const d of doctors?.data ?? []) {
          if (d.userId != null) doctorNameByUserId.set(d.userId, d.name);
        }

        const list: any[] = records?.data ?? [];
        this.allRows = list
          .map(r => ({
            recordID: r.recordID,
            patientName: r.patientName ?? '—',
            date: new Date(r.date),
            diagnosis: r.diagnosis ?? '—',
            treatment: r.treatment ?? '—',
            doctorName: doctorNameByUserId.get(r.doctorID) ?? `Doctor #${r.doctorID}`,
            status: r.status ?? '—',
          }))
          .sort((a, b) => b.date.getTime() - a.date.getTime());

        this.applyFilter();
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load medical records.';
        this.cdr.detectChanges();
      },
    });
  }

  applyFilter(): void {
    const q = this.search.trim().toLowerCase();
    const s = this.status;
    this.rows = this.allRows.filter(r => {
      if (s && r.status !== s) return false;
      if (!q) return true;
      return (
        r.patientName.toLowerCase().includes(q) ||
        r.diagnosis.toLowerCase().includes(q) ||
        r.treatment.toLowerCase().includes(q)
      );
    });
  }

  clearFilters(): void {
    this.search = '';
    this.status = '';
    this.applyFilter();
  }

  statusPill(s: string): string {
    const m: Record<string, string> = {
      Active: 'pill-r', Closed: 'pill-d',
    };
    return m[s] ?? 'pill-x';
  }

  trackById(_i: number, r: { recordID: number }) { return r.recordID; }
}
