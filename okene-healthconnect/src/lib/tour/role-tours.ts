import { routes } from "@/config/site";
import type { UserRole } from "@/lib/auth/roles";
import type { RoleTourConfig } from "./types";

const PATIENT_TOUR: RoleTourConfig = {
  role: "patient",
  roleTitle: "Patient / Caregiver",
  welcomeHeadline: "Welcome to Okene Health Connect (OHC)!",
  welcomeDescription:
    "Let's take a quick tour of your new simplified home screen—emergency quick actions, your recorded vital signs, upcoming visits, voice appointment booking, and health records.",
  estimatedTime: "2 mins",
  steps: [
    {
      id: "patient-welcome",
      badge: "Home",
      title: "Your Greeting, Health ID & Voice Shortcut",
      description:
        "See your Okene Health ID, your main health centre, and a one-tap 'Book by Voice' button right at the top.",
      howToUse: "Show your Health ID whenever you visit any Okene Primary Healthcare Centre.",
      target: '[data-tour="patient-welcome-card"]',
      route: routes.patientDashboard,
      placement: "bottom",
    },
    {
      id: "patient-quick-strip",
      badge: "Emergency & Help",
      title: "Quick Emergency & Support Strip",
      description:
        "Call Emergency (112), call your Health Centre directly, or jump to Help & Support in one tap—without scrolling.",
      howToUse: "Tap Emergency Call (112) if you need urgent medical help right away.",
      target: '[data-tour="patient-quick-strip"]',
      route: routes.patientDashboard,
      placement: "bottom",
    },
    {
      id: "patient-vitals",
      badge: "Vital Signs",
      title: "Your Recorded Vital Signs",
      description:
        "Your blood pressure, heart rate, temperature, weight, and blood sugar from your latest clinic visit appear right here.",
      howToUse: "Any measurement not yet taken will clearly say 'Not recorded'. Tap 'Full Health Record' for past visits.",
      target: '[data-tour="patient-vitals-section"]',
      route: routes.patientDashboard,
      placement: "bottom",
    },
    {
      id: "patient-upcoming",
      badge: "Next Visit",
      title: "Your Next Appointment",
      description:
        "Check your next confirmed visit, date, time, health centre, and live status (Confirmed, Checked In, Waiting, or With Doctor).",
      howToUse: "Tap 'View Appointment' to see your queue number, reschedule, or cancel.",
      target: '[data-tour="patient-upcoming-appointment"]',
      route: routes.patientDashboard,
      placement: "top",
    },
    {
      id: "patient-book",
      badge: "Quick Actions",
      title: "Book an Appointment (Voice or Form)",
      description:
        "Need to see a doctor, nurse, or midwife? Tap here to book by speaking naturally or by filling a short form.",
      howToUse: "Tap 'Book Appointment' and choose 'A. Book by Voice' or 'B. Book Manually'.",
      target: '[data-tour="patient-action-book"]',
      route: routes.patientDashboard,
      placement: "auto",
    },
    {
      id: "patient-my-appointments",
      badge: "Quick Actions",
      title: "My Appointments",
      description:
        "See all your booked visits, check your live queue position, or change an appointment date.",
      howToUse: "Tap 'My Appointments' anytime to manage your clinic visits.",
      target: '[data-tour="patient-action-appointments"]',
      route: routes.patientDashboard,
      placement: "auto",
    },
    {
      id: "patient-telehealth",
      badge: "Quick Actions",
      title: "Talk to a Nurse or Doctor",
      description:
        "Have a question? Send a message, voice note, or start a call with a healthcare worker.",
      howToUse: "Tap 'Talk to a Nurse or Doctor' to open Telehealth.",
      target: '[data-tour="patient-action-telehealth"]',
      route: routes.patientDashboard,
      placement: "auto",
    },
    {
      id: "patient-records",
      badge: "Quick Actions",
      title: "My Health Records & QR Card",
      description:
        "Open your past visits, medicines, linked children's records, and printable QR Health Card.",
      howToUse: "Tap 'My Health Records & QR Card' and show your QR card at reception.",
      target: '[data-tour="patient-action-records"]',
      route: routes.patientDashboard,
      placement: "auto",
    },
    {
      id: "patient-centre-contact",
      badge: "Health Centre",
      title: "Your Health Centre Contact & Clinics",
      description:
        "Call your assigned Primary Healthcare Centre or browse all participating clinics in Okene LGA.",
      howToUse: "Tap 'Call' to phone your clinic or 'All Okene Clinics' to see locations and hours.",
      target: '[data-tour="patient-centre-contact"]',
      route: routes.patientDashboard,
      placement: "top",
    },
    {
      id: "patient-help-section",
      badge: "Guides & Help",
      title: "Help & Health Guides",
      description:
        "Simple 1-2-3 instructions, health guides in English and Ebira, and a button to replay this tour anytime.",
      howToUse: "Tap 'Read Health Guides' for family health tips.",
      target: '[data-tour="patient-help-section"]',
      route: routes.patientDashboard,
      placement: "top",
    },
    {
      id: "patient-appointments-page",
      badge: "Voice & Manual Booking",
      title: "Book by Voice or Manually",
      description:
        "On the Appointments page, choose 'A. Book by Voice' to speak naturally (e.g. 'I want to visit Bariki Health Centre tomorrow for a headache'), review the details, and confirm—or use 'B. Book Manually'.",
      howToUse: "Speak or fill in your clinic, service, and date, then tap Confirm.",
      target: '[data-tour="patient-voice-booking-option"]',
      fallbackTarget: '[data-tour="patient-appointments-workspace"]',
      route: routes.patientAppointments,
      placement: "bottom",
    },
    {
      id: "patient-help-restart",
      badge: "Help & Tutorials",
      title: "Replay Tour Anytime",
      description:
        "You're all set! Tap 'Take a Tour' in the top bar whenever you want to see this walkthrough again.",
      howToUse: "Click 'Take a Tour' anytime for step-by-step help.",
      target: '[data-tour="workspace-help-trigger"]',
      fallbackTarget: '[data-tour="mobile-menu-button"]',
      route: routes.patientDashboard,
      placement: "bottom",
    },
  ],
};

