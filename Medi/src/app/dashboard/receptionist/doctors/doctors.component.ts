import { ChangeDetectionStrategy, ChangeDetectorRef, Component, OnInit, inject } from '@angular/core';
import { SharedModule } from '../../../shared/shared-module';
import { AppointmentService, DoctorProfileResponse } from '../../../core/services/appointment.service';
import { RECEPTIONIST_NAV_ITEMS } from '../receptionist-nav';

@Component({
  selector: 'app-receptionist-doctors',
  standalone: true,
  imports: [SharedModule],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './doctors.component.html',
})
export class ReceptionistDoctorsComponent implements OnInit {
  navItems = RECEPTIONIST_NAV_ITEMS;
  loading = false;
  errorMsg = '';
  doctors: DoctorProfileResponse[] = [];
  search = '';

  private appointments = inject(AppointmentService);
  private cdr = inject(ChangeDetectorRef);

  ngOnInit(): void {
    this.load();
  }

  load(): void {
    this.loading = true;
    this.errorMsg = '';
    this.appointments.getDoctorProfiles().subscribe({
      next: (res: any) => {
        this.doctors = res?.data ?? [];
        this.loading = false;
        this.cdr.detectChanges();
      },
      error: () => {
        this.loading = false;
        this.errorMsg = 'Failed to load doctors.';
        this.cdr.detectChanges();
      },
    });
  }

  get filtered() {
    const q = this.search.trim().toLowerCase();
    if (!q) return this.doctors;
    return this.doctors.filter(d =>
      d.name?.toLowerCase().includes(q) ||
      d.specialization?.toLowerCase().includes(q) ||
      d.contactInfo?.toLowerCase().includes(q)
    );
  }
}
