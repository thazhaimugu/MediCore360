import { NavItem } from '../../shared/layout/layout.component';

/** Sidebar shown on every Nurse page. */
export const NURSE_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard',   icon: 'bi-speedometer2',     route: '/nurse/dashboard',  group: 'Overview' },
  { label: 'Patients',    icon: 'bi-people',           route: '/nurse/patients',   group: 'Clinical' },
  { label: 'Care Plans',  icon: 'bi-clipboard2-heart', route: '/nurse/care-plans', group: 'Clinical' },
  { label: 'Vitals',      icon: 'bi-heart-pulse',      route: '/nurse/vitals',     group: 'Clinical' },
  { label: 'My Profile',  icon: 'bi-person-circle',    route: '/nurse/profile',    group: 'Account' },
];