const CLINICIAN_TOUR: RoleTourConfig = {
  role: "clinician",
  roleTitle: "Medical Officer / Clinician",
  welcomeHeadline: "Welcome to Okene HealthConnect!",
  welcomeDescription:
    "Let's walk through every clinical, diagnostic, and reporting tool in your Medical Officer workspace so you can manage patients end-to-end.",
  estimatedTime: "3 mins",
  steps: [
    {
      id: "clinician-welcome",
      badge: "Overview",
      title: "Your Clinical Workspace",
      description:
        "See your verified role, assigned Okene PHC facility, and one-click shortcuts to Patient Registry, Queue & Bookings, and Reports.",
      howToUse: "Use the quick-action buttons on the right to jump straight into clinic duties.",
      target: '[data-tour="staff-welcome-card"]',
      route: routes.doctorDashboard,
      placement: "bottom",
    },
    {
      id: "clinician-metrics",
      badge: "Live Metrics",
      title: "Daily Clinic Activity Snapshot",
      description:
        "Monitor today's patient queue, active consultations, pending lab results, and clinical alerts at a glance.",
      howToUse: "Click any metric card to open its full operational list.",
      target: '[data-tour="staff-metrics-grid"]',
      route: routes.doctorDashboard,
      placement: "bottom",
    },
    {
      id: "clinician-nav",
      badge: "Navigation",
      title: "Contextual Clinical Navigation",
      description:
        "Switch between Overview, Patient Care, Maternal & Child, Clinical Services, and Outreach & Reports from the top bar.",
      howToUse: "Select any category tab to reveal its sub-pages in the bar below.",
      target: '[data-tour="workspace-primary-nav"]',
      fallbackTarget: '[data-tour="mobile-menu-button"]',
      route: routes.doctorDashboard,
      navGroup: "patient_care",
      placement: "bottom",
    },
    {
      id: "clinician-patients",
      badge: "Patients",
      title: "Patient Registry & EHR Records",
      description:
        "Look up patients by name, phone, or QR Health Card, view longitudinal medical history, and register walk-in visits.",
      howToUse: "Open 'Patient Registry & Records' to inspect any patient's full chart.",
      target: '[data-tour="dir-card-/patients"]',
      route: routes.doctorDashboard,
      placement: "auto",
    },
    {
      id: "clinician-appointments",
      badge: "Queue",
      title: "Appointments & Waiting Queue",
      description:
        "View patients checked in by the records officer, see triage priority, and call the next patient into consultation.",
      howToUse: "Open 'Appointments & Waiting Queue' to manage today's clinic flow.",
      target: '[data-tour="dir-card-/appointments"]',
      route: routes.doctorDashboard,
      placement: "auto",
    },
    {
      id: "clinician-maternal",
      badge: "Maternal Care",
      title: "Maternal & Antenatal Care",
      description:
        "Review pregnancy visits, gestational risk alerts, postnatal care, and family planning records.",
      howToUse: "Open 'Maternal & Antenatal Care' to manage obstetric and ANC cases.",
      target: '[data-tour="dir-card-/maternal"]',
      route: routes.doctorDashboard,
      placement: "auto",
    },
    {
      id: "clinician-child",
      badge: "Paediatrics",
      title: "Child Health & Immunisation",
      description:
        "Monitor child growth charts, routine immunisation schedules, and overdue vaccination follow-ups.",
      howToUse: "Open 'Child Health & Immunisation' during paediatric consultations.",
      target: '[data-tour="dir-card-/child-health"]',
      route: routes.doctorDashboard,
      placement: "auto",
    },
    {
      id: "clinician-lab",
      badge: "Diagnostics",
      title: "Laboratory Investigations",
      description:
        "Order diagnostic tests, track sample progress, and review abnormal lab result alerts flagged by lab personnel.",
      howToUse: "Open 'Laboratory Investigations' to request or review patient tests.",
      target: '[data-tour="dir-card-/laboratory"]',
      route: routes.doctorDashboard,
      placement: "auto",
    },
    {
      id: "clinician-referrals",
      badge: "Referrals",
      title: "Hospital Referrals",
      description:
        "Issue formal referral slips to Reference Hospital, Okene for specialist or emergency care and track outcomes.",
      howToUse: "Open 'Hospital Referrals' whenever a case requires secondary-level escalation.",
      target: '[data-tour="dir-card-/referrals"]',
      route: routes.doctorDashboard,
      placement: "auto",
    },
    {
      id: "clinician-diseases",
      badge: "Disease Care",
      title: "Infectious & Chronic Care",
      description:
        "Track Malaria, Tuberculosis, Hypertension, and Diabetes longitudinal trends and follow-up adherence.",
      howToUse: "Open 'Infectious & Chronic Care' to review chronic patient cohorts.",
      target: '[data-tour="dir-card-/disease-management"]',
      route: routes.doctorDashboard,
      placement: "auto",
    },
    {
      id: "clinician-telehealth",
      badge: "Telehealth",
      title: "Telehealth & Remote Advice",
      description:
        "Respond to patient messages, listen to voice notes, and conduct remote follow-up video or audio consultations.",
      howToUse: "Open 'Telehealth & Remote Advice' or watch the live notification bar in the header.",
      target: '[data-tour="dir-card-/telehealth"]',
      route: routes.doctorDashboard,
      placement: "auto",
    },
    {
      id: "clinician-analytics",
      badge: "Analytics",
      title: "Analytics, Alerts & Reports",
      description:
        "Review clinic wait times, preventive health alerts, and facility performance summaries.",
      howToUse: "Open 'Analytics, Alerts & Reports' to monitor clinical trends.",
      target: '[data-tour="dir-card-/analytics"]',
      route: routes.doctorDashboard,
      placement: "auto",
    },
    {
      id: "clinician-consultations-page",
      badge: "Live Workspace",
      title: "Consultations, Diagnoses & Prescriptions",
      description:
        "We've opened the Consultations workspace! Record clinical notes, diagnoses, prescriptions, and lab requests in one place.",
      howToUse: "Select a patient from the queue or search bar, enter vitals/notes, and submit the consultation.",
      target: '[data-tour="consultations-workspace"]',
      route: routes.consultations,
      placement: "bottom",
    },
    {
      id: "clinician-help",
      badge: "Help & Tutorials",
      title: "Revisit Guides Anytime",
      description:
        "You're ready to see patients! Click 'Take a Tour' in the header anytime to replay this walkthrough or jump to a specific feature guide.",
      howToUse: "Click 'Take a Tour' to open Help & Guided Tutorials.",
      target: '[data-tour="workspace-help-trigger"]',
      fallbackTarget: '[data-tour="mobile-menu-button"]',
      route: routes.doctorDashboard,
      placement: "bottom",
    },
  ],
};

