import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { ApiResponse } from '../models/auth.models';

const BASE = '/api';

export type PatientRequestStatus = 'Pending' | 'Assigned' | 'Completed' | 'Cancelled';

export type AppointmentStatus = 'Scheduled' | 'Confirmed' | 'Completed' | 'Rescheduled';

export interface CreatePatientRequestPayload {
  problemDescription: string;
  preferredSpecialization?: string;
}

export interface PatientRequestResponse {
  patientRequestId: number;
  patientId: number;
  problemDescription: string;
  preferredSpecialization?: string | null;
  status: PatientRequestStatus | number;
  assignedDoctorId?: number | null;
  appointmentId?: number | null;
  receptionistNotes?: string | null;
  doctorNotes?: string | null;
  createdAtUtc: string;
}

export interface AppointmentResponse {
  appointmentId: number;
  patientId: number;
  doctorId: number;
  date: string;
  time: string;
  status: AppointmentStatus | number;
  cancellationReason?: string | null;
}

export interface DoctorAvailability {
  doctorAvailabilityId: number;
  doctorId: number;
  availableDate: string;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
  totalSlots: number;
  bookedSlots: number;
  availableSlots: number;
  isActive: boolean;
}


export interface CreateAvailabilityPayload {
  availableDate: string;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
}

export interface UpdateAvailabilityPayload extends CreateAvailabilityPayload {
  isActive: boolean;
}

export interface AvailableSlot {
  time: string;
  isBooked: boolean;
}

export interface DoctorProfileResponse {
  doctorId: number;
  userId?: number | null;
  name: string;
  specialization: string;
  qualifications?: string | null;
  experienceYears: number;
  bio?: string | null;
  contactInfo?: string | null;
}

export interface UpdateDoctorProfilePayload {
  name: string;
  specialization: string;
  qualifications?: string | null;
  experienceYears: number;
  bio?: string | null;
  contactInfo?: string | null;
}

@Injectable({ providedIn: 'root' })
export class AppointmentService {
  constructor(private http: HttpClient) {}

  createPatientRequest(payload: CreatePatientRequestPayload): Observable<ApiResponse<PatientRequestResponse>> {
    return this.http.post<ApiResponse<PatientRequestResponse>>(`${BASE}/patientrequests`, payload);
  }

  getMyPatientRequests(): Observable<ApiResponse<PatientRequestResponse[]>> {
    return this.http.get<ApiResponse<PatientRequestResponse[]>>(`${BASE}/patientrequests/mine`);
  }

  getAssignedComplaints(): Observable<ApiResponse<PatientRequestResponse[]>> {
    return this.http.get<ApiResponse<PatientRequestResponse[]>>(`${BASE}/patientrequests/assigned`);
  }

  getPatientRequestById(id: number): Observable<ApiResponse<PatientRequestResponse>> {
    return this.http.get<ApiResponse<PatientRequestResponse>>(`${BASE}/patientrequests/${id}`);
  }

  respondToComplaint(id: number, payload: { doctorNotes: string; markAsCompleted: boolean }):
      Observable<ApiResponse<PatientRequestResponse>> {
    return this.http.put<ApiResponse<PatientRequestResponse>>(`${BASE}/patientrequests/${id}/respond`, payload);
  }

  getAppointmentsByPatient(patientId: number): Observable<ApiResponse<AppointmentResponse[]>> {
    return this.http.get<ApiResponse<AppointmentResponse[]>>(`${BASE}/appointments?patientId=${patientId}`);
  }

  getDoctorProfiles(): Observable<ApiResponse<DoctorProfileResponse[]>> {
    return this.http.get<ApiResponse<DoctorProfileResponse[]>>(`${BASE}/doctorprofiles`);
  }

  getMyDoctorProfile(): Observable<ApiResponse<DoctorProfileResponse>> {
    return this.http.get<ApiResponse<DoctorProfileResponse>>(`${BASE}/doctorprofiles/profile`);
  }

