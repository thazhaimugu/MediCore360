import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { NgForm } from '@angular/forms';
import { Router } from '@angular/router';
import { SharedModule } from '../../../shared/shared-module';
import { AuthService } from '../../../core/services/auth.service';
import { UserResponse } from '../../../core/models/auth.models';
import {
  AppointmentService,
  DoctorProfileResponse,
} from '../../../core/services/appointment.service';
import { DOCTOR_NAV_ITEMS } from '../doctor-nav';

interface ProfileForm {
  name: string;
  specialization: string;
  qualifications: string;
  experienceYears: number | null;
  bio: string;
  contactInfo: string;
}

const EMPTY_FORM: ProfileForm = {
  name: '',
  specialization: '',
  qualifications: '',
  experienceYears: null,
  bio: '',
  contactInfo: '',
};

@Component({
  selector: 'app-doctor-profile',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css'],
})
export class DoctorProfileComponent implements OnInit {
  navItems = DOCTOR_NAV_ITEMS;
  user: UserResponse | null = null;

  loading = false;
  saving = false;
  editing = false;
  /** True when the loaded profile still has the IAM-seeded defaults (e.g. specialization = "Not Specified"). */
  isStubProfile = false;
  /** True when GET returned 404 — profile has never been created. */
  needsCreate = false;

  errorMessage = '';
  successMessage = '';
  fieldErrors: { [k: string]: string } = {};

  profile: DoctorProfileResponse | null = null;
  form: ProfileForm = { ...EMPTY_FORM };
  private original: ProfileForm = { ...EMPTY_FORM };

  /** Common specialization options — also accepts free text via `Other`. */
  specializationOptions = [
    'General Physician',
    'Cardiology',
    'Dermatology',
    'Endocrinology',
    'Gastroenterology',
    'Neurology',
    'Oncology',
    'Orthopedics',
    'Pediatrics',
    'Psychiatry',
    'Pulmonology',
    'Radiology',
    'Surgery',
    'Urology',
    'Other',
  ];

  private auth = inject(AuthService);
  private appts = inject(AppointmentService);
  private router = inject(Router);
  private cdr = inject(ChangeDetectorRef);

  changePassword(): void { this.router.navigateByUrl('/change-password'); }

  ngOnInit(): void {
    this.user = this.auth.getUser();
    this.load();
  }

  /* ── Data ─────────────────────────────────────────── */
  load(): void {
    this.loading = true;
    this.errorMessage = '';
    this.successMessage = '';

    this.appts.getMyDoctorProfile().subscribe({
      next: res => {
        this.loading = false;
        this.profile = res?.data ?? null;
        this.needsCreate = !this.profile;
        this.isStubProfile = this.profile
          ? (this.profile.specialization === 'Not Specified' || !this.profile.specialization)
          : true;
        this.resetFormFromProfile();
        this.original = { ...this.form };
        this.cdr.detectChanges();
      },
      error: (err: HttpErrorResponse) => {
        this.loading = false;
        if (err.status === 404) {
          // No profile yet — let them create one.
          this.profile = null;
          this.needsCreate = true;
          this.isStubProfile = true;
          this.resetFormFromProfile();
          this.original = { ...this.form };
        } else if (err.status === 401) {
          this.errorMessage = 'Your session has expired. Please sign in again.';
        } else {
          this.errorMessage = this.extractError(err, 'Could not load your profile.');
        }
        this.cdr.detectChanges();
      },
    });
  }

  /* ── Edit / save ──────────────────────────────────── */
  startEdit(): void {
    this.editing = true;
    this.successMessage = '';
    this.errorMessage = '';
    this.fieldErrors = {};
    this.original = { ...this.form };
  }

  discard(): void {
    this.form = { ...this.original };
    this.editing = false;
    this.fieldErrors = {};
  }

  save(form: NgForm): void {
    this.errorMessage = '';
    this.successMessage = '';
    this.fieldErrors = {};

    if (!this.validate()) {
      Object.values(form.controls).forEach(c => c.markAsTouched());
      return;
    }

    this.saving = true;
    this.appts.upsertMyDoctorProfile({
      name: this.form.name.trim(),
      specialization: this.form.specialization.trim(),
      qualifications: this.nullIfBlank(this.form.qualifications),
      experienceYears: this.form.experienceYears ?? 0,
      bio: this.nullIfBlank(this.form.bio),
      contactInfo: this.nullIfBlank(this.form.contactInfo),
    }).subscribe({
      next: res => {
        this.saving = false;
        this.profile = res?.data ?? this.profile;
        this.needsCreate = false;
        this.isStubProfile = this.profile?.specialization === 'Not Specified';
        this.resetFormFromProfile();
        this.original = { ...this.form };
        this.editing = false;
        this.successMessage = this.needsCreate ? 'Profile created.' : 'Profile saved.';
        setTimeout(() => { this.successMessage = ''; this.cdr.detectChanges(); }, 2500);
        this.cdr.detectChanges();
      },
      error: (err: HttpErrorResponse) => {
        this.saving = false;
        this.errorMessage = this.extractError(err, 'Could not save your profile.');
        this.cdr.detectChanges();
      },
    });
  }

  /* ── Helpers ──────────────────────────────────────── */
  initials(name: string | null | undefined): string {
    return (name ?? '').split(' ').map(w => w[0]).join('').substring(0, 2).toUpperCase() || 'DR';
  }

  hasChanges(): boolean {
    return JSON.stringify(this.form) !== JSON.stringify(this.original);
  }

  experienceLabel(): string {
    const y = this.profile?.experienceYears ?? 0;
    if (y === 0) return 'New to practice';
    if (y === 1) return '1 year';
    return `${y} years`;
  }

  private resetFormFromProfile(): void {
    if (!this.profile) {
      this.form = {
        ...EMPTY_FORM,
        name: this.user?.name ?? '',
      };
      return;
    }
    this.form = {
      name:             this.profile.name ?? '',
      specialization:   this.profile.specialization ?? '',
      qualifications:   this.profile.qualifications ?? '',
      experienceYears:  this.profile.experienceYears ?? 0,
      bio:              this.profile.bio ?? '',
      contactInfo:      this.profile.contactInfo ?? '',
    };
  }

  private validate(): boolean {
    const err: { [k: string]: string } = {};
    if (!this.form.name.trim()) err['name'] = 'Name is required.';
    else if (this.form.name.length > 200) err['name'] = 'Name cannot exceed 200 characters.';

    if (!this.form.specialization.trim()) err['specialization'] = 'Specialization is required.';
    else if (this.form.specialization.length > 200) err['specialization'] = 'Specialization cannot exceed 200 characters.';

    const y = this.form.experienceYears ?? 0;
    if (y < 0 || y > 60) err['experienceYears'] = 'Years must be between 0 and 60.';

    if ((this.form.qualifications || '').length > 500) err['qualifications'] = 'Qualifications cannot exceed 500 characters.';
    if ((this.form.bio || '').length > 1000)            err['bio'] = 'Bio cannot exceed 1000 characters.';
    if ((this.form.contactInfo || '').length > 500)     err['contactInfo'] = 'Contact info cannot exceed 500 characters.';

    this.fieldErrors = err;
    return Object.keys(err).length === 0;
  }

  private nullIfBlank(v: string | null | undefined): string | null {
    const t = (v ?? '').trim();
    return t.length ? t : null;
  }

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