const NURSE_TOUR: RoleTourConfig = {
  role: "nurse_midwife",
  roleTitle: "Nurse / Midwife",
  welcomeHeadline: "Welcome to Okene HealthConnect!",
  welcomeDescription:
    "Let's walk through every nursing and midwifery tool—from triage vitals and patient queues to antenatal care, child immunisations, lab orders, referrals, and telehealth.",
  estimatedTime: "3 mins",
  steps: [
    {
      id: "nurse-welcome",
      badge: "Overview",
      title: "Nurse & Midwife Dashboard",
      description:
        "Your command centre showing your assigned Okene PHC, active queue shortcuts, and quick links to patient care.",
      howToUse: "Check your assigned facility badge at the top before starting triage.",
      target: '[data-tour="staff-welcome-card"]',
      route: routes.nurseDashboard,
      placement: "bottom",
    },
    {
      id: "nurse-metrics",
      badge: "Live Metrics",
      title: "Triage, ANC & Immunisation Metrics",
      description:
        "Track waiting patients, maternal care visits, and immunisation schedules in real time.",
      howToUse: "Click any metric card to jump directly to that queue or register.",
      target: '[data-tour="staff-metrics-grid"]',
      route: routes.nurseDashboard,
      placement: "bottom",
    },
    {
      id: "nurse-patients",
      badge: "Patients",
      title: "Patient Registry & Walk-In Registration",
      description:
        "Search patients, verify QR Health Cards, and register walk-in mothers or children.",
      howToUse: "Open 'Patient Registry & Records' to look up or register patients.",
      target: '[data-tour="dir-card-/patients"]',
      route: routes.nurseDashboard,
      placement: "auto",
    },
    {
      id: "nurse-appointments",
      badge: "Triage & Queue",
      title: "Appointments & Priority Triage",
      description:
        "Manage clinic check-ins, record initial triage priority, and route patients to the medical officer.",
      howToUse: "Open 'Appointments & Waiting Queue' to triage arriving patients.",
      target: '[data-tour="dir-card-/appointments"]',
      route: routes.nurseDashboard,
      placement: "auto",
    },
    {
      id: "nurse-consultations",
      badge: "Vitals",
      title: "Consultations & Triage Vitals",
      description:
        "Capture blood pressure, temperature, weight, pulse, and clinical triage notes.",
      howToUse: "Open 'Consultations & Vitals' to record patient vital signs.",
      target: '[data-tour="dir-card-/consultations"]',
      route: routes.nurseDashboard,
      placement: "auto",
    },
    {
      id: "nurse-maternal",
      badge: "Maternal Care",
      title: "Maternal, ANC & Family Planning",
      description:
        "Log antenatal visits, gestational risk alerts, postnatal follow-ups, and family planning services.",
      howToUse: "Open 'Maternal & Antenatal Care' to record pregnancy and delivery care.",
      target: '[data-tour="dir-card-/maternal"]',
      route: routes.nurseDashboard,
      placement: "auto",
    },
    {
      id: "nurse-child",
      badge: "Immunisation",
      title: "Child Health & Immunisation",
      description:
        "Record child growth measurements, administer routine vaccines, and flag overdue immunisation follow-ups.",
      howToUse: "Open 'Child Health & Immunisation' during paediatric and clinic days.",
      target: '[data-tour="dir-card-/child-health"]',
      route: routes.nurseDashboard,
      placement: "auto",
    },
    {
      id: "nurse-lab",
      badge: "Laboratory",
      title: "Laboratory Investigations",
      description:
        "View ordered diagnostic tests and check completed lab results for your patients.",
      howToUse: "Open 'Laboratory Investigations' to review results before doctor review.",
      target: '[data-tour="dir-card-/laboratory"]',
      route: routes.nurseDashboard,
      placement: "auto",
    },
    {
      id: "nurse-referrals",
      badge: "Referrals",
      title: "Hospital Referrals",
      description:
        "Coordinate urgent obstetric or paediatric referrals to Reference Hospital, Okene.",
      howToUse: "Open 'Hospital Referrals' to log and track referral transfers.",
      target: '[data-tour="dir-card-/referrals"]',
      route: routes.nurseDashboard,
      placement: "auto",
    },
    {
      id: "nurse-telehealth",
      badge: "Telehealth",
      title: "Telehealth & Remote Advice",
      description:
        "Answer patient messages, review voice notes, and provide remote nursing or midwifery follow-up.",
      howToUse: "Open 'Telehealth & Remote Advice' to respond to patient inquiries.",
      target: '[data-tour="dir-card-/telehealth"]',
      route: routes.nurseDashboard,
      placement: "auto",
    },
    {
      id: "nurse-maternal-page",
      badge: "Live Workspace",
      title: "Maternal & ANC Care Workspace",
      description:
        "Here is your Maternal & Antenatal Care workspace where you can register ANC profiles, record visits, and monitor high-risk pregnancies.",
      howToUse: "Search for a patient or select an active ANC record to log a new visit.",
      target: '[data-tour="maternal-workspace"]',
      route: routes.maternalCare,
      placement: "bottom",
    },
    {
      id: "nurse-help",
      badge: "Help & Tutorials",
      title: "Need a Refresher?",
      description:
        "You can restart this tour or open any individual feature guide anytime from 'Take a Tour' in the top bar.",
      howToUse: "Tap 'Take a Tour' whenever you want step-by-step guidance.",
      target: '[data-tour="workspace-help-trigger"]',
      fallbackTarget: '[data-tour="mobile-menu-button"]',
      route: routes.nurseDashboard,
      placement: "bottom",
    },
  ],
};

