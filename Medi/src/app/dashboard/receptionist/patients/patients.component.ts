import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { SharedModule } from '../../../shared/shared-module';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { PatientService } from '../../../core/services/patient.service';
import { AuthService } from '../../../core/services/auth.service';
import { RECEPTIONIST_NAV_ITEMS } from '../receptionist-nav';

interface PatientRow {
  patientID: number;
  name: string;
  dob?: string | null;
  gender?: string | null;
  bloodGroup?: string | null;
  phone?: string | null;
  email?: string | null;
}

@Component({
  selector: 'app-receptionist-patients',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './patients.component.html',
})
export class ReceptionistPatientsComponent implements OnInit {
  navItems = RECEPTIONIST_NAV_ITEMS;
  loading = false;
  errorMsg = '';
  rows: PatientRow[] = [];
  search = '';

  page = 1;
  pageSize = 20;
  totalCount = 0;

  private patientService = inject(PatientService);
  private auth = inject(AuthService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.errorMsg = '';

    forkJoin({
      patients: this.patientService.searchPatients(this.page, this.pageSize, this.search || undefined)
        .pipe(catchError(() => of({ data: { items: [] as any[], totalCount: 0 } } as any))),
      users:    this.auth.getUserLookup()
        .pipe(catchError(() => of({ data: [] as any[] } as any))),
    }).subscribe({
      next: ({ patients, users }) => {
        const emailByUserId = new Map<number, string>();
        for (const u of (users?.data ?? [])) {
          if (u?.userId != null && u?.email) emailByUserId.set(u.userId, u.email);
        }

        const list: any[] = patients?.data?.items ?? [];
        this.totalCount = patients?.data?.totalCount ?? list.length;
        this.rows = list.map(p => {
          const userEmail = p.userId != null ? emailByUserId.get(p.userId) : undefined;
          const ci: string | null = p.contactInfo ?? null;
          const ciIsEmail = !!ci && /@/.test(ci);

          const email = userEmail ?? (ciIsEmail ? ci : null);
          const phone = p.phone || (ciIsEmail ? null : ci) || null;

          return {
            patientID: p.patientID,
            name: p.name ?? '—',
            dob: p.dob,
            gender: p.gender,
            bloodGroup: p.bloodGroup,
            phone,
            email,
          };
        }).sort((a, b) => b.patientID - a.patientID);

        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load patients.';
        this.cdr.detectChanges();
      },
    });
  }

  search$(): void {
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

  trackById(_i: number, p: { patientID: number }) { return p.patientID; }
}
