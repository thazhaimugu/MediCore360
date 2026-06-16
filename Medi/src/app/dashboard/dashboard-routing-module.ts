import { NgModule } from '@angular/core';
import { RouterModule, Routes } from '@angular/router';

import { AdminComponent } from './admin/admin.component';
import { AdminProfileComponent } from './admin/profile/profile.component';
import { PendingApprovalsComponent } from './admin/pending-approvals/pending-approvals.component';
import { AllStaffComponent } from './admin/all-staff/all-staff.component';
import { AllPatientsComponent } from './admin/all-patients/all-patients.component';
import { AllComplaintsComponent } from './admin/all-complaints/all-complaints.component';
import { MedicalRecordsComponent } from './admin/medical-records/medical-records.component';
import { AllAppointmentsComponent } from './admin/all-appointments/all-appointments.component';
import { BookAppointmentComponent } from './admin/book-appointment/book-appointment.component';
import { AppointmentsOverviewComponent } from './admin/appointments-overview/appointments-overview.component';
import { AuditLogComponent } from './admin/audit-log/audit-log.component';
import { AnalyticsPageComponent } from './analytics/analytics-page.component';
import { PatientComponent } from './patient/patient.component';
import { PatientProfileComponent } from './patient/profile/profile.component';
import { RequestAppointmentComponent } from './patient/request-appointment/request-appointment.component';
import { PatientAppointmentsComponent } from './patient/appointments/appointments.component';
import { PatientProblemsComponent } from './patient/problems/problems.component';
import { PatientFeedbackComponent } from './patient/feedback/feedback.component';
import { NewProblemComponent } from './patient/problems/new/new-problem.component';
import { PatientRecordsComponent } from './patient/records/records.component';
import { PatientPrescriptionsComponent } from './patient/prescriptions/prescriptions.component';
import { PatientBillingComponent } from './patient/billing/billing.component';
import { ReceptionistComponent } from './receptionist/receptionist.component';
import { ReceptionistProfileComponent } from './receptionist/profile/profile.component';
import { InvoicesComponent } from './receptionist/invoices/invoices.component';
import { PaymentsComponent } from './receptionist/payments/payments.component';
import { ReceptionistDoctorsComponent } from './receptionist/doctors/doctors.component';
import { ReceptionistPatientsComponent } from './receptionist/patients/patients.component';
import { ReceptionistRequestsComponent } from './receptionist/requests/requests.component';
import { ReceptionistAppointmentsComponent } from './receptionist/appointments/appointments.component';
import { ReceptionistBookAppointmentComponent } from './receptionist/book-appointment/book-appointment.component';
import { ComplianceComponent } from './compliance/compliance.component';
import { ComplianceProfileComponent } from './compliance/profile/profile.component';
import { ComplianceAuditLogComponent } from './compliance/audit-log/compliance-audit-log.component';
import { ComplianceFeedbackComponent } from './compliance/feedback/compliance-feedback.component';
import { DoctorComponent } from './doctor/doctor.component';
import { DoctorAvailabilityComponent } from './doctor/availability/availability.component';
import { DoctorAppointmentsComponent } from './doctor/appointments/appointments.component';
import { DoctorPatientsComponent } from './doctor/patients/patients.component';
import { DoctorComplaintsComponent } from './doctor/complaints/complaints.component';
import { DoctorComplaintViewComponent } from './doctor/complaints/view/complaint-view.component';
import { DoctorPendingRequestsComponent } from './doctor/pending-requests/pending-requests.component';
import { DoctorRecordsComponent } from './doctor/records/records.component';
import { DoctorPrescriptionsComponent } from './doctor/prescriptions/prescriptions.component';
import { DoctorProfileComponent } from './doctor/profile/profile.component';
import { NurseComponent } from './nurse/nurse.component';
import { NurseProfileComponent } from './nurse/profile/profile.component';
import { NursePatientsComponent } from './nurse/patients/patients.component';
import { NurseCarePlansComponent } from './nurse/care-plans/care-plans.component';
import { NurseVitalsComponent } from './nurse/vitals/vitals.component';
import { authGuard, roleGuard } from '../core/guards/auth.guard';

