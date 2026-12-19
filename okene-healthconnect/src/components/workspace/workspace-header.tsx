"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import {
  Activity,
  Baby,
  BarChart3,
  BookOpen,
  Building2,
  CalendarClock,
  Compass,
  FileText,
  Home,
  Languages,
  LayoutDashboard,
  Loader2,
  LogOut,
  type LucideIcon,
  Microscope,
  Pill,
  Search,
  Send,
  Settings,
  ShieldCheck,
  Stethoscope,
  Syringe,
  UserCog,
  Users,
  Video,
  Wifi,
} from "lucide-react";
import { InactivityGuard } from "@/components/auth/inactivity-guard";
import { Logo } from "@/components/brand/logo";
import { DURATION, EASE_CALM, SPRING_GENTLE } from "@/components/motion/motion-config";
import { GlobalCallAndNotificationBar } from "@/components/telehealth/global-call-and-notification-bar";
import { GlassModal } from "@/components/ui/glass";
import { routes } from "@/config/site";
import { signOutAction } from "@/lib/auth/actions";
import { dispatchTourEvent, TOUR_EVENTS } from "@/lib/tour/tour-events";
import {
  ANALYTICS_ROLES,
  APPOINTMENT_STAFF_ROLES,
  CHILD_HEALTH_ROLES,
  CLINICAL_CARE_ROLES,
  COMMUNITY_ROLES,
  DISEASE_REGISTER_ROLES,
  getDashboardForRole,
  LAB_ROLES,
  PATIENT_REGISTRY_ROLES,
  PHARMACY_ROLES,
  REFERRAL_ROLES,
  ROLE_LABELS,
  STAFF_MANAGEMENT_ROLES,
  TELEHEALTH_ROLES,
  type UserRole,
} from "@/lib/auth/roles";
import type { UserProfileSummary } from "@/lib/auth/server";
import { cn } from "@/lib/utils";

type NavKey =
  | "dashboard"
  | "patients"
  | "appointments"
  | "consultations"
  | "maternal"
  | "child_health"
  | "pharmacy"
  | "laboratory"
  | "referrals"
  | "community"
  | "education"
  | "offline_sync"
  | "analytics"
  | "audit_logs"
  | "telehealth"
  | "staff_accounts"
  | "disease_management"
  | "patient_records"
  | "patient_appointments";

type NavItem = {
  key: string;
  label: string;
  href: string;
  icon: LucideIcon;
  visible: boolean;
};

type NavGroup = {
  id: string;
  label: string;
  href: string;
  items: NavItem[];
};

function getInitials(profile: UserProfileSummary): string {
  const f = profile.firstName?.trim().charAt(0) ?? "";
  const l = profile.lastName?.trim().charAt(0) ?? "";
  return (f + l).toUpperCase() || "OH";
}

