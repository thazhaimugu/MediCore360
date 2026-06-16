import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { SharedModule } from '../../../shared/shared-module';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { BillingService, InvoiceResponse, InvoiceStatus } from '../../../core/services/billing.service';
import { PatientService } from '../../../core/services/patient.service';
import { RECEPTIONIST_NAV_ITEMS } from '../receptionist-nav';

interface InvoiceRow {
  invoiceId: number;
  patientId: number;
  patientName: string;
  amount: number;
  date: Date;
  status: string;
  statusClass: string;
}

@Component({
  selector: 'app-invoices',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './invoices.component.html',
})
export class InvoicesComponent implements OnInit {
  navItems = RECEPTIONIST_NAV_ITEMS;

  loading = false;
  saving = false;
  successMsg = '';
  errorMsg = '';

  allRows: InvoiceRow[] = [];
  rows: InvoiceRow[] = [];
  statusFilter: InvoiceStatus | '' = '';
  statuses: InvoiceStatus[] = ['Pending', 'Paid', 'PartiallyPaid', 'Cancelled'];

  patients: { patientID: number; name: string }[] = [];

  showForm = false;
  patientId: number | null = null;
  amount: number | null = null;
  date = this.todayIso();

  private billing = inject(BillingService);
  private patientService = inject(PatientService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.errorMsg = '';
    forkJoin({
      invoices: this.billing.getInvoices(this.statusFilter || undefined).pipe(catchError(() => of({ data: [] as InvoiceResponse[] }))),
      patients: this.patientService.searchPatients(1, 500).pipe(catchError(() => of({ data: { items: [] as any[], totalCount: 0 } } as any))),
    }).subscribe({
      next: ({ invoices, patients }) => {
        const nameById = new Map<number, string>();
        const ps = patients?.data?.items ?? [];
        for (const p of ps) nameById.set(p.patientID, p.name);
        this.patients = ps.map((p: any) => ({ patientID: p.patientID, name: p.name }));

        const list: any[] = invoices?.data ?? [];
        this.allRows = list
          .map(i => ({
            invoiceId: i.invoiceId,
            patientId: i.patientId,
            patientName: nameById.get(i.patientId) ?? `Patient #${i.patientId}`,
            amount: Number(i.amount),
            date: new Date(i.date),
            status: this.statusLabel(i.status),
            statusClass: this.statusClass(this.statusLabel(i.status)),
          }))
          .sort((a, b) => b.invoiceId - a.invoiceId);
        this.rows = this.allRows;

        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load invoices.';
        this.cdr.detectChanges();
      },
    });
  }

  applyFilter(): void { this.load(); }
  clearFilter(): void { this.statusFilter = ''; this.load(); }

  openForm(): void {
    this.showForm = true;
    if (this.patients.length && this.patientId == null) this.patientId = this.patients[0].patientID;
    this.amount = null;
    this.date = this.todayIso();
  }

  closeForm(): void { this.showForm = false; }

  create(): void {
    this.successMsg = ''; this.errorMsg = '';
    if (!this.patientId || !this.amount || !this.date) {
      this.errorMsg = 'Please fill all fields.';
      return;
    }
    this.saving = true;
    this.billing.createInvoice({
      patientId: this.patientId,
      amount: this.amount,
      date: this.date,
    }).subscribe({
      next: () => {
        this.saving = false;
        this.successMsg = 'Invoice created.';
        this.showForm = false;
        this.load();
      },
      error: (e: any) => {
        this.saving = false;
        this.errorMsg = e?.error?.message ?? 'Failed to create invoice.';
      },
    });
  }

  cancel(row: InvoiceRow): void {
    if (!confirm(`Cancel invoice #${row.invoiceId}?`)) return;
    this.successMsg = ''; this.errorMsg = '';
    this.billing.cancelInvoice(row.invoiceId).subscribe({
      next: () => { this.successMsg = 'Invoice cancelled.'; this.load(); },
      error: (e: any) => { this.errorMsg = e?.error?.message ?? 'Failed to cancel invoice.'; },
    });
  }

  statusLabel(s: any): string {
    const m: Record<string, string> = {
      '0': 'Pending', '1': 'Paid', '2': 'PartiallyPaid', '3': 'Overdue', '4': 'Cancelled',
    };
    return m[String(s)] ?? String(s);
  }

  statusClass(label: string): string {
    const m: Record<string, string> = {
      Pending: 'pill-a', Paid: 'pill-d', PartiallyPaid: 'pill-b', Overdue: 'pill-x', Cancelled: 'pill-x',
    };
    return m[label] ?? 'pill-x';
  }

  private todayIso(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}