  upsertMyDoctorProfile(payload: UpdateDoctorProfilePayload): Observable<ApiResponse<DoctorProfileResponse>> {
    return this.http.put<ApiResponse<DoctorProfileResponse>>(`${BASE}/doctorprofiles/profile`, payload);
  }

  getAllAppointments(filters: {
    patientId?: number; doctorId?: number; status?: AppointmentStatus;
    dateFrom?: string; dateTo?: string;
  } = {}): Observable<ApiResponse<AppointmentResponse[]>> {
    const params: string[] = [];
    if (filters.patientId != null) params.push(`patientId=${filters.patientId}`);
    if (filters.doctorId  != null) params.push(`doctorId=${filters.doctorId}`);
    if (filters.status)            params.push(`status=${encodeURIComponent(filters.status)}`);
    if (filters.dateFrom)          params.push(`dateFrom=${filters.dateFrom}`);
    if (filters.dateTo)            params.push(`dateTo=${filters.dateTo}`);
    const qs = params.length ? `?${params.join('&')}` : '';
    return this.http.get<ApiResponse<AppointmentResponse[]>>(`${BASE}/appointments${qs}`);
  }

  createAppointment(payload: {
    patientId: number; doctorId: number; date: string; time: string;
    doctorAvailabilityId?: number | null;
  }): Observable<ApiResponse<AppointmentResponse>> {
    return this.http.post<ApiResponse<AppointmentResponse>>(`${BASE}/appointments`, payload);
  }

  cancelAppointment(id: number, cancellationReason?: string): Observable<ApiResponse<AppointmentResponse>> {
    return this.http.put<ApiResponse<AppointmentResponse>>(`${BASE}/appointments/${id}/cancel`, { cancellationReason });
  }

  rescheduleAppointment(id: number, newDate: string, newTime: string): Observable<ApiResponse<AppointmentResponse>> {
    return this.http.put<ApiResponse<AppointmentResponse>>(
      `${BASE}/appointments/${id}/reschedule`,
      { newDate, newTime }
    );
  }

  completeAppointment(id: number): Observable<ApiResponse<AppointmentResponse>> {
    return this.http.put<ApiResponse<AppointmentResponse>>(`${BASE}/appointments/${id}/complete`, {});
  }

  listAvailability(filters: {
    doctorId?: number; dateFrom?: string; dateTo?: string; activeOnly?: boolean;
  } = {}): Observable<ApiResponse<DoctorAvailability[]>> {
    const params: string[] = [];
    if (filters.doctorId  != null) params.push(`doctorId=${filters.doctorId}`);
    if (filters.dateFrom)          params.push(`dateFrom=${filters.dateFrom}`);
    if (filters.dateTo)            params.push(`dateTo=${filters.dateTo}`);
    if (filters.activeOnly != null) params.push(`activeOnly=${filters.activeOnly}`);
    const qs = params.length ? `?${params.join('&')}` : '';
    return this.http.get<ApiResponse<DoctorAvailability[]>>(`${BASE}/doctoravailability${qs}`);
  }

  getSlots(doctorId: number, date: string): Observable<ApiResponse<AvailableSlot[]>> {
    return this.http.get<ApiResponse<AvailableSlot[]>>(`${BASE}/doctoravailability/${doctorId}/slots?date=${date}`);
  }

  createAvailability(payload: CreateAvailabilityPayload): Observable<ApiResponse<DoctorAvailability>> {
    return this.http.post<ApiResponse<DoctorAvailability>>(`${BASE}/doctoravailability`, payload);
  }

  updateAvailability(id: number, payload: UpdateAvailabilityPayload): Observable<ApiResponse<DoctorAvailability>> {
    return this.http.put<ApiResponse<DoctorAvailability>>(`${BASE}/doctoravailability/${id}`, payload);
  }

  deleteAvailability(id: number): Observable<void> {
    return this.http.delete<void>(`${BASE}/doctoravailability/${id}`);
  }
}
