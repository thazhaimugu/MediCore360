import { Component, OnInit, inject } from '@angular/core';
import { SharedModule } from '../../../shared/shared-module';
import { Router } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';
import { UserResponse } from '../../../core/models/auth.models';
import { RECEPTIONIST_NAV_ITEMS } from '../receptionist-nav';

@Component({
  selector: 'app-receptionist-profile',
  standalone: true,
  imports: [SharedModule],
  templateUrl: './profile.component.html',
  styleUrls: ['./profile.component.css'],
})
export class ReceptionistProfileComponent implements OnInit {
  navItems = RECEPTIONIST_NAV_ITEMS;
  user: UserResponse | null = null;

  private auth = inject(AuthService);
  private router = inject(Router);

  ngOnInit(): void {
    this.user = this.auth.getUser();
  }

  get initial(): string {
    const n = this.user?.name?.trim() ?? '';
    return n ? n.charAt(0).toUpperCase() : 'R';
  }

  get roleLabel(): string {
    return this.user?.roleName || this.user?.role || 'Receptionist';
  }

  get joinedOn(): string {
    return this.user?.createdAt ?? '';
  }

  signOut(): void { this.auth.logout(); }
  back(): void   { this.router.navigateByUrl('/receptionist/dashboard'); }
  changePassword(): void { this.router.navigateByUrl('/change-password'); }
}
