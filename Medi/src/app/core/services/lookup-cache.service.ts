import { Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import { map, shareReplay } from 'rxjs/operators';
import { AppointmentService, DoctorProfileResponse } from './appointment.service';
import { PatientProfile, PatientService } from './patient.service';

@Injectable({ providedIn: 'root' })
export class LookupCacheService {
  private readonly TTL_MS = 5 * 60 * 1000;

  private doctors:      { obs: Observable<DoctorProfileResponse[]>; until: number } | null = null;
  private patients:     { obs: Observable<PatientLookupItem[]>;     until: number } | null = null;
  private patientsFull: { obs: Observable<PatientProfile[]>;        until: number } | null = null;

  constructor(
    private appointments: AppointmentService,
    private patientSvc: PatientService,
  ) {}

  doctors$(): Observable<DoctorProfileResponse[]> {
    if (this.doctors && this.doctors.until > Date.now()) {
      return this.doctors.obs;
    }
    const obs = this.appointments.getDoctorProfiles().pipe(
      map(res => res?.data ?? []),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.doctors = { obs, until: Date.now() + this.TTL_MS };
    return obs;
  }

  patientNames$(): Observable<PatientLookupItem[]> {
    if (this.patients && this.patients.until > Date.now()) {
      return this.patients.obs;
    }
    const obs = this.patientSvc.searchPatients(1, 500).pipe(
      map((res: any) => {
        const items = (res?.data?.items ?? []) as any[];
        return items.map(p => ({ patientID: p.patientID, name: p.name ?? '—' }));
      }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.patients = { obs, until: Date.now() + this.TTL_MS };
    return obs;
  }

  patientsFull$(): Observable<PatientProfile[]> {
    if (this.patientsFull && this.patientsFull.until > Date.now()) {
      return this.patientsFull.obs;
    }
    const obs = this.patientSvc.searchPatients(1, 500).pipe(
      map((res: any) => (res?.data?.items ?? []) as PatientProfile[]),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    this.patientsFull = { obs, until: Date.now() + this.TTL_MS };
    return obs;
  }

  patientNameMap$(): Observable<Map<number, string>> {
    return this.patientNames$().pipe(
      map(list => {
        const m = new Map<number, string>();
        for (const p of list) m.set(p.patientID, p.name);
        return m;
      }),
    );
  }

  doctorNameMap$(): Observable<Map<number, string>> {
    return this.doctors$().pipe(
      map(list => {
        const m = new Map<number, string>();
        for (const d of list) m.set(d.doctorId, d.name);
        return m;
      }),
    );
  }

  invalidateDoctors():  void { this.doctors  = null; }
  invalidatePatients(): void { this.patients = null; this.patientsFull = null; }
  invalidateAll(): void {
    this.invalidateDoctors();
    this.invalidatePatients();
  }
}

export interface PatientLookupItem {
  patientID: number;
  name: string;
}
