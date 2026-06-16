import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { forkJoin, Observable, of } from 'rxjs';
import { catchError, map, tap } from 'rxjs/operators';
import { ApiResponse } from '../models/auth.models';

const BASE = '/api';

export interface PatientProfile {
  patientID: number;
  userId?: number | null;
  name: string;
  dob: string;
  contactInfo?: string | null;
  medicalHistory?: string | null;
  phone?: string | null;
  gender?: string | null;
  bloodGroup?: string | null;
  homeAddress?: string | null;
  emergencyContact?: string | null;
}

export interface UpdateMyProfileRequest {
  name?: string;
  dob?: string;
  contactInfo?: string | null;
  medicalHistory?: string | null;
  phone?: string | null;
  gender?: string | null;
  bloodGroup?: string | null;
  homeAddress?: string | null;
  emergencyContact?: string | null;
}

export interface Prescription {
  prescriptionId: number;
  patientId: number;
  doctorId: number;
  medication: string;
  dosage: string;
  date: string;
  status: string | number;
}

export interface MedicalRecord {
  recordID: number;
  patientID: number;
  doctorID: number;
  patientName: string;
  diagnosis: string;
  treatment?: string | null;
  date: string;
  status: string;
}

export interface PagedResult<T> {
  items: T[];
  totalCount: number;
  page: number;
  pageSize: number;
}

@Injectable({ providedIn: 'root' })
export class PatientService {
  constructor(private http: HttpClient) {}

  // Profile cached per session — patientID never changes mid-session so re-fetching on every nav is wasteful.
  private cachedProfile?: ApiResponse<PatientProfile>;
  private cachedProfileForUserKey = '';

  getMyProfile(): Observable<ApiResponse<PatientProfile>> {
    const userKey = sessionStorage.getItem('user') ?? '';
    if (this.cachedProfile && this.cachedProfileForUserKey === userKey) {
      return of(this.cachedProfile);
    }
    return this.http.get<ApiResponse<PatientProfile>>(`${BASE}/patients/profile`).pipe(
      tap(res => {
        if (res?.data?.patientID) {
          this.cachedProfile = res;
          this.cachedProfileForUserKey = userKey;
        }
      }),
    );
  }

  clearProfileCache(): void {
    this.cachedProfile = undefined;
    this.cachedProfileForUserKey = '';
  }

  updateMyProfile(payload: UpdateMyProfileRequest): Observable<ApiResponse<PatientProfile>> {
    return this.http.put<ApiResponse<PatientProfile>>(`${BASE}/patients/profile`, payload).pipe(
      tap(() => this.clearProfileCache()),
    );
  }

  getRecordsByPatient(patientId: number): Observable<ApiResponse<MedicalRecord[]>> {
    return this.http.get<ApiResponse<MedicalRecord[]>>(`${BASE}/patients/${patientId}/records`);
  }

  searchPatients(page = 1, pageSize = 200, search?: string): Observable<ApiResponse<PagedResult<PatientProfile>>> {
    const params: string[] = [`page=${page}`, `pageSize=${pageSize}`];
    if (search) params.push(`search=${encodeURIComponent(search)}`);
    return this.http.get<ApiResponse<PagedResult<PatientProfile>>>(`${BASE}/patients?${params.join('&')}`);
  }

  archivePatient(id: number): Observable<void> {
    return this.http.delete<void>(`${BASE}/patients/${id}`);
  }

  getPrescriptionsByPatient(patientId: number): Observable<ApiResponse<Prescription[]>> {
    return this.http.get<ApiResponse<Prescription[]>>(`${BASE}/prescriptions?patientId=${patientId}`);
  }

  listPrescriptions(filters: { patientId?: number; doctorId?: number; status?: string } = {}):
      Observable<ApiResponse<Prescription[]>> {
    const params: string[] = [];
    if (filters.patientId != null) params.push(`patientId=${filters.patientId}`);
    if (filters.doctorId  != null) params.push(`doctorId=${filters.doctorId}`);
    if (filters.status)            params.push(`status=${encodeURIComponent(filters.status)}`);
    const qs = params.length ? `?${params.join('&')}` : '';
    return this.http.get<ApiResponse<Prescription[]>>(`${BASE}/prescriptions${qs}`);
  }

  createPrescription(payload: {
    patientId: number;
    doctorId: number;
    medication: string;
    dosage: string;
    date: string;
  }): Observable<ApiResponse<Prescription>> {
    return this.http.post<ApiResponse<Prescription>>(`${BASE}/prescriptions`, payload);
  }

  cancelPrescription(id: number): Observable<ApiResponse<Prescription>> {
    return this.http.put<ApiResponse<Prescription>>(`${BASE}/prescriptions/${id}/cancel`, {});
  }

  renewPrescription(
    id: number,
    newDate: string,
    medication?: string,
    dosage?: string,
  ): Observable<ApiResponse<Prescription>> {
    const body: Record<string, string> = { newDate };
    if (medication != null && medication.trim()) body['medication'] = medication.trim();
    if (dosage     != null && dosage.trim())     body['dosage']     = dosage.trim();
    return this.http.post<ApiResponse<Prescription>>(`${BASE}/prescriptions/${id}/renew`, body);
  }

  getRecordsForPatients(patientIds: number[]): Observable<MedicalRecord[]> {
    if (!patientIds.length) return of([] as MedicalRecord[]);
    const calls = patientIds.map(id =>
      this.getRecordsByPatient(id).pipe(catchError(() => of({ data: [] as MedicalRecord[] } as ApiResponse<MedicalRecord[]>)))
    );
    return forkJoin(calls).pipe(
      map(results => ([] as MedicalRecord[]).concat(...results.map(r => r?.data ?? [])))
    );
  }

  getAllRecords(status?: string, search?: string): Observable<ApiResponse<MedicalRecord[]>> {
    const params: string[] = [];
    if (status) params.push(`status=${encodeURIComponent(status)}`);
    if (search) params.push(`search=${encodeURIComponent(search)}`);
    const qs = params.length ? `?${params.join('&')}` : '';
    return this.http.get<ApiResponse<MedicalRecord[]>>(`${BASE}/records${qs}`);
  }

  createRecord(
    patientId: number,
    payload: { diagnosis: string; treatment?: string | null; date?: string | null }
  ): Observable<ApiResponse<MedicalRecord>> {
    return this.http.post<ApiResponse<MedicalRecord>>(`${BASE}/patients/${patientId}/records`, payload);
  }

  updateRecord(
    recordId: number,
    payload: { status: string; treatment?: string | null }
  ): Observable<ApiResponse<MedicalRecord>> {
    return this.http.put<ApiResponse<MedicalRecord>>(`${BASE}/records/${recordId}`, payload);
  }
}
