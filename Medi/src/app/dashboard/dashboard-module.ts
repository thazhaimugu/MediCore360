import { NgModule } from '@angular/core';

import { SharedModule } from '../shared/shared-module';
import { DashboardRoutingModule } from './dashboard-routing-module';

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

/**
 * Lazy-loaded feature module holding all six role dashboards.
 * Loaded on demand (after login) via loadChildren in app-routing-module,
 * so it stays out of the initial bundle and the login/register page
 * becomes interactive immediately.
 */
@NgModule({
  imports: [
    SharedModule,
    DashboardRoutingModule,
    ReceptionistComponent,
    ReceptionistAppointmentsComponent,
    DoctorRecordsComponent,
    AdminComponent,
    AdminProfileComponent,
    PendingApprovalsComponent,
    AllStaffComponent,
    AllPatientsComponent,
    AllComplaintsComponent,
    MedicalRecordsComponent,
    AllAppointmentsComponent,
    BookAppointmentComponent,
    AppointmentsOverviewComponent,
    AuditLogComponent,
    AnalyticsPageComponent,
    PatientComponent,
    PatientProfileComponent,
    RequestAppointmentComponent,
    PatientAppointmentsComponent,
    PatientProblemsComponent,
    PatientFeedbackComponent,
    NewProblemComponent,
    PatientRecordsComponent,
    PatientPrescriptionsComponent,
    PatientBillingComponent,
    ReceptionistProfileComponent,
    InvoicesComponent,
    PaymentsComponent,
    ReceptionistDoctorsComponent,
    ReceptionistPatientsComponent,
    ReceptionistRequestsComponent,
    ReceptionistBookAppointmentComponent,
    ComplianceComponent,
    ComplianceProfileComponent,
    ComplianceAuditLogComponent,
    ComplianceFeedbackComponent,
    DoctorComponent,
    DoctorAvailabilityComponent,
    DoctorAppointmentsComponent,
    DoctorPatientsComponent,
    DoctorComplaintsComponent,
    DoctorComplaintViewComponent,
    DoctorPendingRequestsComponent,
    DoctorPrescriptionsComponent,
    DoctorProfileComponent,
    NurseComponent,
    NurseProfileComponent,
    NursePatientsComponent,
    NurseCarePlansComponent,
    NurseVitalsComponent,
  ],
})
export class DashboardModule {}
