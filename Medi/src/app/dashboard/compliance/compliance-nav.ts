import { NavItem } from '../../shared/layout/layout.component';

/** Sidebar shown on every Compliance Officer page. Edit here to update all compliance screens. */
export const COMPLIANCE_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard',  icon: 'bi-speedometer2',      route: '/compliance/dashboard',  group: 'Overview' },
  { label: 'Audit Log',  icon: 'bi-shield-check',      route: '/compliance/audit-log',  group: 'Compliance' },
  { label: 'Analytics',  icon: 'bi-bar-chart-line',    route: '/compliance/analytics',  group: 'Compliance' },
  { label: 'Patient Feedback', icon: 'bi-chat-square-text', route: '/compliance/feedback', group: 'Compliance' },
  { label: 'My Profile', icon: 'bi-person-circle',     route: '/compliance/profile',    group: 'Account' },
];
