import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, tap } from 'rxjs';
import { ApiResponse, AuthResponse, LoginRequest, RegisterRequest, UserResponse } from '../models/auth.models';
import { PatientService } from './patient.service';

const BASE = '/api';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private patientService = inject(PatientService);

  constructor(private http: HttpClient, private router: Router) {}

  register(req: RegisterRequest): Observable<ApiResponse<AuthResponse>> {
    return this.http.post<ApiResponse<AuthResponse>>(`${BASE}/auth/register`, req);
  }

  login(req: LoginRequest): Observable<ApiResponse<AuthResponse>> {
    return this.http.post<ApiResponse<AuthResponse>>(`${BASE}/auth/login`, req).pipe(
      tap(res => {
        if (res.success && res.data?.token) {
          // sessionStorage so the token is wiped when the tab closes — reopening forces a fresh sign-in.
          sessionStorage.setItem('token', res.data.token);
          sessionStorage.setItem('user', JSON.stringify(res.data.user));
        }
      })
    );
  }

  logout(): void {
    sessionStorage.removeItem('token');
    sessionStorage.removeItem('user');
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    this.patientService.clearProfileCache();
    this.router.navigate(['/login']);
  }

  getToken(): string | null { return sessionStorage.getItem('token'); }

  getUser(): UserResponse | null {
    const u = sessionStorage.getItem('user');
    return u ? JSON.parse(u) : null;
  }

  isLoggedIn(): boolean {
    const token = this.getToken();
    if (!token) return false;
    if (this.isTokenExpired(token)) {
      sessionStorage.removeItem('token');
      sessionStorage.removeItem('user');
      return false;
    }
    return true;
  }

  isTokenExpired(token: string = this.getToken() ?? ''): boolean {
    if (!token) return true;
    try {
      const payload = token.split('.')[1];
      if (!payload) return true;
      const b64 = payload.replace(/-/g, '+').replace(/_/g, '/').padEnd(Math.ceil(payload.length / 4) * 4, '=');
      const json = JSON.parse(atob(b64)) as { exp?: number };
      if (typeof json.exp !== 'number') return false;
      return json.exp * 1000 <= Date.now() + 5000;
    } catch {
      return true;
    }
  }

  getRole(): string { return this.getUser()?.role ?? ''; }

  getAllUsers(page = 1, pageSize = 20): Observable<any> {
    return this.http.get(`${BASE}/users?page=${page}&pageSize=${pageSize}`);
  }

  getStaffCounts(): Observable<any> {
    return this.http.get(`${BASE}/users/staff-counts`);
  }

  getUserLookup(): Observable<any> {
    return this.http.get(`${BASE}/users/lookup`);
  }

  updateMyName(name: string): Observable<any> {
    return this.http.put(`${BASE}/users/me`, { name }).pipe(
      tap((res: any) => {
        if (res?.success && res?.data?.name) {
          const stored = sessionStorage.getItem('user');
          if (stored) {
            try {
              const u = JSON.parse(stored);
              u.name = res.data.name;
              sessionStorage.setItem('user', JSON.stringify(u));
            } catch {}
          }
        }
      }),
    );
  }

  changePassword(payload: { currentPassword: string; newPassword: string; confirmPassword: string }):
      Observable<ApiResponse<unknown>> {
    return this.http.post<ApiResponse<unknown>>(`${BASE}/auth/change-password`, payload);
  }

  getPendingUsers(page = 1, pageSize = 20): Observable<any> {
    return this.http.get(`${BASE}/users/pending?page=${page}&pageSize=${pageSize}`);
  }

  approveUser(id: number): Observable<any> {
    return this.http.put(`${BASE}/users/${id}/approve`, {});
  }

  deleteUser(id: number): Observable<any> {
    return this.http.delete(`${BASE}/users/${id}`);
  }
}
