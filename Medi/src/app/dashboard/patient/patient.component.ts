import { Component, OnInit, inject } from '@angular/core';
import { Router } from '@angular/router';
import { SharedModule } from '../../shared/shared-module';
import { AuthService } from '../../core/services/auth.service';
import { UserResponse } from '../../core/models/auth.models';
import { PATIENT_NAV_ITEMS } from './patient-nav';

interface ActionCard {
  title: string;
  desc: string;
  icon: string;
  tone: 'red' | 'blue' | 'yellow' | 'green';
  route: string;
}

@Component({
  selector: 'app-patient',
  standalone: true,
  imports: [SharedModule],
  templateUrl: './patient.component.html',
  styleUrls: ['./patient.component.css']
})
export class PatientComponent implements OnInit {
  navItems = PATIENT_NAV_ITEMS;

  user: UserResponse | null = null;
  unreadCount = 0;

  actions: ActionCard[] = [
    { title: 'Report a Problem', desc: 'Tell your doctor about symptoms',  icon: 'bi-plus-lg',          tone: 'red',    route: '/patient/problems/new' },
    { title: 'My Records',       desc: 'View visits, diagnoses & treatment', icon: 'bi-clipboard2-pulse', tone: 'blue',   route: '/patient/records' },
    { title: 'My Complaints',    desc: 'Track submissions & responses',     icon: 'bi-chat-square-text', tone: 'yellow', route: '/patient/problems' },
    { title: 'My Profile',       desc: 'Update personal & clinical info',   icon: 'bi-person-gear',      tone: 'green',  route: '/patient/profile' },
  ];

  private auth = inject(AuthService);
  private router = inject(Router);

  goTo(route: string) { this.router.navigateByUrl(route); }

  ngOnInit() {
    this.user = this.auth.getUser();
  }

  /** "Good morning" / "Good afternoon" / "Good evening" based on local time. */
  get greeting(): string {
    const h = new Date().getHours();
    if (h < 12) return 'Good morning';
    if (h < 17) return 'Good afternoon';
    return 'Good evening';
  }

  get firstName(): string {
    return this.user?.name?.split(' ')[0] ?? 'there';
  }
}
