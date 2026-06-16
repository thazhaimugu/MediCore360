import { NavItem } from '../../shared/layout/layout.component';

/** Sidebar shown on every Admin page. Edit here to update all admin screens. */
export const ADMIN_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard',         icon: 'bi-speedometer2',    route: '/admin/dashboard',         group: 'Overview' },
  { label: 'Pending Approvals', icon: 'bi-person-check',    route: '/admin/pending-approvals', group: 'User Management' },
  { label: 'All Staff',         icon: 'bi-people',          route: '/admin/staff',             group: 'User Management' },
  { label: 'All Patients',      icon: 'bi-person-vcard',    route: '/admin/patients',          group: 'Patients' },
  { label: 'All Appointments',  icon: 'bi-calendar2-check', route: '/admin/appointments',      group: 'Appointments' },
  { label: 'Audit Log',         icon: 'bi-shield-check',    route: '/admin/audit-log',         group: 'Compliance' },
  { label: 'Analytics',         icon: 'bi-bar-chart-line',  route: '/admin/analytics',         group: 'Compliance' },
  { label: 'My Profile',        icon: 'bi-person-circle',   route: '/admin/profile',           group: 'Account' },
];