const PHC_ADMIN_TOUR: RoleTourConfig = {
  role: "phc_admin",
  roleTitle: "PHC Administrator",
  welcomeHeadline: "Welcome to Okene HealthConnect!",
  welcomeDescription:
    "Let's take a complete tour of your PHC Administration workspace—covering staff management, patient registry, queues, pharmacy approvals, lab, referrals, audit integrity, and reports.",
  estimatedTime: "3 mins",
  steps: [
    {
      id: "phcadmin-welcome",
      badge: "Administration",
      title: "PHC Administration Dashboard",
      description:
        "Your facility management hub with quick access to Staff Accounts, Patient Registry, Queue & Bookings, and Reports.",
      howToUse: "Use the primary action buttons to manage daily facility operations.",
      target: '[data-tour="staff-welcome-card"]',
      route: routes.adminDashboard,
      placement: "bottom",
    },
    {
      id: "phcadmin-metrics",
      badge: "Operations",
      title: "Facility Performance Metrics",
      description:
        "Monitor daily patient volume, waiting times, pharmacy stock alerts, and staff activity across your healthcare centre.",
      howToUse: "Click any metric card to inspect the underlying operational report.",
      target: '[data-tour="staff-metrics-grid"]',
      route: routes.adminDashboard,
      placement: "bottom",
    },
    {
      id: "phcadmin-audit",
      badge: "Security",
      title: "Tamper-Evident Audit Integrity",
      description:
        "Okene HealthConnect verifies every clinical and administrative action with SHA-256 hash chaining to ensure accountability.",
      howToUse: "Check this status banner to confirm facility audit records are intact.",
      target: '[data-tour="staff-audit-banner"]',
      fallbackTarget: '[data-tour="staff-directory-grid"]',
      route: routes.adminDashboard,
      placement: "top",
    },
    {
      id: "phcadmin-patients",
      badge: "Patients",
      title: "Patient Registry Oversight",
      description:
        "Review registered patients at your healthcare centre and verify demographic records.",
      howToUse: "Open 'Patient Registry & Records' to inspect facility patient records.",
      target: '[data-tour="dir-card-/patients"]',
      route: routes.adminDashboard,
      placement: "auto",
    },
    {
      id: "phcadmin-appointments",
      badge: "Clinic Flow",
      title: "Appointments & Waiting Queue",
      description:
        "Monitor daily clinic bookings, check-ins, and patient wait times at your PHC.",
      howToUse: "Open 'Appointments & Waiting Queue' to check clinic bottlenecks.",
      target: '[data-tour="dir-card-/appointments"]',
      route: routes.adminDashboard,
      placement: "auto",
    },
    {
      id: "phcadmin-pharmacy",
      badge: "Inventory",
      title: "Pharmacy & Stock Approvals",
      description:
        "Oversee medicine inventory, review low-stock alerts, and authorise stock adjustments for your facility.",
      howToUse: "Open 'Pharmacy & Medicine Stock' to review stock levels and expiries.",
      target: '[data-tour="dir-card-/pharmacy"]',
      route: routes.adminDashboard,
      placement: "auto",
    },
    {
      id: "phcadmin-lab",
      badge: "Laboratory",
      title: "Laboratory Operations",
      description:
        "Monitor diagnostic test turnaround times and abnormal result escalations in your facility.",
      howToUse: "Open 'Laboratory Investigations' to check lab throughput.",
      target: '[data-tour="dir-card-/laboratory"]',
      route: routes.adminDashboard,
      placement: "auto",
    },
    {
      id: "phcadmin-referrals",
      badge: "Referrals",
      title: "Hospital Referrals",
      description:
        "Track outbound referrals to Reference Hospital, Okene and review completion outcomes.",
      howToUse: "Open 'Hospital Referrals' to audit transfer follow-ups.",
      target: '[data-tour="dir-card-/referrals"]',
      route: routes.adminDashboard,
      placement: "auto",
    },
    {
      id: "phcadmin-analytics",
      badge: "Reports",
      title: "Analytics, Alerts & NHMIS Reports",
      description:
        "Access facility analytics, clinic wait-time trends, preventive alerts, and exportable NHMIS reports.",
      howToUse: "Open 'Analytics, Alerts & Reports' for monthly and weekly summaries.",
      target: '[data-tour="dir-card-/analytics"]',
      route: routes.adminDashboard,
      placement: "auto",
    },
    {
      id: "phcadmin-education",
      badge: "Feedback",
      title: "Health Education & Clinic Ratings",
      description:
        "Review patient feedback and service ratings alongside health education resources.",
      howToUse: "Open 'Health Education & Feedback' to monitor patient satisfaction.",
      target: '[data-tour="dir-card-/education"]',
      route: routes.adminDashboard,
      placement: "auto",
    },
    {
      id: "phcadmin-staff-page",
      badge: "Staff Management",
      title: "Manage Healthcare Workers",
      description:
        "We've opened Staff Accounts! Here you can provision new doctors, nurses, CHWs, pharmacists, and records officers for your PHC.",
      howToUse: "Use the creation form or search the staff directory to update roles and active status.",
      target: '[data-tour="staff-accounts-workspace"]',
      route: routes.staffAccounts,
      placement: "bottom",
    },
    {
      id: "phcadmin-help",
      badge: "Help & Tutorials",
      title: "Restart Tour or Open Feature Guides",
      description:
        "All set! You can revisit this guided walkthrough or jump to any module guide anytime via 'Take a Tour'.",
      howToUse: "Click 'Take a Tour' in the header whenever you need assistance.",
      target: '[data-tour="workspace-help-trigger"]',
      fallbackTarget: '[data-tour="mobile-menu-button"]',
      route: routes.adminDashboard,
      placement: "bottom",
    },
  ],
};