// Each role-scoped route is protected by TWO guards listed in canActivate:
//   1. authGuard           -> "is the user logged in?" (redirects to /login if not)
//   2. roleGuard('admin')  -> "does the user have the right role?" (blocks cross-role URL access)
// Angular runs guards left-to-right; if authGuard fails, roleGuard never runs.
const routes: Routes = [
  { path: 'admin/dashboard',             component: AdminComponent,                  canActivate: [authGuard, roleGuard('admin')] },
  { path: 'admin/profile',               component: AdminProfileComponent,           canActivate: [authGuard, roleGuard('admin')] },
  { path: 'admin/pending-approvals',     component: PendingApprovalsComponent,       canActivate: [authGuard, roleGuard('admin')] },
  { path: 'admin/staff',                 component: AllStaffComponent,               canActivate: [authGuard, roleGuard('admin')] },
  { path: 'admin/patients',              component: AllPatientsComponent,            canActivate: [authGuard, roleGuard('admin')] },
  { path: 'admin/complaints',            component: AllComplaintsComponent,          canActivate: [authGuard, roleGuard('admin')] },
  { path: 'admin/records',               component: MedicalRecordsComponent,         canActivate: [authGuard, roleGuard('admin')] },
  { path: 'admin/appointments',          component: AllAppointmentsComponent,        canActivate: [authGuard, roleGuard('admin')] },
  { path: 'admin/book-appointment',      component: BookAppointmentComponent,        canActivate: [authGuard, roleGuard('admin')] },
  { path: 'admin/appointments-overview', component: AppointmentsOverviewComponent,   canActivate: [authGuard, roleGuard('admin')] },
  { path: 'admin/audit-log',             component: AuditLogComponent,               canActivate: [authGuard, roleGuard('admin')] },
  { path: 'admin/analytics',             component: AnalyticsPageComponent,          canActivate: [authGuard, roleGuard('admin')], data: { nav: 'admin' } },

  { path: 'patient/dashboard',           component: PatientComponent,                canActivate: [authGuard, roleGuard('patient')] },
  { path: 'patient/profile',             component: PatientProfileComponent,         canActivate: [authGuard, roleGuard('patient')] },
  { path: 'patient/request-appointment', component: RequestAppointmentComponent,     canActivate: [authGuard, roleGuard('patient')] },
  { path: 'patient/appointments',        component: PatientAppointmentsComponent,    canActivate: [authGuard, roleGuard('patient')] },
  { path: 'patient/problems',            component: PatientProblemsComponent,        canActivate: [authGuard, roleGuard('patient')] },
  { path: 'patient/problems/new',        component: NewProblemComponent,             canActivate: [authGuard, roleGuard('patient')] },
  { path: 'patient/feedback',            component: PatientFeedbackComponent,        canActivate: [authGuard, roleGuard('patient')] },
  { path: 'patient/records',             component: PatientRecordsComponent,         canActivate: [authGuard, roleGuard('patient')] },
  { path: 'patient/prescriptions',       component: PatientPrescriptionsComponent,   canActivate: [authGuard, roleGuard('patient')] },
  { path: 'patient/billing',            component: PatientBillingComponent,         canActivate: [authGuard, roleGuard('patient')] },

  { path: 'receptionist/dashboard',        component: ReceptionistComponent,                canActivate: [authGuard, roleGuard('receptionist')] },
  { path: 'receptionist/profile',          component: ReceptionistProfileComponent,         canActivate: [authGuard, roleGuard('receptionist')] },
  { path: 'receptionist/invoices',         component: InvoicesComponent,                    canActivate: [authGuard, roleGuard('receptionist')] },
  { path: 'receptionist/payments',         component: PaymentsComponent,                    canActivate: [authGuard, roleGuard('receptionist')] },
  { path: 'receptionist/doctors',          component: ReceptionistDoctorsComponent,         canActivate: [authGuard, roleGuard('receptionist')] },
  { path: 'receptionist/patients',         component: ReceptionistPatientsComponent,        canActivate: [authGuard, roleGuard('receptionist')] },
  { path: 'receptionist/requests',         component: ReceptionistRequestsComponent,        canActivate: [authGuard, roleGuard('receptionist')] },
  { path: 'receptionist/appointments',     component: ReceptionistAppointmentsComponent,    canActivate: [authGuard, roleGuard('receptionist')] },
  { path: 'receptionist/book-appointment', component: ReceptionistBookAppointmentComponent, canActivate: [authGuard, roleGuard('receptionist')] },

  // NOTE: URL is "/compliance/*" but the JWT role string is "complianceofficer".
  { path: 'compliance/dashboard', component: ComplianceComponent,         canActivate: [authGuard, roleGuard('complianceofficer')] },
  { path: 'compliance/profile',   component: ComplianceProfileComponent,  canActivate: [authGuard, roleGuard('complianceofficer')] },
  { path: 'compliance/audit-log', component: ComplianceAuditLogComponent, canActivate: [authGuard, roleGuard('complianceofficer')] },
  { path: 'compliance/analytics', component: AnalyticsPageComponent,      canActivate: [authGuard, roleGuard('complianceofficer')], data: { nav: 'compliance' } },
  { path: 'compliance/feedback',  component: ComplianceFeedbackComponent, canActivate: [authGuard, roleGuard('complianceofficer')] },

  { path: 'doctor/dashboard',        component: DoctorComponent,                canActivate: [authGuard, roleGuard('doctor')] },
  { path: 'doctor/availability',     component: DoctorAvailabilityComponent,    canActivate: [authGuard, roleGuard('doctor')] },
  { path: 'doctor/appointments',     component: DoctorAppointmentsComponent,    canActivate: [authGuard, roleGuard('doctor')] },
  { path: 'doctor/patients',         component: DoctorPatientsComponent,        canActivate: [authGuard, roleGuard('doctor')] },
  { path: 'doctor/complaints',       component: DoctorComplaintsComponent,      canActivate: [authGuard, roleGuard('doctor')] },
  { path: 'doctor/complaints/:id',   component: DoctorComplaintViewComponent,   canActivate: [authGuard, roleGuard('doctor')] },
  { path: 'doctor/pending-requests', component: DoctorPendingRequestsComponent, canActivate: [authGuard, roleGuard('doctor')] },
  { path: 'doctor/records',          component: DoctorRecordsComponent,         canActivate: [authGuard, roleGuard('doctor')] },
  { path: 'doctor/prescriptions',    component: DoctorPrescriptionsComponent,   canActivate: [authGuard, roleGuard('doctor')] },
  { path: 'doctor/profile',          component: DoctorProfileComponent,         canActivate: [authGuard, roleGuard('doctor')] },

  { path: 'nurse/dashboard',  component: NurseComponent,          canActivate: [authGuard, roleGuard('nurse')] },
  { path: 'nurse/profile',    component: NurseProfileComponent,   canActivate: [authGuard, roleGuard('nurse')] },
  { path: 'nurse/patients',   component: NursePatientsComponent,  canActivate: [authGuard, roleGuard('nurse')] },
  { path: 'nurse/care-plans', component: NurseCarePlansComponent, canActivate: [authGuard, roleGuard('nurse')] },
  { path: 'nurse/vitals',     component: NurseVitalsComponent,    canActivate: [authGuard, roleGuard('nurse')] },
];

@NgModule({
  imports: [RouterModule.forChild(routes)],
  exports: [RouterModule],
})
export class DashboardRoutingModule {}
