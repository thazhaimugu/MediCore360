import { NavItem } from '../../shared/layout/layout.component';

/** Sidebar shown on every Doctor page. Edit here to update all doctor screens. */
export const DOCTOR_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard',       icon: 'bi-speedometer2',     route: '/doctor/dashboard',    group: 'Overview' },
  { label: 'My Patients',     icon: 'bi-people',           route: '/doctor/patients',     group: 'Patients' },
  { label: 'Medical Records', icon: 'bi-file-medical',     route: '/doctor/records',      group: 'Patients' },
  { label: 'Prescriptions',   icon: 'bi-capsule-pill',     route: '/doctor/prescriptions', group: 'Patients' },
  { label: 'My Appointments', icon: 'bi-calendar2-check',  route: '/doctor/appointments', group: 'Appointments' },
  { label: 'My Availability', icon: 'bi-clock-history',    route: '/doctor/availability', group: 'Appointments' },
  { label: 'Pending Requests', icon: 'bi-hourglass-split',  route: '/doctor/pending-requests', group: 'Complaints' },
  { label: 'All Complaints',   icon: 'bi-chat-square-text', route: '/doctor/complaints',       group: 'Complaints' },
  { label: 'My Profile',       icon: 'bi-person-vcard',     route: '/doctor/profile',                    group: 'Account' },
];
