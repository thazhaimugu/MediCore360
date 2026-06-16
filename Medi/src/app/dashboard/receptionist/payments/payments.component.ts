import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { SharedModule } from '../../../shared/shared-module';
import { forkJoin, of } from 'rxjs';
import { catchError } from 'rxjs/operators';
import {
  BillingService, InvoiceResponse, PaymentMethod, PaymentResponse,
} from '../../../core/services/billing.service';
import { RECEPTIONIST_NAV_ITEMS } from '../receptionist-nav';

interface PaymentRow {
  paymentId: number;
  invoiceId: number;
  amount: number;
  date: Date;
  method: string;
  status: string;
  statusClass: string;
  refundReason?: string | null;
}

@Component({
  selector: 'app-payments',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './payments.component.html',
})
export class PaymentsComponent implements OnInit {
  navItems = RECEPTIONIST_NAV_ITEMS;

  loading = false;
  saving = false;
  successMsg = '';
  errorMsg = '';

  rows: PaymentRow[] = [];
  invoices: InvoiceResponse[] = [];

  methods: PaymentMethod[] = ['Cash'];

  showForm = false;
  invoiceId: number | null = null;
  amount: number | null = null;
  date = this.todayIso();
  method: PaymentMethod = 'Cash';

  private billing = inject(BillingService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void { this.load(); }

  load(): void {
    this.loading = true;
    this.errorMsg = '';

    forkJoin({
      payments: this.billing.getPayments().pipe(catchError(() => of({ data: [] as PaymentResponse[] }))),
      invoices: this.billing.getInvoices().pipe(catchError(() => of({ data: [] as InvoiceResponse[] }))),
    }).subscribe({
      next: ({ payments, invoices }) => {
        this.invoices = invoices?.data ?? [];

        const list: any[] = payments?.data ?? [];
        this.rows = list
          .map(p => {
            const status = this.statusLabel(p.status);
            return {
              paymentId: p.paymentId,
              invoiceId: p.invoiceId,
              amount: Number(p.amount),
              date: new Date(p.date),
              method: this.methodLabel(p.method),
              status,
              statusClass: this.statusClass(status),
              refundReason: p.refundReason,
            } as PaymentRow;
          })
          .sort((a, b) => b.paymentId - a.paymentId);

        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load payments.';
        this.cdr.detectChanges();
      },
    });
  }

  remainingBalance(invoiceId: number): number {
    const invoice = this.invoices.find(i => i.invoiceId === invoiceId);
    if (!invoice) return 0;
    const paid = this.rows
      .filter(p => p.invoiceId === invoiceId && p.status === 'Completed')
      .reduce((sum, p) => sum + p.amount, 0);
    return Math.max(0, Number(invoice.amount) - paid);
  }

  onInvoiceChange(id: number): void {
    this.amount = this.remainingBalance(id) || null;
  }

  get unpaidInvoices(): InvoiceResponse[] {
    return this.invoices.filter(i => this.remainingBalance(i.invoiceId) > 0);
  }

  openForm(): void {
    this.showForm = true;
    const unpaid = this.unpaidInvoices;
    if (unpaid.length && this.invoiceId == null) this.invoiceId = unpaid[0].invoiceId;
    this.amount = this.invoiceId ? this.remainingBalance(this.invoiceId) || null : null;
    this.date = this.todayIso();
    this.method = 'Cash';
  }

  closeForm(): void { this.showForm = false; }

  record(): void {
    this.successMsg = ''; this.errorMsg = '';
    if (!this.invoiceId || !this.amount || !this.date || !this.method) {
      this.errorMsg = 'Please fill all fields.';
      return;
    }
    this.saving = true;
    this.billing.recordPayment({
      invoiceId: this.invoiceId,
      amount: this.amount,
      date: this.date,
      method: this.method,
    }).subscribe({
      next: () => {
        this.saving = false;
        this.successMsg = 'Payment recorded.';
        this.showForm = false;
        this.load();
      },
      error: (e: any) => {
        this.saving = false;
        this.errorMsg = e?.error?.message ?? 'Failed to record payment.';
      },
    });
  }

  refund(r: PaymentRow): void {
    if (r.status !== 'Completed') return;
    const reason = prompt(`Refund payment #${r.paymentId}? (optional reason)`);
    if (reason === null) return;
    this.successMsg = ''; this.errorMsg = '';
    this.billing.refundPayment(r.paymentId, reason || undefined).subscribe({
      next: () => { this.successMsg = 'Payment refunded.'; this.load(); },
      error: (e: any) => { this.errorMsg = e?.error?.message ?? 'Failed to refund.'; },
    });
  }

  statusLabel(s: any): string {
    const m: Record<string, string> = { '0': 'Completed', '1': 'Pending', '2': 'Failed', '3': 'Refunded' };
    return m[String(s)] ?? String(s);
  }

  statusClass(label: string): string {
    const m: Record<string, string> = { Completed: 'pill-d', Pending: 'pill-a', Failed: 'pill-x', Refunded: 'pill-b' };
    return m[label] ?? 'pill-x';
  }

  methodLabel(m: any): string {
    const map: Record<string, string> = {
      '0': 'Cash', '1': 'CreditCard', '2': 'DebitCard', '3': 'Insurance', '4': 'BankTransfer',
    };
    return map[String(m)] ?? String(m);
  }

  private todayIso(): string {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }
}
