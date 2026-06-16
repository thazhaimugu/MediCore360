import { NavItem } from '../../shared/layout/layout.component';

/** Sidebar shown on every Receptionist page. Edit here to update all receptionist screens. */
export const RECEPTIONIST_NAV_ITEMS: NavItem[] = [
  { label: 'Dashboard',         icon: 'bi-grid-1x2',         route: '/receptionist/dashboard',         group: 'Overview' },
  { label: 'Patient Requests',  icon: 'bi-envelope-paper',   route: '/receptionist/requests',          group: 'Appointments' },
  { label: 'Book Appointment',  icon: 'bi-calendar-plus',    route: '/receptionist/book-appointment',  group: 'Appointments' },
  { label: 'All Appointments',  icon: 'bi-calendar2-check',  route: '/receptionist/appointments',      group: 'Appointments' },
  { label: 'All Doctors',       icon: 'bi-person-vcard',     route: '/receptionist/doctors',           group: 'Staff' },
  { label: 'All Patients',      icon: 'bi-people',           route: '/receptionist/patients',          group: 'Patients' },
  { label: 'Invoices',          icon: 'bi-receipt',          route: '/receptionist/invoices',          group: 'Billing' },
  { label: 'Payments',          icon: 'bi-credit-card',      route: '/receptionist/payments',          group: 'Billing' },
  { label: 'My Profile',        icon: 'bi-person-circle',    route: '/receptionist/profile',           group: 'Account' },
];
