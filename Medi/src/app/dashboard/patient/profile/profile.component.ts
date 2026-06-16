import { ChangeDetectionStrategy, ChangeDetectorRef, Component, ElementRef, OnInit, ViewChild, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Router } from '@angular/router';
import { finalize, timeout } from 'rxjs/operators';
import { SharedModule } from '../../../shared/shared-module';
import { AuthService } from '../../../core/services/auth.service';
import { UserResponse } from '../../../core/models/auth.models';
import {
  MedicalRecord,
  PatientProfile,
  PatientService,
  UpdateMyProfileRequest,
} from '../../../core/services/patient.service';
import { PATIENT_NAV_ITEMS } from '../patient-nav';

interface ProfileForm {
  name: string;
  phone: string;
  homeAddress: string;
  emergencyContact: string;
  dateOfBirth: string;     // yyyy-MM-dd
  gender: string;
  bloodGroup: string;
  medicalHistory: string;
}

const EMPTY_FORM: ProfileForm = {
  name: '',
  phone: '',
  homeAddress: '',
  emergencyContact: '',
  dateOfBirth: '',
  gender: '',
  bloodGroup: '',
  medicalHistory: '',
};

@Component({
  selector: 'app-patient-profile',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css'],
})
export class PatientProfileComponent implements OnInit {
  navItems = PATIENT_NAV_ITEMS;
  user: UserResponse | null = null;
  unreadCount = 0;

  loading = false;
  saving = false;
  editing = false;
  errorMessage = '';
  successMessage = '';
  warningMessage = '';

  discardedFlash = false;

  fieldErrors: { name?: string; phone?: string; dateOfBirth?: string } = {};

  profile: PatientProfile | null = null;

  records: MedicalRecord[] = [];
  recordsLoading = false;

  form: ProfileForm = { ...EMPTY_FORM };

  private original: ProfileForm = { ...EMPTY_FORM };

  readonly today = new Date().toISOString().substring(0, 10);