const SYSTEM_ADMIN_TOUR: RoleTourConfig = {
  role: "system_admin",
  roleTitle: "System Administrator",
  welcomeHeadline: "Welcome to Okene HealthConnect!",
  welcomeDescription:
    "Let's walk through your complete System Administration workspace—covering LGA-wide staff accounts, healthcare centres, clinical service oversight, audit integrity, and system analytics.",
  estimatedTime: "3 mins",
  steps: [
    {
      id: "sysadmin-welcome",
      badge: "System Admin",
      title: "System Administration Command Centre",
      description:
        "Manage all Okene Primary Healthcare Centres, provision staff and administrator accounts, and oversee LGA-wide operations.",
      howToUse: "Use 'Manage Staff Accounts' or 'Reports & Alerts' for immediate administrative actions.",
      target: '[data-tour="staff-welcome-card"]',
      route: routes.superAdminDashboard,
      placement: "bottom",
    },
    {
      id: "sysadmin-metrics",
      badge: "LGA Overview",
      title: "System-Wide Health & Activity Metrics",
      description:
        "View aggregated KPIs across all participating Okene healthcare centres, active users, and service delivery.",
      howToUse: "Click any metric card to drill down into detailed analytics.",
      target: '[data-tour="staff-metrics-grid"]',
      route: routes.superAdminDashboard,
      placement: "bottom",
    },
    {
      id: "sysadmin-audit",
      badge: "Audit Log",
      title: "Security & Tamper-Evident Audit Trail",
      description:
        "Monitor the cryptographic integrity of clinical and administrative activity logs across the entire platform.",
      howToUse: "Verify that all checked records show 'Verified & Intact'.",
      target: '[data-tour="staff-audit-banner"]',
      fallbackTarget: '[data-tour="staff-directory-grid"]',
      route: routes.superAdminDashboard,
      placement: "top",
    },
    {
      id: "sysadmin-pharmacy",
      badge: "Pharmacy",
      title: "LGA Pharmacy & Stock Oversight",
      description:
        "Monitor medicine inventory, stockouts, and batch expiries across all Okene PHCs.",
      howToUse: "Open 'Pharmacy & Medicine Stock' for facility-wide stock visibility.",
      target: '[data-tour="dir-card-/pharmacy"]',
      route: routes.superAdminDashboard,
      placement: "auto",
    },
    {
      id: "sysadmin-lab",
      badge: "Laboratory",
      title: "Laboratory & Diagnostic Oversight",
      description:
        "Inspect diagnostic testing volumes and abnormal finding alerts across facilities.",
      howToUse: "Open 'Laboratory Investigations' to monitor lab operations.",
      target: '[data-tour="dir-card-/laboratory"]',
      route: routes.superAdminDashboard,
      placement: "auto",
    },
    {
      id: "sysadmin-child-disease",
      badge: "Public Health",
      title: "Child Immunisation & Disease Registers",
      description:
        "Track LGA-wide vaccination coverage, overdue follow-ups, and infectious/chronic disease trends.",
      howToUse: "Open 'Child Health & Immunisation' or 'Infectious & Chronic Care' from the directory.",
      target: '[data-tour="dir-card-/child-health"]',
      route: routes.superAdminDashboard,
      placement: "auto",
    },
    {
      id: "sysadmin-community-telehealth",
      badge: "Outreach & Telehealth",
      title: "Community Outreach & Telehealth",
      description:
        "Review CHW household outreach coverage and remote telehealth consultations across Okene.",
      howToUse: "Open 'Community Health & Outreach' or 'Telehealth & Remote Advice' to monitor activity.",
      target: '[data-tour="dir-card-/community"]',
      route: routes.superAdminDashboard,
      placement: "auto",
    },
    {
      id: "sysadmin-offline",
      badge: "Device Sync",
      title: "Offline Field Sync & Devices",
      description:
        "Manage registered clinic/field devices and monitor offline batch synchronisation.",
      howToUse: "Open 'Offline Field Sync' to audit or revoke offline device access.",
      target: '[data-tour="dir-card-/offline-sync"]',
      route: routes.superAdminDashboard,
      placement: "auto",
    },
    {
      id: "sysadmin-centres",
      badge: "Facilities",
      title: "Okene Healthcare Centres",
      description:
        "Review all participating Okene PHCs, their wards, operating hours, and service capabilities.",
      howToUse: "Open 'Okene Healthcare Centres' to inspect facility coverage.",
      target: '[data-tour="dir-card-/centres"]',
      route: routes.superAdminDashboard,
      placement: "auto",
    },
    {
      id: "sysadmin-staff-page",
      badge: "User & Role Management",
      title: "Manage Staff & Facility Assignments",
      description:
        "We've opened Staff Accounts! Create user accounts, assign primary and secondary roles, and scope staff to single or multiple PHCs.",
      howToUse: "Provision new staff or toggle account access from the directory table.",
      target: '[data-tour="staff-accounts-workspace"]',
      route: routes.staffAccounts,
      placement: "bottom",
    },
    {
      id: "sysadmin-analytics-page",
      badge: "Analytics",
      title: "LGA Reports & Analytics",
      description:
        "Review platform-wide performance, preventive health alerts, and exportable NHMIS reports.",
      howToUse: "Filter by facility or date range to inspect trends.",
      target: '[data-tour="analytics-workspace"]',
      route: routes.analytics,
      placement: "bottom",
    },
    {
      id: "sysadmin-help",
      badge: "Help & Tutorials",
      title: "Tour & Help Controls",
      description:
        "You're ready to administer Okene HealthConnect! Click 'Take a Tour' anytime to replay this guide or jump to any step.",
      howToUse: "Use 'Take a Tour' in the header for quick onboarding assistance.",
      target: '[data-tour="workspace-help-trigger"]',
      fallbackTarget: '[data-tour="mobile-menu-button"]',
      route: routes.superAdminDashboard,
      placement: "bottom",
    },
  ],
};

const CHW_TOUR: RoleTourConfig = {
  role: "chw",
  roleTitle: "Community Health Worker",
  welcomeHeadline: "Welcome to Okene HealthConnect!",
  welcomeDescription:
    "Let's take a complete tour of your Community Health workspace—designed for patient lookup, household registration, home visits, immunisation follow-ups, health education, analytics, and offline field sync.",
  estimatedTime: "2–3 mins",
  steps: [
    {
      id: "chw-welcome",
      badge: "Field Workspace",
      title: "Community Health Worker Dashboard",
      description:
        "Your outreach hub showing your assigned ward/facility and direct links to Patient Registry and Community Health.",
      howToUse: "Check your assigned ward at the top before logging field visits.",
      target: '[data-tour="staff-welcome-card"]',
      route: routes.chwDashboard,
      placement: "bottom",
    },
    {
      id: "chw-metrics",
      badge: "Outreach KPIs",
      title: "Household & Follow-Up Metrics",
      description:
        "Track registered households, home visits completed, and immunisation defaulters needing follow-up.",
      howToUse: "Review these numbers daily before heading out to your ward.",
      target: '[data-tour="staff-metrics-grid"]',
      route: routes.chwDashboard,
      placement: "bottom",
    },
    {
      id: "chw-patients",
      badge: "Patients",
      title: "Patient Registry & Demographics",
      description:
        "Look up patients in your ward by name, phone, or QR Health Card to verify follow-up details.",
      howToUse: "Open 'Patient Registry & Records' to check patient contact and ward info.",
      target: '[data-tour="dir-card-/patients"]',
      route: routes.chwDashboard,
      placement: "auto",
    },
    {
      id: "chw-child",
      badge: "Immunisation",
      title: "Child Health & Defaulter Tracking",
      description:
        "Identify children with overdue vaccinations and coordinate outreach catch-up visits.",
      howToUse: "Open 'Child Health & Immunisation' to view overdue schedules.",
      target: '[data-tour="dir-card-/child-health"]',
      route: routes.chwDashboard,
      placement: "auto",
    },
    {
      id: "chw-education",
      badge: "Education",
      title: "Health Education & Community Guides",
      description:
        "Access English and Ebira health education materials to share during household visits.",
      howToUse: "Open 'Health Education & Feedback' for maternal, malaria, and hygiene guides.",
      target: '[data-tour="dir-card-/education"]',
      route: routes.chwDashboard,
      placement: "auto",
    },
    {
      id: "chw-analytics",
      badge: "Reports",
      title: "Outreach Analytics & Alerts",
      description:
        "Review preventive alerts and outreach coverage trends in your assigned ward.",
      howToUse: "Open 'Analytics, Alerts & Reports' to track monthly outreach targets.",
      target: '[data-tour="dir-card-/analytics"]',
      route: routes.chwDashboard,
      placement: "auto",
    },
    {
      id: "chw-offline",
      badge: "Offline Mode",
      title: "Offline Field Sync",
      description:
        "Working in areas with weak network? Record community visits offline and sync securely when you reconnect.",
      howToUse: "Open 'Offline Field Sync' to manage device sync and queued records.",
      target: '[data-tour="dir-card-/offline-sync"]',
      route: routes.chwDashboard,
      placement: "auto",
    },
    {
      id: "chw-community-page",
      badge: "Live Workspace",
      title: "Households, Home Visits & Screenings",
      description:
        "We've opened Community Health & Outreach! Register Okene households, log home visits, and schedule community screenings.",
      howToUse: "Use the tabs and forms here to record household outreach in real time.",
      target: '[data-tour="community-workspace"]',
      route: routes.community,
      placement: "bottom",
    },
    {
      id: "chw-help",
      badge: "Help & Tutorials",
      title: "Replay Tour Anytime",
      description:
        "You're ready for community outreach! Tap 'Take a Tour' in the header anytime to revisit this walkthrough.",
      howToUse: "Click 'Take a Tour' for full or single-feature guides.",
      target: '[data-tour="workspace-help-trigger"]',
      fallbackTarget: '[data-tour="mobile-menu-button"]',
      route: routes.chwDashboard,
      placement: "bottom",
    },
  ],
};

