import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface PatientFeedback {
  patientRequestId: number;
  patientId: number;
  problemDescription: string;
  preferredSpecialization?: string | null;
  status: string;
  assignedDoctorId?: number | null;
  appointmentId?: number | null;
  receptionistNotes?: string | null;
  doctorNotes?: string | null;
  createdAtUtc: string;
}

export interface CreateAuditPayload {
  action: string;
  category: string;
  actor?: string;
  target?: string;
  userId?: number | null;
}

@Injectable({ providedIn: 'root' })
export class FeedbackService {
  constructor(private http: HttpClient) {}

  list(status?: string): Observable<{ data: PatientFeedback[] }> {
    let params = new HttpParams();
    if (status) params = params.set('status', status);
    return this.http.get<{ data: PatientFeedback[] }>('/api/patientrequests', { params });
  }

  /** Compliance officer doesn't medically respond — they record an audit trail entry. */
  markReviewed(feedback: PatientFeedback): Observable<unknown> {
    const payload: CreateAuditPayload = {
      action: 'Feedback Reviewed by Compliance',
      category: 'Complaint',
      target: `Request #${feedback.patientRequestId} — ${feedback.problemDescription.slice(0, 80)}`,
    };
    return this.http.post('/api/audit-logs', payload);
  }
}
