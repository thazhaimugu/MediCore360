import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiResponse } from '../models/auth.models';

const BASE = '/api';

export type InvoiceStatus = 'Pending' | 'Paid' | 'PartiallyPaid' | 'Overdue' | 'Cancelled';
export type PaymentMethod = 'Cash' | 'CreditCard' | 'DebitCard' | 'Insurance' | 'BankTransfer';
export type PaymentStatus = 'Completed' | 'Pending' | 'Failed' | 'Refunded';

export interface InvoiceResponse {
  invoiceId: number;
  patientId: number;
  amount: number;
  date: string;
  status: InvoiceStatus | number;
}

export interface CreateInvoicePayload {
  patientId: number;
  amount: number;
  date: string;
}

export interface PaymentResponse {
  paymentId: number;
  invoiceId: number;
  amount: number;
  date: string;
  method: PaymentMethod | number;
  status: PaymentStatus | number;
  refundReason?: string | null;
}

export interface CreatePaymentPayload {
  invoiceId: number;
  amount: number;
  date: string;
  method: PaymentMethod;
}

@Injectable({ providedIn: 'root' })
export class BillingService {
  constructor(private http: HttpClient) {}

  getInvoices(status?: InvoiceStatus): Observable<ApiResponse<InvoiceResponse[]>> {
    const qs = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.http.get<ApiResponse<InvoiceResponse[]>>(`${BASE}/invoices${qs}`);
  }

  getMyInvoices(patientId: number, status?: InvoiceStatus): Observable<ApiResponse<InvoiceResponse[]>> {
    const params: string[] = [`patientId=${patientId}`];
    if (status) params.push(`status=${encodeURIComponent(status)}`);
    return this.http.get<ApiResponse<InvoiceResponse[]>>(`${BASE}/invoices?${params.join('&')}`);
  }

  getPaymentsForInvoice(invoiceId: number): Observable<ApiResponse<PaymentResponse[]>> {
    return this.http.get<ApiResponse<PaymentResponse[]>>(`${BASE}/payments/${invoiceId}`);
  }

  payInvoice(invoiceId: number, amount: number, method: PaymentMethod): Observable<ApiResponse<PaymentResponse>> {
    return this.http.post<ApiResponse<PaymentResponse>>(`${BASE}/payments`, {
      invoiceId,
      amount,
      date: new Date().toISOString().substring(0, 10),
      method,
    });
  }

  createInvoice(payload: CreateInvoicePayload): Observable<ApiResponse<InvoiceResponse>> {
    return this.http.post<ApiResponse<InvoiceResponse>>(`${BASE}/invoices`, payload);
  }

  cancelInvoice(id: number): Observable<ApiResponse<InvoiceResponse>> {
    return this.http.put<ApiResponse<InvoiceResponse>>(`${BASE}/invoices/${id}/cancel`, {});
  }

  getPayments(): Observable<ApiResponse<PaymentResponse[]>> {
    return this.http.get<ApiResponse<PaymentResponse[]>>(`${BASE}/payments`);
  }

  recordPayment(payload: CreatePaymentPayload): Observable<ApiResponse<PaymentResponse>> {
    return this.http.post<ApiResponse<PaymentResponse>>(`${BASE}/payments`, payload);
  }

  refundPayment(id: number, reason?: string): Observable<ApiResponse<PaymentResponse>> {
    return this.http.put<ApiResponse<PaymentResponse>>(`${BASE}/payments/${id}/refund`, { reason });
  }
}