const PHARMACIST_TOUR: RoleTourConfig = {
  role: "pharmacist",
  roleTitle: "Pharmacist / Drug Dispenser",
  welcomeHeadline: "Welcome to Okene HealthConnect!",
  welcomeDescription:
    "Let's walk through every feature in your Pharmacy workspace—dispensing prescriptions by earliest expiry, stock monitoring, patient verification, reports, and offline sync.",
  estimatedTime: "2 mins",
  steps: [
    {
      id: "pharm-welcome",
      badge: "Pharmacy",
      title: "Pharmacist & Dispensary Dashboard",
      description:
        "Your dispensary command centre with quick access to Patient Registry and Reports & Alerts.",
      howToUse: "Verify your assigned healthcare centre badge before dispensing.",
      target: '[data-tour="staff-welcome-card"]',
      route: routes.pharmacistDashboard,
      placement: "bottom",
    },
    {
      id: "pharm-metrics",
      badge: "Inventory KPIs",
      title: "Prescriptions & Stock Alerts",
      description:
        "Monitor pending prescriptions, low-stock items, and batches nearing expiry at a glance.",
      howToUse: "Click any metric card to jump straight to the relevant queue.",
      target: '[data-tour="staff-metrics-grid"]',
      route: routes.pharmacistDashboard,
      placement: "bottom",
    },
    {
      id: "pharm-patients",
      badge: "Patients",
      title: "Verify Patient Identity",
      description:
        "Look up patients or scan their QR Health Card to confirm demographics before dispensing medicines.",
      howToUse: "Open 'Patient Registry & Records' when verifying a walk-in prescription.",
      target: '[data-tour="dir-card-/patients"]',
      route: routes.pharmacistDashboard,
      placement: "auto",
    },
    {
      id: "pharm-analytics",
      badge: "Reports",
      title: "Dispensary Analytics & Stock Alerts",
      description:
        "Review medicine consumption trends, low-stock alerts, and facility reports.",
      howToUse: "Open 'Analytics, Alerts & Reports' for stock forecasting.",
      target: '[data-tour="dir-card-/analytics"]',
      route: routes.pharmacistDashboard,
      placement: "auto",
    },
    {
      id: "pharm-offline",
      badge: "Offline Sync",
      title: "Offline Sync & Device Access",
      description:
        "Sync queued dispensary records if your facility experiences temporary network downtime.",
      howToUse: "Open 'Offline Field Sync' to check sync status.",
      target: '[data-tour="dir-card-/offline-sync"]',
      route: routes.pharmacistDashboard,
      placement: "auto",
    },
    {
      id: "pharm-workspace-page",
      badge: "Live Workspace",
      title: "Dispense & Manage Medicine Stock",
      description:
        "We've opened Pharmacy & Medicine Stock! Dispense active prescriptions using FEFO (earliest expiry first) and log new stock batches.",
      howToUse: "Review pending prescriptions, select the batch, and confirm dispensing.",
      target: '[data-tour="pharmacy-workspace"]',
      route: routes.pharmacy,
      placement: "bottom",
    },
    {
      id: "pharm-help",
      badge: "Help & Tutorials",
      title: "Help & Guided Tutorials",
      description:
        "You're all set! Click 'Take a Tour' in the header anytime to restart this guide or view individual feature steps.",
      howToUse: "Tap 'Take a Tour' whenever you need a quick refresher.",
      target: '[data-tour="workspace-help-trigger"]',
      fallbackTarget: '[data-tour="mobile-menu-button"]',
      route: routes.pharmacistDashboard,
      placement: "bottom",
    },
  ],
};