export function WorkspaceHeader({
  profile,
  activeNav,
}: {
  profile: UserProfileSummary;
  activeNav: NavKey;
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [patientResults, setPatientResults] = useState<
    Array<{ id: string; full_name: string; patient_number: string; phone?: string | null }>
  >([]);
  const [searchingPatients, setSearchingPatients] = useState(false);
  const [lang, setLang] = useState<"en" | "ebira">("en");
  const prefersReduced = useReducedMotion();

  useEffect(() => {
    const timer = window.setTimeout(() => {
      try {
        const saved = localStorage.getItem("okene_lang");
        if (saved === "ebira" || saved === "en") setLang(saved);
      } catch {
        // Ignore
      }
    }, 0);
    const onLangChanged = (e: Event) => {
      const next = (e as CustomEvent<"en" | "ebira">).detail;
      if (next === "en" || next === "ebira") setLang(next);
    };
    window.addEventListener("ohc:lang-changed", onLangChanged);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("ohc:lang-changed", onLangChanged);
    };
  }, []);

  async function toggleMobileLanguage() {
    const next: "en" | "ebira" = lang === "en" ? "ebira" : "en";
    setLang(next);
    window.dispatchEvent(new CustomEvent("ohc:lang-changed", { detail: next }));
    try {
      localStorage.setItem("okene_lang", next);
    } catch {
      // Ignore
    }
    await fetch("/api/notifications/preferences", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ preferred_language: next }),
    }).catch(() => {});
  }

  const hasAnyRole = (list: readonly UserRole[]) => profile.allRoles.some((r) => list.includes(r));
  const canAccessPatientRegistry = hasAnyRole(PATIENT_REGISTRY_ROLES);
  const canManageAppointments = hasAnyRole(APPOINTMENT_STAFF_ROLES);
  const canAccessConsultations = hasAnyRole(CLINICAL_CARE_ROLES);
  const canAccessChildHealth = hasAnyRole(CHILD_HEALTH_ROLES);
  const canAccessPharmacy = hasAnyRole(PHARMACY_ROLES);
  const canAccessLab = hasAnyRole(LAB_ROLES);
  const canAccessReferrals = hasAnyRole(REFERRAL_ROLES);
  const canAccessCommunity = hasAnyRole(COMMUNITY_ROLES);
  const canAccessAnalytics = hasAnyRole(ANALYTICS_ROLES);
  const canAccessTelehealth = hasAnyRole(TELEHEALTH_ROLES);
  const canManageStaff = hasAnyRole(STAFF_MANAGEMENT_ROLES);
  const canAccessDiseases = hasAnyRole(DISEASE_REGISTER_ROLES);
  const dashboardHref = getDashboardForRole(profile.role);

  const groups: NavGroup[] =
    profile.role === "patient"
      ? [
          {
            id: "overview",
            label: "Overview",
            href: dashboardHref,
            items: [
              { key: "dashboard", label: "My Dashboard", href: dashboardHref, icon: LayoutDashboard, visible: true },
              {
                key: "patient_records",
                label: "QR Card & Health Record",
                href: routes.patientRecords,
                icon: FileText,
                visible: true,
              },
              {
                key: "patient_appointments",
                label: "Appointments",
                href: routes.patientAppointments,
                icon: CalendarClock,
                visible: true,
              },
              { key: "centres", label: "Okene Centres", href: routes.centres, icon: Building2, visible: true },
            ],
          },
          {
            id: "care",
            label: "Care & Support",
            href: routes.telehealth,
            items: [
              { key: "telehealth", label: "Telehealth Chat", href: routes.telehealth, icon: Video, visible: true },
              {
                key: "education",
                label: "Health Guides & Feedback",
                href: routes.education,
                icon: BookOpen,
                visible: true,
              },
            ],
          },
        ]
      : [
          {
            id: "overview",
            label: "Overview",
            href: dashboardHref,
            items: [
              { key: "dashboard", label: "Dashboard", href: dashboardHref, icon: LayoutDashboard, visible: true },
              { key: "staff_accounts", label: "Staff Accounts", href: routes.staffAccounts, icon: UserCog, visible: canManageStaff },
              { key: "patients", label: "Patient Registry", href: routes.patients, icon: Users, visible: canAccessPatientRegistry },
              {
                key: "appointments",
                label: "Queue & Bookings",
                href: routes.appointments,
                icon: CalendarClock,
                visible: canManageAppointments,
              },
              { key: "analytics", label: "Reports & Alerts", href: routes.analytics, icon: BarChart3, visible: canAccessAnalytics },
              { key: "centres", label: "Okene PHCs", href: routes.centres, icon: Building2, visible: true },
            ],
          },
          {
            id: "patient_care",
            label: "Patient Care",
            href: canAccessPatientRegistry ? routes.patients : routes.appointments,
            items: [
              { key: "patients", label: "Patient Registry", href: routes.patients, icon: Users, visible: canAccessPatientRegistry },
              {
                key: "appointments",
                label: "Queue & Appointments",
                href: routes.appointments,
                icon: CalendarClock,
                visible: canManageAppointments,
              },
              {
                key: "consultations",
                label: "Consultations & Vitals",
                href: routes.consultations,
                icon: Stethoscope,
                visible: canAccessConsultations,
              },
              { key: "telehealth", label: "Telehealth", href: routes.telehealth, icon: Video, visible: canAccessTelehealth },
            ],
          },
          {
            id: "maternal_child",
            label: "Maternal & Child",
            href: canAccessConsultations ? routes.maternalCare : routes.childHealth,
            items: [
              {
                key: "maternal",
                label: "Maternal, ANC & Family Planning",
                href: routes.maternalCare,
                icon: Baby,
                visible: canAccessConsultations,
              },
              {
                key: "child_health",
                label: "Child Health & Immunisation",
                href: routes.childHealth,
                icon: Syringe,
                visible: canAccessChildHealth,
              },
            ],
          },
          {
            id: "clinical_services",
            label: "Clinical Services",
            href: canAccessPharmacy ? routes.pharmacy : canAccessLab ? routes.laboratory : routes.referrals,
            items: [
              { key: "pharmacy", label: "Pharmacy & Stock", href: routes.pharmacy, icon: Pill, visible: canAccessPharmacy },
              { key: "laboratory", label: "Laboratory", href: routes.laboratory, icon: Microscope, visible: canAccessLab },
              { key: "referrals", label: "Hospital Referrals", href: routes.referrals, icon: Send, visible: canAccessReferrals },
              {
                key: "disease_management",
                label: "Disease Care",
                href: routes.diseaseManagement,
                icon: Activity,
                visible: canAccessDiseases,
              },
            ],
          },
          {
            id: "community_reports",
            label: "Outreach & Reports",
            href: canAccessAnalytics ? routes.analytics : routes.community,
            items: [
              { key: "community", label: "Community Health", href: routes.community, icon: Home, visible: canAccessCommunity },
              { key: "education", label: "Education & Feedback", href: routes.education, icon: BookOpen, visible: true },
              { key: "offline_sync", label: "Offline Sync", href: routes.offlineSync, icon: Wifi, visible: true },
              { key: "analytics", label: "Analytics & Reports", href: routes.analytics, icon: BarChart3, visible: canAccessAnalytics },
              { key: "audit_logs", label: "Audit Trail", href: routes.auditLogs, icon: ShieldCheck, visible: canManageStaff },
            ],
          },
        ];

  const visibleGroups = groups
    .map((g) => ({ ...g, items: g.items.filter((i) => i.visible) }))
    .filter((g) => g.items.length > 0);

  const detectedGroupId =
    visibleGroups.find((g) => g.id !== "overview" && g.items.some((i) => i.key === activeNav))?.id ??
    visibleGroups[0]?.id ??
    "overview";

  const [selectedGroupId, setSelectedGroupId] = useState<string>(detectedGroupId);
  const currentGroup = visibleGroups.find((g) => g.id === selectedGroupId) ?? visibleGroups[0];

  useEffect(() => {
    const handleSelectGroup = (e: Event) => {
      const custom = e as CustomEvent<{ groupId?: string }>;
      const targetId = custom.detail?.groupId;
      if (targetId && visibleGroups.some((g) => g.id === targetId)) {
        setSelectedGroupId(targetId);
      }
    };
    window.addEventListener(TOUR_EVENTS.SELECT_NAV_GROUP, handleSelectGroup);
    return () => window.removeEventListener(TOUR_EVENTS.SELECT_NAV_GROUP, handleSelectGroup);
  }, [visibleGroups]);

  // Global Cmd/Ctrl+K shortcut for floating glass search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen((v) => !v);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  // Debounced live patient search for authorized staff
  useEffect(() => {
    if (!searchOpen || !canAccessPatientRegistry) return;
    const q = searchQuery.trim();
    if (q.length < 2) {
      const t = window.setTimeout(() => setPatientResults([]), 0);
      return () => window.clearTimeout(t);
    }
    let cancelled = false;
    const timer = window.setTimeout(async () => {
      setSearchingPatients(true);
      try {
        const res = await fetch(`/api/patients/search?q=${encodeURIComponent(q)}`, { cache: "no-store" });
        if (!res.ok || cancelled) return;
        const data = (await res.json()) as {
          results?: Array<{ id: string; full_name: string; patient_number: string; phone?: string | null }>;
        };
        if (!cancelled && Array.isArray(data.results)) {
          setPatientResults(data.results.slice(0, 6));
        }
      } catch {
        // Ignore transient errors
      } finally {
        if (!cancelled) setSearchingPatients(false);
      }
    }, 240);
    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchOpen, searchQuery, canAccessPatientRegistry]);

  const allQuickLinks = Array.from(
    new Map(
      visibleGroups
        .flatMap((g) => g.items)
        .concat([{ key: "settings", label: "Profile & Settings", href: routes.settings, icon: Settings, visible: true }])
        .map((item) => [item.href, item]),
    ).values(),
  );
  const filteredLinks = searchQuery.trim()
    ? allQuickLinks.filter((item) => item.label.toLowerCase().includes(searchQuery.trim().toLowerCase()))
    : allQuickLinks.slice(0, 8);

  const fullName = `${profile.firstName ?? ""} ${profile.lastName ?? ""}`.trim() || profile.email || "User";

  return (
    <>
      <InactivityGuard />
      <header className="glass-nav sticky top-0 z-40 print:hidden">
        {/* Tier 1: Primary Navigation Bar */}
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2.5 px-4 sm:px-6">
          <div className="flex shrink-0 items-center gap-2.5">
            <Logo />
          </div>

          <nav
            aria-label="Primary sections"
            data-tour="workspace-primary-nav"
            className="hidden items-center gap-0.5 lg:flex xl:gap-1"
          >
            {visibleGroups.map((group) => {
              const isActive = group.id === currentGroup?.id;
              return (
                <button
                  key={group.id}
                  type="button"
                  onClick={() => setSelectedGroupId(group.id)}
                  className={cn(
                    "relative inline-flex h-9 shrink-0 cursor-pointer items-center rounded-full px-2.5 text-xs font-bold whitespace-nowrap transition-colors xl:px-3",
                    isActive ? "text-white" : "text-muted hover:bg-white/70 hover:text-berry",
                  )}
                >
                  {isActive && (
                    <motion.span
                      layoutId="workspace-nav-group-pill"
                      transition={prefersReduced ? { duration: 0 } : SPRING_GENTLE}
                      aria-hidden="true"
                      className="absolute inset-0 rounded-full bg-berry shadow-soft"
                    />
                  )}
                  <span className="relative z-10">{group.label}</span>
                </button>
              );
            })}
          </nav>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search workspace and patients"
              title="Quick Search (Ctrl+K)"
              className="glass-pill inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold text-ink transition-all hover:border-berry/35 hover:text-berry xl:px-3"
            >
              <Search className="size-3.5 text-berry" aria-hidden="true" />
              <span className="hidden md:inline">Search</span>
              <kbd className="hidden rounded bg-blush/80 px-1.5 py-0.5 text-[10px] font-bold text-berry xl:inline">
                ⌘K
              </kbd>
            </button>

            <GlobalCallAndNotificationBar currentUserId={profile.id} />

            <button
              type="button"
              data-tour="workspace-help-trigger"
              onClick={() => dispatchTourEvent(TOUR_EVENTS.OPEN_HELP)}
              aria-label="Take a Tour and Help"
              title="Help & Guided Tutorials"
              className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-berry/25 bg-soft/90 px-2.5 text-xs font-bold text-berry transition-colors hover:bg-blush focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent xl:px-3"
            >
              <Compass className="size-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Take a Tour</span>
            </button>

            <Link
              href={routes.settings}
              title={`${fullName} · Profile & Settings`}
              className="glass-pill hidden items-center gap-1.5 rounded-full p-1 transition-all hover:border-berry/35 md:flex xl:pr-2.5"
            >
              <span className="inline-flex size-6 items-center justify-center rounded-full bg-blush text-[11px] font-extrabold text-berry">
                {getInitials(profile)}
              </span>
              <span className="hidden max-w-24 truncate text-xs font-semibold text-ink xl:inline">{fullName}</span>
            </Link>

            <form action={signOutAction} className="hidden lg:block">
              <button
                type="submit"
                aria-label="Sign out"
                title="Sign out"
                className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-white px-2.5 text-xs font-semibold text-ink transition-colors hover:border-berry/30 hover:bg-blush hover:text-berry focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent xl:px-3"
              >
                <LogOut className="size-3.5" aria-hidden="true" />
                <span className="hidden xl:inline">Sign out</span>
              </button>
            </form>

            <button
              type="button"
              data-tour="mobile-menu-button"
              onClick={() => setMobileOpen((prev) => !prev)}
              aria-expanded={mobileOpen}
              aria-label={mobileOpen ? "Close workspace menu" : "Open workspace menu"}
              className="inline-flex size-10 cursor-pointer items-center justify-center rounded-full border border-line bg-white text-ink transition-colors duration-200 hover:border-berry/30 hover:bg-soft hover:text-berry active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent lg:hidden"
            >
              <span className="relative flex size-5 flex-col items-center justify-center" aria-hidden="true">
                <motion.span
                  className="absolute h-[2px] w-4 rounded-full bg-current"
                  animate={mobileOpen ? { rotate: 45, y: 0 } : { rotate: 0, y: -5 }}
                  transition={prefersReduced ? { duration: 0 } : SPRING_GENTLE}
                />
                <motion.span
                  className="absolute h-[2px] w-4 rounded-full bg-current"
                  animate={mobileOpen ? { opacity: 0, scaleX: 0.35 } : { opacity: 1, scaleX: 1 }}
                  transition={prefersReduced ? { duration: 0 } : { duration: DURATION.fast, ease: EASE_CALM }}
                />
                <motion.span
                  className="absolute h-[2px] w-4 rounded-full bg-current"
                  animate={mobileOpen ? { rotate: -45, y: 0 } : { rotate: 0, y: 5 }}
                  transition={prefersReduced ? { duration: 0 } : SPRING_GENTLE}
                />
              </span>
            </button>
          </div>
        </div>

        {/* Tier 2: Contextual Sub-Navigation Strip */}
        {currentGroup && (
          <div className="hidden border-t border-line/70 bg-warm/80 lg:block">
            <div className="mx-auto flex h-11 max-w-7xl items-center gap-1.5 px-4 sm:px-6">
              <span className="mr-2 text-[11px] font-bold uppercase tracking-wider text-muted">
                {currentGroup.label}:
              </span>
              {currentGroup.items.map((item) => {
                const Icon = item.icon;
                const isActive = item.key === activeNav;
                return (
                  <Link
                    key={`${currentGroup.id}-${item.key}`}
                    href={item.href}
                    className={cn(
                      "inline-flex h-7.5 items-center gap-1.5 rounded-full px-3 text-xs font-semibold whitespace-nowrap transition-colors",
                      isActive
                        ? "bg-blush text-berry ring-1 ring-berry/20"
                        : "text-muted hover:bg-white hover:text-ink",
                    )}
                  >
                    <Icon className="size-3.5" aria-hidden="true" />
                    <span>{item.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        {/* Mobile Drawer */}
        <AnimatePresence>
          {mobileOpen && (
            <motion.div
              initial={prefersReduced ? { opacity: 1 } : { opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={prefersReduced ? { opacity: 0 } : { opacity: 0, height: 0 }}
              transition={prefersReduced ? { duration: 0 } : { duration: 0.24, ease: EASE_CALM }}
              className="overflow-hidden border-t border-line bg-white lg:hidden"
            >
              <div className="space-y-4 px-5 py-4">
              {visibleGroups.map((group) => (
                <div key={group.id}>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-muted">{group.label}</p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      const isActive = item.key === activeNav;
                      return (
                        <Link
                          key={`mob-${group.id}-${item.key}`}
                          href={item.href}
                          onClick={() => setMobileOpen(false)}
                          className={cn(
                            "inline-flex h-8 items-center gap-1.5 rounded-full px-3 text-xs font-semibold",
                            isActive ? "bg-blush text-berry" : "border border-line bg-warm text-ink",
                          )}
                        >
                          <Icon className="size-3.5" aria-hidden="true" />
                          <span>{item.label}</span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              ))}

              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                <Link
                  href={routes.settings}
                  onClick={() => setMobileOpen(false)}
                  className="flex min-w-0 items-center gap-2.5 rounded-2xl p-1 transition-colors hover:bg-soft"
                >
                  <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-blush text-xs font-extrabold text-berry">
                    {getInitials(profile)}
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-ink">{fullName}</p>
                    <p className="truncate text-[11px] text-muted">{ROLE_LABELS[profile.role]} · Settings</p>
                  </div>
                </Link>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void toggleMobileLanguage()}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-line bg-warm px-3.5 text-xs font-bold text-ink transition-colors hover:border-berry/35 hover:bg-blush hover:text-berry"
                  >
                    <Languages className="size-3.5" aria-hidden="true" />
                    <span>{lang === "ebira" ? "Language: Ebira" : "Language: English"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setMobileOpen(false);
                      dispatchTourEvent(TOUR_EVENTS.OPEN_HELP);
                    }}
                    className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-berry/25 bg-soft px-3.5 text-xs font-bold text-berry transition-colors hover:bg-blush"
                  >
                    <Compass className="size-3.5" aria-hidden="true" />
                    <span>Take a Tour</span>
                  </button>

                  <form action={signOutAction}>
                    <button
                      type="submit"
                      className="inline-flex h-9 cursor-pointer items-center gap-1.5 rounded-full border border-rose-200 bg-rose-50 px-4 text-xs font-bold text-rose-700 transition-colors hover:bg-rose-100"
                    >
                      <LogOut className="size-3.5" aria-hidden="true" />
                      <span>Sign out</span>
                    </button>
                  </form>
                </div>
              </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <GlassModal
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
        title="Quick Search"
        subtitle="Jump to any healthcare module or search registered patients."
        maxWidthClass="max-w-lg"
      >
        <div className="space-y-4">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-berry" aria-hidden="true" />
            <input
              type="search"
              autoFocus
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={
                canAccessPatientRegistry
                  ? "Search modules, or type a patient name / ID..."
                  : "Search modules (appointments, telehealth, records...)"
              }
              className="h-11 w-full rounded-2xl border border-line bg-white/90 pr-4 pl-10 text-sm text-ink outline-none focus:border-berry"
            />
          </div>

          {canAccessPatientRegistry && searchQuery.trim().length >= 2 && (
            <div>
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted">
                Patients {searchingPatients ? "(Searching...)" : ""}
              </p>
              {searchingPatients ? (
                <div className="flex items-center gap-2 py-2 text-xs text-muted">
                  <Loader2 className="size-3.5 animate-spin text-berry" /> Searching patient registry...
                </div>
              ) : patientResults.length === 0 ? (
                <p className="py-1 text-xs text-muted">No matching patients found.</p>
              ) : (
                <div className="space-y-1.5">
                  {patientResults.map((p) => (
                    <Link
                      key={p.id}
                      href={`/patients/${p.id}`}
                      onClick={() => setSearchOpen(false)}
                      className="flex items-center justify-between rounded-2xl border border-line/80 bg-white/80 px-3.5 py-2.5 text-xs transition-colors hover:border-berry/35 hover:bg-soft"
                    >
                      <span className="font-bold text-ink">{p.full_name}</span>
                      <span className="font-mono text-[11px] text-berry">{p.patient_number}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          )}

          <div>
            <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-muted">Workspace Modules</p>
            {filteredLinks.length === 0 ? (
              <p className="py-2 text-xs text-muted">No matching modules found.</p>
            ) : (
              <div className="grid gap-1.5 sm:grid-cols-2">
                {filteredLinks.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setSearchOpen(false)}
                      className="flex items-center gap-2.5 rounded-2xl border border-line/80 bg-white/80 px-3 py-2.5 text-xs font-semibold text-ink transition-colors hover:border-berry/35 hover:bg-soft hover:text-berry"
                    >
                      <span className="inline-flex size-7 shrink-0 items-center justify-center rounded-xl bg-blush text-berry">
                        <Icon className="size-3.5" aria-hidden="true" />
                      </span>
                      <span className="truncate">{item.label}</span>
                    </Link>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </GlassModal>
    </>
  );
}
