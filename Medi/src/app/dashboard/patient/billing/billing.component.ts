import { Component, OnInit } from '@angular/core';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import { PatientService } from '../../../core/services/patient.service';
import { BillingService, InvoiceResponse, PaymentMethod, PaymentResponse } from '../../../core/services/billing.service';
import { SharedModule } from '../../../shared/shared-module';
import { PATIENT_NAV_ITEMS } from '../patient-nav';

interface InvoiceRow extends InvoiceResponse {
  payments: PaymentResponse[];
  totalPaid: number;
  balance: number;
  statusLabel: string;
  statusClass: string;
}

@Component({
  selector: 'app-patient-billing',
  standalone: true,
  imports: [SharedModule],
  templateUrl: './billing.component.html',
})
export class PatientBillingComponent implements OnInit {
  navItems = PATIENT_NAV_ITEMS;

  loading  = false;
  errorMsg = '';
  payMsg   = '';

  rows: InvoiceRow[] = [];

  // Pay Now form state
  payingInvoiceId: number | null = null;
  payAmount = 0;
  payMethod: PaymentMethod = 'Cash';
  paying = false;

  readonly paymentMethods: PaymentMethod[] = ['Cash', 'CreditCard', 'DebitCard', 'Insurance', 'BankTransfer'];

  get totalBilled()  { return this.rows.reduce((s, r) => s + r.amount, 0); }
  get totalPaid()    { return this.rows.reduce((s, r) => s + r.totalPaid, 0); }
  get totalBalance() { return this.rows.reduce((s, r) => s + r.balance, 0); }

  constructor(private patientSvc: PatientService, private billingSvc: BillingService) {}

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.errorMsg = '';
    this.patientSvc.getMyProfile().subscribe({
      next: profileRes => {
        const patientId = profileRes?.data?.patientID;
        if (!patientId) { this.loading = false; this.errorMsg = 'Patient profile not found.'; return; }
        this.fetchInvoices(patientId);
      },
      error: () => { this.loading = false; this.errorMsg = 'Could not load your profile.'; },
    });
  }

  private fetchInvoices(patientId: number): void {
    this.billingSvc.getMyInvoices(patientId).subscribe({
      next: res => {
        const invoices: InvoiceResponse[] = res?.data ?? [];
        if (!invoices.length) { this.rows = []; this.loading = false; return; }

        const paymentCalls = invoices.map(inv =>
          this.billingSvc.getPaymentsForInvoice(inv.invoiceId)
            .pipe(catchError(() => of({ data: [] as PaymentResponse[] } as any)))
        );
        forkJoin(paymentCalls).subscribe({
          next: results => {
            this.rows = invoices.map((inv, i) => this.buildRow(inv, (results[i] as any)?.data ?? []));
            this.loading = false;
          },
          error: () => {
            this.rows = invoices.map(inv => this.buildRow(inv, []));
            this.loading = false;
          },
        });
      },
      error: () => { this.loading = false; this.errorMsg = 'Could not load billing information.'; },
    });
  }

  private buildRow(inv: InvoiceResponse, payments: PaymentResponse[]): InvoiceRow {
    const completed = payments.filter(p => String(p.status) === 'Completed' || p.status === 0);
    const totalPaid = completed.reduce((s, p) => s + p.amount, 0);
    return {
      ...inv,
      payments: completed,
      totalPaid,
      balance:     Math.max(0, inv.amount - totalPaid),
      statusLabel: this.statusLabel(inv.status),
      statusClass: this.statusClass(inv.status),
    };
  }

  openPay(row: InvoiceRow): void {
    this.payingInvoiceId = row.invoiceId;
    this.payAmount       = row.balance;
    this.payMethod       = 'Cash';
    this.payMsg          = '';
  }

  cancelPay(): void { this.payingInvoiceId = null; this.payMsg = ''; }

  submitPay(row: InvoiceRow): void {
    if (this.payAmount <= 0 || this.payAmount > row.balance) {
      this.payMsg = `✗ Amount must be between ₹1 and ${this.formatCurrency(row.balance)}.`; return;
    }
    this.paying = true; this.payMsg = '';
    this.billingSvc.payInvoice(row.invoiceId, this.payAmount, this.payMethod).subscribe({
      next: () => {
        this.paying = false;
        this.payMsg = `✓ Payment of ${this.formatCurrency(this.payAmount)} recorded successfully.`;
        this.payingInvoiceId = null;
        this.load();   // reload to reflect updated balance
      },
      error: err => {
        this.paying = false;
        this.payMsg = '✗ ' + (err?.error?.message ?? 'Payment failed. Please try again.');
      },
    });
  }

  statusLabel(s: any): string {
    const m: Record<string, string> = {
      '0': 'Pending', '1': 'Paid', '2': 'Partially Paid', '3': 'Overdue', '4': 'Cancelled',
      Pending: 'Pending', Paid: 'Paid', PartiallyPaid: 'Partially Paid',
      Overdue: 'Overdue', Cancelled: 'Cancelled',
    };
    return m[String(s)] ?? String(s);
  }

  statusClass(s: any): string {
    const m: Record<string, string> = {
      'Pending': 'pill-a', 'Paid': 'pill-d',
      'Partially Paid': 'pill-b', 'Overdue': 'pill-x', 'Cancelled': 'pill-x',
    };
    return m[this.statusLabel(s)] ?? 'pill-x';
  }

  formatCurrency(n: number): string {
    return '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  }

  methodLabel(m: string | number): string {
    const map: Record<string, string> = {
      Cash: 'Cash', CreditCard: 'Credit Card', DebitCard: 'Debit Card',
      Insurance: 'Insurance', BankTransfer: 'Bank Transfer',
    };
    return map[String(m)] ?? String(m);
  }
}