const LAB_TOUR: RoleTourConfig = {
  role: "lab_personnel",
  roleTitle: "Laboratory Personnel",
  welcomeHeadline: "Welcome to Okene HealthConnect!",
  welcomeDescription:
    "Let's take a complete tour of your Laboratory workspace—processing test requests, recording diagnostic results, flagging abnormal findings, patient verification, and offline sync.",
  estimatedTime: "2 mins",
  steps: [
    {
      id: "lab-welcome",
      badge: "Laboratory",
      title: "Laboratory Workspace Overview",
      description:
        "Your diagnostic hub showing your assigned PHC and direct access to Patient Registry and lab queues.",
      howToUse: "Use the quick actions to look up patients or jump to pending lab orders.",
      target: '[data-tour="staff-welcome-card"]',
      route: routes.labDashboard,
      placement: "bottom",
    },
    {
      id: "lab-metrics",
      badge: "Lab Queue",
      title: "Pending Tests & Abnormal Flags",
      description:
        "Track incoming diagnostic requests, samples in progress, and completed results awaiting clinician review.",
      howToUse: "Watch these counters throughout your shift to prioritise urgent tests.",
      target: '[data-tour="staff-metrics-grid"]',
      route: routes.labDashboard,
      placement: "bottom",
    },
    {
      id: "lab-patients",
      badge: "Patients",
      title: "Patient Identification & Records",
      description:
        "Verify patient details and QR Health Card numbers before collecting samples or releasing results.",
      howToUse: "Open 'Patient Registry & Records' to search by name or Health ID.",
      target: '[data-tour="dir-card-/patients"]',
      route: routes.labDashboard,
      placement: "auto",
    },
    {
      id: "lab-offline",
      badge: "Offline Sync",
      title: "Offline Sync & Clinic Devices",
      description:
        "Keep diagnostic entries synced if your clinic experiences intermittent internet connectivity.",
      howToUse: "Open 'Offline Field Sync' to verify pending syncs.",
      target: '[data-tour="dir-card-/offline-sync"]',
      route: routes.labDashboard,
      placement: "auto",
    },
    {
      id: "lab-education",
      badge: "Guides",
      title: "Health Education & Clinic Feedback",
      description:
        "Access patient education materials and clinic service feedback.",
      howToUse: "Open 'Health Education & Feedback' from the directory anytime.",
      target: '[data-tour="dir-card-/education"]',
      route: routes.labDashboard,
      placement: "auto",
    },
    {
      id: "lab-workspace-page",
      badge: "Live Workspace",
      title: "Process Orders & Record Results",
      description:
        "We've opened Laboratory Investigations! Update sample statuses, enter test results, and flag abnormal values for immediate doctor attention.",
      howToUse: "Select an ordered test, enter the findings, and mark it completed.",
      target: '[data-tour="lab-workspace"]',
      route: routes.laboratory,
      placement: "bottom",
    },
    {
      id: "lab-help",
      badge: "Help & Tutorials",
      title: "Need Assistance Anytime?",
      description:
        "Click 'Take a Tour' in the top bar anytime to replay this walkthrough or jump to a specific lab guide.",
      howToUse: "Tap 'Take a Tour' to open Help & Guided Tutorials.",
      target: '[data-tour="workspace-help-trigger"]',
      fallbackTarget: '[data-tour="mobile-menu-button"]',
      route: routes.labDashboard,
      placement: "bottom",
    },
  ],
};

const RECORDS_TOUR: RoleTourConfig = {
  role: "records_officer",
  roleTitle: "Medical Records Officer",
  welcomeHeadline: "Welcome to Okene HealthConnect!",
  welcomeDescription:
    "Let's walk through every tool in your Medical Records workspace—patient registration, QR Health Card issuance, waiting queue check-ins, referrals, community records, reports, and offline sync.",
  estimatedTime: "2–3 mins",
  steps: [
    {
      id: "records-welcome",
      badge: "Front Desk",
      title: "Medical Records Dashboard",
      description:
        "Your reception command centre with instant shortcuts to Patient Registry, Queue & Bookings, and Reports.",
      howToUse: "Use 'Patient Registry' and 'Queue & Bookings' for rapid front-desk check-in.",
      target: '[data-tour="staff-welcome-card"]',
      route: routes.recordsDashboard,
      placement: "bottom",
    },
    {
      id: "records-metrics",
      badge: "Queue & Cards",
      title: "Daily Registrations & Clinic Queue",
      description:
        "Monitor today's walk-in registrations, scheduled appointments, and patients waiting for triage.",
      howToUse: "Click any metric card to open the corresponding queue or register.",
      target: '[data-tour="staff-metrics-grid"]',
      route: routes.recordsDashboard,
      placement: "bottom",
    },
    {
      id: "records-appointments",
      badge: "Check-In",
      title: "Appointments & Waiting Queue",
      description:
        "Check in arriving patients, assign queue numbers, and keep clinic wait times moving smoothly.",
      howToUse: "Open 'Appointments & Waiting Queue' to check in booked or walk-in patients.",
      target: '[data-tour="dir-card-/appointments"]',
      route: routes.recordsDashboard,
      placement: "auto",
    },
    {
      id: "records-referrals",
      badge: "Referrals",
      title: "Hospital Referrals Coordination",
      description:
        "Track referral slips issued to Reference Hospital, Okene and log patient transfer outcomes.",
      howToUse: "Open 'Hospital Referrals' to view and update active referral records.",
      target: '[data-tour="dir-card-/referrals"]',
      route: routes.recordsDashboard,
      placement: "auto",
    },
    {
      id: "records-community",
      badge: "Community",
      title: "Community Health & Outreach Records",
      description:
        "Coordinate household registrations logged by CHWs with facility patient records.",
      howToUse: "Open 'Community Health & Outreach' to view community intake.",
      target: '[data-tour="dir-card-/community"]',
      route: routes.recordsDashboard,
      placement: "auto",
    },
    {
      id: "records-analytics",
      badge: "Reports",
      title: "Analytics, Alerts & Wait-Time Reports",
      description:
        "Review front-desk registration volumes and clinic wait-time performance.",
      howToUse: "Open 'Analytics, Alerts & Reports' for daily and monthly summaries.",
      target: '[data-tour="dir-card-/analytics"]',
      route: routes.recordsDashboard,
      placement: "auto",
    },
    {
      id: "records-offline",
      badge: "Offline Sync",
      title: "Offline Field Sync",
      description:
        "Manage clinic device sync when network connectivity is unstable.",
      howToUse: "Open 'Offline Field Sync' to verify synced patient registrations.",
      target: '[data-tour="dir-card-/offline-sync"]',
      route: routes.recordsDashboard,
      placement: "auto",
    },
    {
      id: "records-patients-page",
      badge: "Live Workspace",
      title: "Register Patients & Issue QR Cards",
      description:
        "We've opened the Patient Registry! Search existing patients, scan QR cards, register walk-ins, and print new QR Health Cards.",
      howToUse: "Use the QR lookup bar at the top or register a new walk-in patient.",
      target: '[data-tour="patients-workspace"]',
      route: routes.patients,
      placement: "bottom",
    },
    {
      id: "records-help",
      badge: "Help & Tutorials",
      title: "Revisit This Tour Anytime",
      description:
        "You're ready for front-desk operations! Click 'Take a Tour' in the header anytime for a refresher.",
      howToUse: "Tap 'Take a Tour' to open Help & Guided Tutorials.",
      target: '[data-tour="workspace-help-trigger"]',
      fallbackTarget: '[data-tour="mobile-menu-button"]',
      route: routes.recordsDashboard,
      placement: "bottom",
    },
  ],
};

