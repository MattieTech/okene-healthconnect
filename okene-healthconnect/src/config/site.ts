/**
 * Central site configuration.
 * Keep public copy, navigation and image references here so pages stay declarative
 * and modules share one source of truth across public, authentication, and 10 RBAC workspaces.
 */

export const siteConfig = {
  name: "Okene Health Connect",
  shortName: "OHC",
  projectLabel: "STUDENT PROJECT",
  tagline: "Better Healthcare, Closer to You.",
  description:
    "An integrated digital platform connecting patients, mothers and healthcare professionals across Primary Healthcare Centres in Okene LGA, Kogi State.",
  location: "Okene Local Government Area, Kogi State, Nigeria",
  contact: {
    email: "phc-support@okenehealthconnect.ng",
    phone: "+234 803 000 1100",
    emergencyPhone: "112",
  },
} as const;

/** Application routes across public, authentication, onboarding and all 10 HOD role dashboards. */
export const routes = {
  home: "/",
  services: "/#services",
  findPhc: "/#find-a-phc",
  about: "/#about",
  howItWorks: "/#how-it-works",
  maternal: "/#maternal-care",
  communication: "/#communication",
  centres: "/centres",
  privacy: "/privacy",
  terms: "/terms",

  // Authentication & onboarding
  login: "/login",
  register: "/register/patient",
  patientRegister: "/register/patient",
  patientOnboarding: "/patient/onboarding",
  staffLogin: "/staff/login",
  forgotPassword: "/forgot-password",
  resetPassword: "/reset-password",
  authCallback: "/auth/callback",

  // 10 Official HOD Role-specific dashboards
  patientDashboard: "/patient/dashboard",
  patientRecords: "/patient/records",
  patientAppointments: "/patient/appointments",
  doctorDashboard: "/doctor/dashboard",
  nurseDashboard: "/nurse/dashboard",
  chwDashboard: "/chw/dashboard",
  pharmacistDashboard: "/pharmacist/dashboard",
  labDashboard: "/lab/dashboard",
  recordsDashboard: "/records/dashboard",
  adminDashboard: "/admin/dashboard",
  supervisorDashboard: "/supervisor/dashboard",
  superAdminDashboard: "/super-admin/dashboard",
  staffDashboard: "/staff/dashboard",

  // Shared clinical & operational module routes
  patients: "/patients",
  appointments: "/appointments",
  consultations: "/consultations",
  diseaseManagement: "/disease-management",
  maternalCare: "/maternal",
  childHealth: "/child-health",
  pharmacy: "/pharmacy",
  laboratory: "/laboratory",
  referrals: "/referrals",
  community: "/community",
  education: "/education",
  offlineSync: "/offline-sync",
  analytics: "/analytics",
  auditLogs: "/audit-logs",
  telehealth: "/telehealth",
  staffAccounts: "/staff-accounts",
  settings: "/settings",
  waitingRoom: "/waiting-room",
} as const;

export const mainNav = [
  { label: "Home", href: routes.home },
  { label: "Services", href: routes.services },
  { label: "Find a PHC", href: routes.centres },
  { label: "About Us", href: routes.about },
] as const;

export const siteImages = {
  hero: {
    src: "/images/hero-mother-baby.jpg",
    alt: "A smiling mother holding her baby while a female healthcare worker in pink scrubs gently checks on the child at a primary healthcare centre.",
  },
  maternal: {
    src: "/images/hero-mother-baby.jpg",
    alt: "A mother cradling her baby during a warm check-up with a healthcare worker.",
    objectPosition: "58% center",
  },
} as const;
