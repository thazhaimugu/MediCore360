import { Component, ElementRef, HostListener, Input, OnInit, OnDestroy, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';
import {
  NotificationResponse,
  NotificationService,
} from '../../core/services/notification.service';
import { UserResponse } from '../../core/models/auth.models';

export interface NavItem {
  label: string;
  icon: string;
  route: string;
  group?: string;
}

@Component({
  selector: 'app-layout',
  standalone: true,
  imports: [CommonModule],
  template: `
    <!-- ── Mobile backdrop ────────────────────── -->
    @if (mobileOpen) {
      <div class="sb-backdrop" (click)="closeMobile()"></div>
    }

    <!-- ── Sidebar ──────────────────────────────── -->
    <div class="sidebar" [class.mobile-open]="mobileOpen">
      <div class="sb-logo">
        <div class="sb-logo-ic">
          <img class="brand-logo-img" src="logo.svg" alt="MediCore360" />
        </div>
        <span>MediCore<span style="color:#4db6ad">360</span></span>
      </div>

      <div class="sb-nav">
        @for (item of navItems; track item; let i = $index) {
          @if ((item.group || roleLabel) !== (navItems[i - 1]?.group || (i ? roleLabel : null))) {
            <div class="sb-grp">
              {{ item.group || roleLabel }}
            </div>
          }
          <div class="sb-link" [class.sb-on]="isActive(item.route)" (click)="nav(item.route); closeMobile()">
            <i class="bi {{ item.icon }}"></i> {{ item.label }}
          </div>
        }
      </div>

      <div class="sb-foot">
        <div class="sb-user">
          <div class="sb-user-name">{{ user?.name }}</div>
          <div class="sb-user-role">{{ user?.roleName }}</div>
        </div>
        <button class="sb-signout" (click)="logout()">
          <i class="bi bi-box-arrow-left"></i>
          <span>Sign Out</span>
        </button>
      </div>
    </div>

    <!-- ── Topbar ───────────────────────────────── -->
    <div class="topbar">
      <!-- Hamburger — visible only on mobile -->
      <button class="sb-hamburger" type="button" aria-label="Open menu" (click)="toggleMobile($event)">
        <i class="bi bi-list"></i>
      </button>
      <span class="topbar-title">{{ pageTitle }}</span>

      <div class="topbar-actions">
        <!-- Bell -->
        <div class="tb-action" (click)="toggleBell($event)">
          <button class="tb-btn" type="button" aria-label="Notifications">
            <i class="bi bi-bell"></i>
            @if (unreadCount > 0) {
              <span class="tb-badge">{{ unreadCount > 99 ? '99+' : unreadCount }}</span>
            }
          </button>
          @if (bellOpen) {
            <div class="tb-dropdown" style="max-height:420px;overflow-y:auto;min-width:340px;">
              <div class="tb-dropdown-head d-flex justify-content-between align-items-center">
                <span>Notifications</span>
                @if (unreadCount > 0) {
                  <a
                    href="javascript:void(0)"
                    (click)="markAllRead($event)"
                    style="font-size:0.74rem;color:#0f766e;font-weight:600;text-decoration:none;"
                    >Mark all read</a
                  >
                }
              </div>
              @if (notifications.length === 0) {
                <div class="tb-dropdown-empty">
                  <i class="bi bi-bell-slash"></i>
                  <div>No new notifications</div>
                </div>
              }
              @for (n of notifications; track n) {
                <div
                  class="tb-profile-item"
                  [style.background]="n.isRead ? 'transparent' : '#f0fdfa'"
                  (click)="openNotification(n, $event)"
                >
                  <div style="flex:1;min-width:0;">
                    <div
                      style="font-size:0.86rem;font-weight:600;color:#0d4a45;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"
                    >
                      {{ n.title }}
                    </div>
                    <div
                      style="font-size:0.78rem;color:#475569;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;"
                    >
                      {{ n.message }}
                    </div>
                    <div style="font-size:0.7rem;color:#94a3b8;margin-top:2px;">
                      {{ n.createdAtUtc | date: 'dd MMM, HH:mm' }}
                    </div>
                  </div>
                  @if (!n.isRead) {
                    <span
                      style="width:8px;height:8px;border-radius:50%;background:#dc2626;flex-shrink:0;align-self:center;"
                    ></span>
                  }
                </div>
              }
            </div>
          }
        </div>

        <!-- Profile -->
        <div class="tb-action" (click)="toggleProfile($event)">
          <button class="tb-btn tb-avatar-btn" type="button" aria-label="Profile">
            <span class="tb-avatar">{{ initials }}</span>
          </button>
          @if (profileOpen) {
            <div class="tb-dropdown tb-dropdown-profile">
              <div class="tb-profile-head">
                <span class="tb-avatar tb-avatar-lg">{{ initials }}</span>
                <div>
                  <div class="tb-profile-name">{{ user?.name }}</div>
                  <div class="tb-profile-email">{{ user?.email }}</div>
                </div>
              </div>
              @if (profileRoute) {
                <div class="tb-profile-item" (click)="goToProfile()">
                  <i class="bi bi-person"></i> View profile
                </div>
              }
              <div class="tb-profile-item" (click)="logout()">
                <i class="bi bi-box-arrow-left"></i> Sign out
              </div>
            </div>
          }
        </div>
      </div>
    </div>

    <!-- ── Main content ─────────────────────────── -->
    <div class="main">
      <div class="content">
        <ng-content></ng-content>
      </div>
    </div>
  `,
})
export class LayoutComponent implements OnInit, OnDestroy {
  @Input() navItems: NavItem[] = [];
  @Input() roleLabel = 'Navigation';
  @Input() pageTitle = 'Dashboard';
  @Input() profileRoute: string | null = null;
  @Input() unreadCount = 0;

  user: UserResponse | null = null;
  initials = '';
  bellOpen = false;
  profileOpen = false;
  mobileOpen = false;

  notifications: NotificationResponse[] = [];
  private pollHandle: any = null;

  private authService = inject(AuthService);
  private notifications$ = inject(NotificationService);
  private router = inject(Router);
  private host = inject(ElementRef);

  ngOnInit() {
    this.user = this.authService.getUser();
    if (this.user?.name) {
      this.initials = this.user.name
        .split(' ')
        .map((w) => w[0])
        .join('')
        .substring(0, 2)
        .toUpperCase();
    }
    this.refreshNotifications();
    this.pollHandle = setInterval(() => this.refreshNotifications(), 60_000);
  }

  ngOnDestroy() {
    if (this.pollHandle) clearInterval(this.pollHandle);
  }

  refreshNotifications(): void {
    this.notifications$.getMine(undefined, undefined, 0, 10).subscribe({
      next: (res) => {
        this.notifications = res?.data ?? [];
      },
      error: () => {
        /* silent — notifications are non-critical */
      },
    });
    this.notifications$.getUnreadCount().subscribe({
      next: (res) => {
        this.unreadCount = res?.data ?? 0;
      },
      error: () => {},
    });
  }

  openNotification(n: NotificationResponse, e: Event): void {
    e.stopPropagation();
    if (n.isRead) return;
    this.notifications$.markAsRead(n.notificationId).subscribe({
      next: () => {
        n.isRead = true;
        this.unreadCount = Math.max(0, this.unreadCount - 1);
      },
    });
  }

  markAllRead(e: Event): void {
    e.stopPropagation();
    this.notifications$.markAllRead().subscribe({
      next: () => {
        this.notifications.forEach((n) => (n.isRead = true));
        this.unreadCount = 0;
      },
    });
  }

  isActive(route: string): boolean {
    const [path] = route.split('?');
    return this.router.url.split('?')[0] === path;
  }

  nav(route: string): void {
    const [path, query] = route.split('?');
    const queryParams: any = {};
    if (query)
      query.split('&').forEach((p) => {
        const [k, v] = p.split('=');
        queryParams[k] = v;
      });
    this.router.navigate([path], {
      queryParams: Object.keys(queryParams).length ? queryParams : undefined,
    });
  }

  toggleMobile(e?: Event) { e?.stopPropagation(); this.mobileOpen = !this.mobileOpen; }
  closeMobile()           { this.mobileOpen = false; }

  toggleBell(e: Event) {
    e.stopPropagation();
    this.bellOpen = !this.bellOpen;
    this.profileOpen = false;
  }
  toggleProfile(e: Event) {
    e.stopPropagation();
    this.profileOpen = !this.profileOpen;
    this.bellOpen = false;
  }

  goToProfile(): void {
    if (!this.profileRoute) return;
    this.profileOpen = false;
    this.router.navigateByUrl(this.profileRoute);
  }

  @HostListener('document:click', ['$event'])
  onDocClick(e: MouseEvent) {
    if (!this.host.nativeElement.contains(e.target)) {
      this.bellOpen = false;
      this.profileOpen = false;
      this.mobileOpen = false;
    }
  }

  logout(): void {
    this.authService.logout();
  }
}
