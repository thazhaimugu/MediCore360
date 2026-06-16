import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiResponse } from '../models/auth.models';

const BASE = '/api';

export type NotificationCategory = 'Appointment' | 'Prescription' | 'Billing' | 'Compliance' | 'System' | 'Alert';
export type NotificationStatus = 'Unread' | 'Read' | 'Dismissed';

export interface NotificationResponse {
  notificationId: number;
  userId: number;
  title: string;
  message: string;
  category: NotificationCategory | number;
  status: NotificationStatus | number;
  isRead: boolean;
  readAt?: string | null;
  relatedEntityType?: string | null;
  relatedEntityId?: number | null;
  createdAtUtc: string;
}

@Injectable({ providedIn: 'root' })
export class NotificationService {
  constructor(private http: HttpClient) {}

  getMine(isRead?: boolean, category?: NotificationCategory, skip = 0, take = 20):
    Observable<ApiResponse<NotificationResponse[]>> {
    const params: string[] = [`skip=${skip}`, `take=${take}`];
    if (isRead !== undefined) params.push(`isRead=${isRead}`);
    if (category) params.push(`category=${encodeURIComponent(category)}`);
    return this.http.get<ApiResponse<NotificationResponse[]>>(`${BASE}/notifications/my?${params.join('&')}`);
  }

  getUnreadCount(): Observable<ApiResponse<number>> {
    return this.http.get<ApiResponse<number>>(`${BASE}/notifications/my/unread-count`);
  }

  markAsRead(id: number): Observable<ApiResponse<NotificationResponse>> {
    return this.http.put<ApiResponse<NotificationResponse>>(`${BASE}/notifications/${id}/read`, {});
  }

  markAllRead(): Observable<void> {
    return this.http.put<void>(`${BASE}/notifications/my/mark-all-read`, {});
  }
}