  genderOptions     = ['Male', 'Female', 'Other', 'Prefer not to say'];
  bloodGroupOptions = ['A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];

  @ViewChild('pageTop') pageTopRef?: ElementRef<HTMLElement>;

  private auth = inject(AuthService);
  private patient = inject(PatientService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  changePassword(): void { this.router.navigateByUrl('/change-password'); }

  ngOnInit() {
    this.user = this.auth.getUser();
    this.load();
  }

  load() {
    this.loading = true;
    this.errorMessage = '';
    this.patient.getMyProfile().subscribe({
      next: res => {
        this.loading = false;
        this.profile = res?.data ?? null;
        this.resetFormFromProfile();
        this.original = { ...this.form };
        if (this.profile?.patientID) this.loadRecords(this.profile.patientID);
        this.cdr.detectChanges();
      },
      error: (err: HttpErrorResponse) => {
        this.loading = false;
        if (err.status === 401) {
          this.errorMessage = 'Your session has expired. Please sign in again.';
        }
        this.original = { ...this.form };
        console.warn('[My Profile] Profile fetch failed', err);
        this.cdr.detectChanges();
      },
    });
  }

  private loadRecords(patientId: number): void {
    this.recordsLoading = true;
    this.patient.getRecordsByPatient(patientId).subscribe({
      next: res => {
        this.recordsLoading = false;
        this.records = (res?.data ?? []).sort(
          (a, b) => new Date(b.date).getTime() - new Date(a.date).getTime()
        );
        this.cdr.detectChanges();
      },
      error: () => { this.recordsLoading = false; this.cdr.detectChanges(); }
    });
  }

  recordStatusPill(s: string): string {
    const m: Record<string, string> = { Active: 'pill-d', 'Follow-up': 'pill-a', Closed: 'pill-x' };
    return m[s] ?? 'pill-x';
  }

  private resetFormFromProfile() {
    const p = this.profile;
    this.form = {
      name:             p?.name ?? this.user?.name ?? '',
      phone:            p?.phone ?? this.user?.phone ?? '',
      homeAddress:      p?.homeAddress ?? '',
      emergencyContact: p?.emergencyContact ?? '',
      dateOfBirth:      p?.dob ? p.dob.substring(0, 10) : '',
      gender:           p?.gender ?? '',
      bloodGroup:       p?.bloodGroup ?? '',
      medicalHistory:   p?.medicalHistory ?? '',
    };
  }

  startEdit() {
    this.editing = true;
    this.successMessage = '';
    this.errorMessage = '';
    this.warningMessage = '';
    this.fieldErrors = {};
    this.original = { ...this.form };
  }

  cancelEdit() {
    this.resetFormFromProfile();
    this.original = { ...this.form };
    this.editing = false;
    this.errorMessage = '';
    this.warningMessage = '';
    this.fieldErrors = {};
    this.discardedFlash = false;
  }

  discardChanges() {
    if (!this.hasChanges) return;
    this.form = { ...this.original };
    this.fieldErrors = {};
    this.errorMessage = '';
    this.discardedFlash = true;
    setTimeout(() => { this.discardedFlash = false; }, 1600);
  }

  save() {
    this.errorMessage = '';
    this.successMessage = '';
    this.warningMessage = '';
    if (!this.validate()) {
      this.scrollToTop();
      return;
    }
    if (!this.hasChanges) {
      this.editing = false;
      return;
    }

    const newName = this.form.name.trim() || this.profile?.name || this.user?.name || '';
    const payload: UpdateMyProfileRequest = {
      name: newName,
      contactInfo: this.profile?.contactInfo ?? null,
      dob: this.form.dateOfBirth ? new Date(this.form.dateOfBirth).toISOString() : undefined,
      phone:            this.form.phone.trim() || null,
      homeAddress:      this.form.homeAddress.trim() || null,
      emergencyContact: this.form.emergencyContact.trim() || null,
      gender:           this.form.gender || null,
      bloodGroup:       this.form.bloodGroup || null,
      medicalHistory:   this.form.medicalHistory.trim() || null,
    };

    this.saving = true;
    this.patient.updateMyProfile(payload)
      .pipe(
        timeout(15000),
        finalize(() => { this.saving = false; this.cdr.detectChanges(); }),
      )
      .subscribe({
        next: res => {
          if (!res?.success) {
            this.errorMessage = res?.message ?? 'Could not save your profile. Please try again.';
            this.scrollToTop();
            return;
          }

          const dropped = this.fieldsDroppedByBackend(payload, res.data);

          this.profile = this.mergeProfile(res.data, payload);
          this.resetFormFromProfile();
          this.original = { ...this.form };
          this.editing = false;
          this.fieldErrors = {};
          this.discardedFlash = false;

          // Also update the IAM display name so users/lookup returns the new name too.
          this.auth.updateMyName(newName).subscribe();

          if (dropped.length > 0) {
            this.warningMessage =
              `Saved. Note: the Patient service is running an older build, so ${dropped.join(', ')} ` +
              `won't persist across sessions until the service is restarted (run swap-patient-api.bat).`;
          } else {
            this.successMessage = 'Profile updated successfully.';
            setTimeout(() => { this.successMessage = ''; this.cdr.detectChanges(); }, 4000);
          }
          this.scrollToTop();
          this.cdr.detectChanges();
        },
        error: (err: any) => {
          if (err?.name === 'TimeoutError') {
            this.errorMessage = 'Save timed out after 15 seconds. Check that Patient.API is running and try again.';
          } else {
            this.errorMessage = this.extractError(err as HttpErrorResponse, 'Could not save your profile. Please try again.');
          }
          this.scrollToTop();
          this.cdr.detectChanges();
        },
      });
  }

  private mergeProfile(
    received: PatientProfile | undefined,
    sent: UpdateMyProfileRequest,
  ): PatientProfile | null {
    if (!received && !this.profile) return null;
    const base: PatientProfile = received ?? (this.profile as PatientProfile);
    return {
      ...base,
      name:             sent.name?.trim()          || received?.name        || base.name,
      phone:            received?.phone            ?? sent.phone            ?? base.phone            ?? null,
      gender:           received?.gender           ?? sent.gender           ?? base.gender           ?? null,
      bloodGroup:       received?.bloodGroup       ?? sent.bloodGroup       ?? base.bloodGroup       ?? null,
      homeAddress:      received?.homeAddress      ?? sent.homeAddress      ?? base.homeAddress      ?? null,
      emergencyContact: received?.emergencyContact ?? sent.emergencyContact ?? base.emergencyContact ?? null,
      medicalHistory:   received?.medicalHistory   ?? sent.medicalHistory   ?? base.medicalHistory   ?? null,
      dob:              received?.dob              ?? sent.dob              ?? base.dob,
    };
  }

  private fieldsDroppedByBackend(
    sent: UpdateMyProfileRequest,
    received: PatientProfile | undefined,
  ): string[] {
    if (!received) return [];
    const dropped: string[] = [];
    const checks: Array<{ sentValue: unknown; received: unknown; label: string }> = [
      { sentValue: sent.phone,            received: received.phone,            label: 'Phone' },
      { sentValue: sent.gender,           received: received.gender,           label: 'Gender' },
      { sentValue: sent.bloodGroup,       received: received.bloodGroup,       label: 'Blood Group' },
      { sentValue: sent.homeAddress,      received: received.homeAddress,      label: 'Home Address' },
      { sentValue: sent.emergencyContact, received: received.emergencyContact, label: 'Emergency Contact' },
    ];
    for (const c of checks) {
      if (c.sentValue && c.received === undefined) dropped.push(c.label);
    }
    return dropped;
  }

  private validate(): boolean {
    this.fieldErrors = {};
    let ok = true;

    if (!this.form.name.trim()) {
      this.fieldErrors.name = 'Full name is required.';
      ok = false;
    } else if (this.form.name.trim().length < 2) {
      this.fieldErrors.name = 'Name must be at least 2 characters.';
      ok = false;
    }

    if (this.form.phone && !/^[0-9]{10}$/.test(this.form.phone.trim())) {
      this.fieldErrors.phone = 'Phone must be a 10-digit number (digits only).';
      ok = false;
    }
    if (this.form.dateOfBirth) {
      const dob = new Date(this.form.dateOfBirth);
      if (isNaN(dob.getTime())) {
        this.fieldErrors.dateOfBirth = 'Date of birth is not a valid date.';
        ok = false;
      } else if (dob > new Date()) {
        this.fieldErrors.dateOfBirth = 'Date of birth cannot be in the future.';
        ok = false;
      }
    }

    if (!ok) {
      this.errorMessage = 'Please fix the highlighted fields and try again.';
    }
    return ok;
  }

  private scrollToTop() {
    setTimeout(() => this.pageTopRef?.nativeElement?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }

  get hasChanges(): boolean {
    const a = this.form, b = this.original;
    return (
      a.name             !== b.name ||
      a.phone            !== b.phone ||
      a.homeAddress      !== b.homeAddress ||
      a.emergencyContact !== b.emergencyContact ||
      a.dateOfBirth      !== b.dateOfBirth ||
      a.gender           !== b.gender ||
      a.bloodGroup       !== b.bloodGroup ||
      a.medicalHistory   !== b.medicalHistory
    );
  }

  get canSave(): boolean {
    return this.editing && this.hasChanges && !this.saving;
  }

  get initial(): string {
    return (this.profile?.name ?? this.user?.name ?? '?').charAt(0).toUpperCase();
  }
  show(v: string | null | undefined): string {
    return v && v.trim().length ? v : '—';
  }
  get displayPhone()    { return this.show(this.profile?.phone ?? this.user?.phone); }
  get displayAddress()  { return this.show(this.profile?.homeAddress); }
  get displayEmergency(){ return this.show(this.profile?.emergencyContact); }
  get displayGender()   { return this.show(this.profile?.gender); }
  get displayBlood()    { return this.show(this.profile?.bloodGroup); }
  get displayHistory()  { return this.show(this.profile?.medicalHistory); }
  get displayDob()      { return this.profile?.dob ?? null; }

  private extractError(err: any, fallback: string): string {
    const e = err?.error;
    if (!e) return fallback;
    if (Array.isArray(e.errors) && e.errors.length) {
      return e.errors.map((x: any) => x.message ?? x).join(' ');
    }
    if (e.errors && typeof e.errors === 'object') {
      const msgs = ([] as string[]).concat(...(Object.values(e.errors) as string[][]));
      if (msgs.length) return msgs.join(' ');
    }
    return e.message ?? e.title ?? fallback;
  }
}
