import { Injectable } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export interface AuditLogEntry {
  id: number;
  userId: number | null;
  actor: string;
  action: string;
  target: string;
  category: string;
  timestamp: string;
}

export interface AuditLogPagedResponse {
  success: boolean;
  message?: string;
  data: {
    items: AuditLogEntry[];
    totalCount: number;
    page: number;
    pageSize: number;
    totalPages: number;
  };
}

@Injectable({ providedIn: 'root' })
export class AuditLogService {
  private readonly base = '/api/audit-logs';

  constructor(private http: HttpClient) {}

  list(page = 1, pageSize = 50, category?: string, userId?: number): Observable<AuditLogPagedResponse> {
    let params = new HttpParams()
      .set('page', page)
      .set('pageSize', pageSize);

    if (category) {
      params = params.set('category', category);
    }
    if (userId != null) {
      params = params.set('userId', userId);
    }

    return this.http.get<AuditLogPagedResponse>(this.base, { params });
  }
}