const SUPERVISOR_TOUR: RoleTourConfig = {
  role: "lga_supervisor",
  roleTitle: "LGA Health Supervisor",
  welcomeHeadline: "Welcome to Okene HealthConnect!",
  welcomeDescription:
    "Let's take a complete tour of your LGA Supervision workspace—monitoring healthcare performance, medicine availability, lab services, referrals, immunisation coverage, disease trends, and NHMIS reports across Okene.",
  estimatedTime: "3 mins",
  steps: [
    {
      id: "sup-welcome",
      badge: "LGA Oversight",
      title: "LGA Health Supervisor Dashboard",
      description:
        "Your LGA-wide oversight hub showing your supervision scope and direct access to Reports & Alerts.",
      howToUse: "Click 'Reports & Alerts' to inspect cross-facility performance.",
      target: '[data-tour="staff-welcome-card"]',
      route: routes.supervisorDashboard,
      placement: "bottom",
    },
    {
      id: "sup-metrics",
      badge: "LGA KPIs",
      title: "Okene LGA Performance Snapshot",
      description:
        "Monitor LGA-wide consultations, immunisation coverage, maternal care trends, and facility alerts.",
      howToUse: "Click any metric card to explore the underlying LGA data.",
      target: '[data-tour="staff-metrics-grid"]',
      route: routes.supervisorDashboard,
      placement: "bottom",
    },
    {
      id: "sup-pharmacy",
      badge: "Supply Chain",
      title: "Medicine Availability Across PHCs",
      description:
        "Track essential medicine stock levels and identify facilities experiencing stockouts or near-expiry batches.",
      howToUse: "Open 'Pharmacy & Medicine Stock' to review facility inventory.",
      target: '[data-tour="dir-card-/pharmacy"]',
      route: routes.supervisorDashboard,
      placement: "auto",
    },
    {
      id: "sup-lab",
      badge: "Diagnostics",
      title: "LGA Laboratory Services",
      description:
        "Monitor diagnostic testing capacity and abnormal result alerts across Okene facilities.",
      howToUse: "Open 'Laboratory Investigations' to inspect lab performance.",
      target: '[data-tour="dir-card-/laboratory"]',
      route: routes.supervisorDashboard,
      placement: "auto",
    },
    {
      id: "sup-referrals",
      badge: "Referrals",
      title: "Hospital Referrals Oversight",
      description:
        "Track emergency and specialist referrals from PHCs to Reference Hospital, Okene.",
      howToUse: "Open 'Hospital Referrals' to audit transfer outcomes.",
      target: '[data-tour="dir-card-/referrals"]',
      route: routes.supervisorDashboard,
      placement: "auto",
    },
    {
      id: "sup-child",
      badge: "Immunisation",
      title: "Child Health & Immunisation Coverage",
      description:
        "Review LGA-wide vaccination coverage and monitor overdue follow-up trends across wards.",
      howToUse: "Open 'Child Health & Immunisation' for coverage breakdowns.",
      target: '[data-tour="dir-card-/child-health"]',
      route: routes.supervisorDashboard,
      placement: "auto",
    },
    {
      id: "sup-diseases",
      badge: "Disease Trends",
      title: "Infectious & Chronic Disease Trends",
      description:
        "Monitor Malaria, TB, Hypertension, and Diabetes caseloads across Okene LGA.",
      howToUse: "Open 'Infectious & Chronic Care' for epidemiological oversight.",
      target: '[data-tour="dir-card-/disease-management"]',
      route: routes.supervisorDashboard,
      placement: "auto",
    },
    {
      id: "sup-community-telehealth",
      badge: "Outreach & Telehealth",
      title: "Community Outreach & Telehealth Quality",
      description:
        "Inspect CHW household outreach and remote telehealth consultation quality.",
      howToUse: "Open 'Community Health & Outreach' or 'Telehealth & Remote Advice' from the directory.",
      target: '[data-tour="dir-card-/community"]',
      route: routes.supervisorDashboard,
      placement: "auto",
    },
    {
      id: "sup-centres",
      badge: "Facilities",
      title: "Okene Healthcare Centres Directory",
      description:
        "View all participating Okene PHCs, their wards, operating hours, and service capabilities.",
      howToUse: "Open 'Okene Healthcare Centres' to verify facility readiness.",
      target: '[data-tour="dir-card-/centres"]',
      route: routes.supervisorDashboard,
      placement: "auto",
    },
    {
      id: "sup-analytics-page",
      badge: "Live Workspace",
      title: "Analytics, Alerts & NHMIS Exports",
      description:
        "We've opened Analytics & Reports! Compare clinic wait times, review preventive alerts, and export NHMIS summaries.",
      howToUse: "Use the filters to inspect individual Okene PHCs or LGA totals.",
      target: '[data-tour="analytics-workspace"]',
      route: routes.analytics,
      placement: "bottom",
    },
    {
      id: "sup-help",
      badge: "Help & Tutorials",
      title: "Help & Guided Tutorials",
      description:
        "You're all set! Click 'Take a Tour' in the header anytime to replay this walkthrough or open individual guides.",
      howToUse: "Tap 'Take a Tour' whenever you need quick guidance.",
      target: '[data-tour="workspace-help-trigger"]',
      fallbackTarget: '[data-tour="mobile-menu-button"]',
      route: routes.supervisorDashboard,
      placement: "bottom",
    },
  ],
};

export const ROLE_TOURS: Record<UserRole, RoleTourConfig> = {
  patient: PATIENT_TOUR,
  clinician: CLINICIAN_TOUR,
  nurse_midwife: NURSE_TOUR,
  phc_admin: PHC_ADMIN_TOUR,
  system_admin: SYSTEM_ADMIN_TOUR,
  chw: CHW_TOUR,
  pharmacist: PHARMACIST_TOUR,
  lab_personnel: LAB_TOUR,
  records_officer: RECORDS_TOUR,
  lga_supervisor: SUPERVISOR_TOUR,
};

export function getRoleTourConfig(role: UserRole): RoleTourConfig {
  return ROLE_TOURS[role] ?? PATIENT_TOUR;
}
