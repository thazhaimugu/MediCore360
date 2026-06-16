import { NavItem } from '../../shared/layout/layout.component';

/**
 * Sidebar navigation shared by every Patient page (dashboard, profile, etc.)
 * so the same grouped menu renders everywhere with the correct active state.
 */
export const PATIENT_NAV_ITEMS: NavItem[] = [
  { group: 'OVERVIEW', label: 'Dashboard',           icon: 'bi-grid-1x2',         route: '/patient/dashboard' },

  { group: 'CLINICAL', label: 'My Records',          icon: 'bi-file-medical',     route: '/patient/records' },
  { group: 'CLINICAL', label: 'My Prescriptions',    icon: 'bi-capsule',          route: '/patient/prescriptions' },
  { group: 'CLINICAL', label: 'My Complaints',        icon: 'bi-chat-square-text', route: '/patient/problems' },
  { group: 'CLINICAL', label: 'My Appointments',     icon: 'bi-calendar2-check',  route: '/patient/appointments' },
  { group: 'CLINICAL', label: 'Request Appointment', icon: 'bi-calendar-plus',    route: '/patient/request-appointment' },

  { group: 'BILLING',  label: 'My Bills',            icon: 'bi-receipt',          route: '/patient/billing' },

  { group: 'ACCOUNT',  label: 'My Profile',          icon: 'bi-person-vcard',     route: '/patient/profile' },
];
