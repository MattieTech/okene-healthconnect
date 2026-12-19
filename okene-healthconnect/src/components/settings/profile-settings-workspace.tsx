"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Bell,
  Building2,
  CheckCircle2,
  Globe,
  KeyRound,
  Loader2,
  Mail,
  Phone,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { AnimatedTabs, GlassCard } from "@/components/ui/glass";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/toast-provider";
import { ROLE_LABELS } from "@/lib/auth/roles";
import type { UserProfileSummary } from "@/lib/auth/server";

type SettingsTab = "profile" | "security" | "preferences";

type NotificationPrefs = {
  in_app_enabled: boolean;
  email_enabled: boolean;
  sms_enabled: boolean;
  preferred_language: "en" | "ebira";
};

export function ProfileSettingsWorkspace({ profile }: { profile: UserProfileSummary }) {
  const router = useRouter();
  const toast = useToast();
  const [tab, setTab] = useState<SettingsTab>("profile");

  // Profile form state
  const [firstName, setFirstName] = useState(profile.firstName ?? "");
  const [lastName, setLastName] = useState(profile.lastName ?? "");
  const [email, setEmail] = useState(profile.email ?? "");
  const [phone, setPhone] = useState(profile.phone ?? "");
  const [profileErrors, setProfileErrors] = useState<Record<string, string>>({});
  const [savingProfile, setSavingProfile] = useState(false);

  // Password form state
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordErrors, setPasswordErrors] = useState<Record<string, string>>({});
  const [savingPassword, setSavingPassword] = useState(false);

  // Notification & language preferences state
  const [prefs, setPrefs] = useState<NotificationPrefs>({
    in_app_enabled: true,
    email_enabled: true,
    sms_enabled: true,
    preferred_language: "en",
  });
  const [loadingPrefs, setLoadingPrefs] = useState(true);
  const [savingPrefs, setSavingPrefs] = useState(false);

  useEffect(() => {
    let active = true;
    fetch("/api/notifications/preferences", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) return null;
        return (await res.json()) as Partial<NotificationPrefs>;
      })
      .then((data) => {
        if (!active || !data) return;
        setPrefs({
          in_app_enabled: data.in_app_enabled ?? true,
          email_enabled: data.email_enabled ?? true,
          sms_enabled: data.sms_enabled ?? true,
          preferred_language: data.preferred_language === "ebira" ? "ebira" : "en",
        });
      })
      .catch(() => {})
      .finally(() => {
        if (active) setLoadingPrefs(false);
      });
    return () => {
      active = false;
    };
  }, []);

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!firstName.trim()) errs.firstName = "First name is required.";
    if (!lastName.trim()) errs.lastName = "Last name is required.";
    if (!email.trim() && !phone.trim()) {
      errs.email = "Provide at least an email address or phone number.";
      errs.phone = "Provide at least an email address or phone number.";
    }
    setProfileErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingProfile(true);
    const loadingId = toast.loading("Saving your profile changes...", "Updating Profile");
    try {
      const res = await fetch("/api/auth/me", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email: email.trim() || null,
          phone: phone.trim() || null,
        }),
      });
      const payload = (await res.json().catch(() => null)) as {
        detail?: string;
        phone?: string[];
        email?: string[];
        user?: { first_name?: string; last_name?: string; email?: string | null; phone?: string | null };
      } | null;

      if (!res.ok) {
        const msg =
          payload?.detail ||
          payload?.phone?.[0] ||
          payload?.email?.[0] ||
          "Could not update your profile.";
        if (payload?.phone?.[0]) setProfileErrors({ phone: payload.phone[0] });
        if (payload?.email?.[0]) setProfileErrors({ email: payload.email[0] });
        toast.updateToast(loadingId, { tone: "error", title: "Update Failed", message: msg });
        return;
      }

      if (payload?.user) {
        setFirstName(payload.user.first_name ?? firstName);
        setLastName(payload.user.last_name ?? lastName);
        setEmail(payload.user.email ?? "");
        setPhone(payload.user.phone ?? "");
      }
      toast.updateToast(loadingId, {
        tone: "success",
        title: "Profile Saved",
        message: "Your personal details have been updated.",
      });
      router.refresh();
    } catch {
      toast.updateToast(loadingId, {
        tone: "error",
        title: "Network Error",
        message: "Unable to reach the server. Please try again.",
      });
    } finally {
      setSavingProfile(false);
    }
  }

  async function handleChangePassword(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!currentPassword) errs.currentPassword = "Enter your current password.";
    if (newPassword.length < 8) errs.newPassword = "New password must be at least 8 characters.";
    if (newPassword !== confirmPassword) errs.confirmPassword = "Passwords do not match.";
    setPasswordErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setSavingPassword(true);
    const loadingId = toast.loading("Updating your password...", "Security");
    try {
      const res = await fetch("/api/auth/password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          current_password: currentPassword,
          password: newPassword,
        }),
      });
      const payload = (await res.json().catch(() => null)) as { detail?: string } | null;
      if (!res.ok) {
        const msg = payload?.detail || "Could not update password.";
        if (msg.toLowerCase().includes("current")) {
          setPasswordErrors({ currentPassword: msg });
        }
        toast.updateToast(loadingId, { tone: "error", title: "Password Update Failed", message: msg });
        return;
      }

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
      setPasswordErrors({});
      toast.updateToast(loadingId, {
        tone: "success",
        title: "Password Updated",
        message: "Your account password has been changed.",
      });
    } catch {
      toast.updateToast(loadingId, {
        tone: "error",
        title: "Network Error",
        message: "Unable to reach the server. Please try again.",
      });
    } finally {
      setSavingPassword(false);
    }
  }

  async function handleSavePreferences(e: React.FormEvent) {
    e.preventDefault();
    setSavingPrefs(true);
    const loadingId = toast.loading("Saving your notification & language preferences...", "Settings");
    try {
      const res = await fetch("/api/notifications/preferences", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(prefs),
      });
      const payload = (await res.json().catch(() => null)) as { detail?: string } | null;
      if (!res.ok) {
        toast.updateToast(loadingId, {
          tone: "error",
          title: "Save Failed",
          message: payload?.detail || "Could not save preferences.",
        });
        return;
      }
      try {
        localStorage.setItem("okene_lang", prefs.preferred_language);
      } catch {
        // Ignore
      }
      window.dispatchEvent(new CustomEvent("ohc:lang-changed", { detail: prefs.preferred_language }));
      toast.updateToast(loadingId, {
        tone: "success",
        title: "Preferences Saved",
        message: "Your notification and language settings are up to date.",
      });
    } catch {
      toast.updateToast(loadingId, {
        tone: "error",
        title: "Network Error",
        message: "Unable to save preferences right now.",
      });
    } finally {
      setSavingPrefs(false);
    }
  }

  const roleLabel = ROLE_LABELS[profile.role] ?? profile.role;
  const initials =
    `${profile.firstName?.charAt(0) ?? ""}${profile.lastName?.charAt(0) ?? ""}`.toUpperCase() || "OH";

  return (
    <div className="space-y-6">
      {/* Layered Profile Summary Banner */}
      <GlassCard tone="blush" className="p-5 sm:p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-4">
            <span className="inline-flex size-14 shrink-0 items-center justify-center rounded-2xl border border-white/80 bg-white/90 text-lg font-extrabold text-berry shadow-soft">
              {initials}
            </span>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg font-extrabold text-ink">
                  {profile.firstName} {profile.lastName}
                </h2>
                <span className="rounded-full bg-berry px-2.5 py-0.5 text-[11px] font-bold text-white">
                  {roleLabel}
                </span>
              </div>
              <p className="mt-0.5 truncate text-xs text-muted">
                {profile.email || "No email"} {profile.phone ? `· ${profile.phone}` : ""}
              </p>
              {profile.facilityName && (
                <p className="mt-1 inline-flex items-center gap-1.5 text-xs font-semibold text-berry">
                  <Building2 className="size-3.5" aria-hidden="true" />
                  <span>{profile.facilityName}</span>
                </p>
              )}
            </div>
          </div>

          <AnimatedTabs<SettingsTab>
            layoutId="settings-tabs"
            activeTab={tab}
            onChange={setTab}
            tabs={[
              { id: "profile", label: "Profile", icon: <UserRound className="size-3.5" /> },
              { id: "security", label: "Security", icon: <KeyRound className="size-3.5" /> },
              { id: "preferences", label: "Notifications", icon: <Bell className="size-3.5" /> },
            ]}
          />
        </div>
      </GlassCard>

      {tab === "profile" && (
        <GlassCard tone="strong" className="p-6">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-blush text-berry">
              <UserRound className="size-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-bold text-ink">Personal Information</h3>
              <p className="text-xs text-muted">Keep your name and contact details accurate for clinic visits and alerts.</p>
            </div>
          </div>

          <form onSubmit={handleSaveProfile} className="space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="prof-first" className="mb-1.5 block text-xs font-bold text-ink">
                  First Name *
                </label>
                <input
                  id="prof-first"
                  value={firstName}
                  onChange={(e) => {
                    setFirstName(e.target.value);
                    setProfileErrors((p) => ({ ...p, firstName: "" }));
                  }}
                  className="h-11 w-full rounded-2xl border border-line bg-white/90 px-3.5 text-sm text-ink outline-none transition-colors focus:border-berry"
                />
                {profileErrors.firstName && (
                  <p role="alert" className="mt-1 text-xs font-semibold text-rose-700">
                    {profileErrors.firstName}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="prof-last" className="mb-1.5 block text-xs font-bold text-ink">
                  Last Name *
                </label>
                <input
                  id="prof-last"
                  value={lastName}
                  onChange={(e) => {
                    setLastName(e.target.value);
                    setProfileErrors((p) => ({ ...p, lastName: "" }));
                  }}
                  className="h-11 w-full rounded-2xl border border-line bg-white/90 px-3.5 text-sm text-ink outline-none transition-colors focus:border-berry"
                />
                {profileErrors.lastName && (
                  <p role="alert" className="mt-1 text-xs font-semibold text-rose-700">
                    {profileErrors.lastName}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="prof-phone" className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink">
                  <Phone className="size-3.5 text-berry" aria-hidden="true" />
                  Phone Number
                </label>
                <input
                  id="prof-phone"
                  type="tel"
                  value={phone}
                  onChange={(e) => {
                    setPhone(e.target.value);
                    setProfileErrors((p) => ({ ...p, phone: "" }));
                  }}
                  placeholder="0803 100 0000"
                  className="h-11 w-full rounded-2xl border border-line bg-white/90 px-3.5 text-sm text-ink outline-none transition-colors focus:border-berry"
                />
                {profileErrors.phone && (
                  <p role="alert" className="mt-1 text-xs font-semibold text-rose-700">
                    {profileErrors.phone}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="prof-email" className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink">
                  <Mail className="size-3.5 text-berry" aria-hidden="true" />
                  Email Address
                </label>
                <input
                  id="prof-email"
                  type="email"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    setProfileErrors((p) => ({ ...p, email: "" }));
                  }}
                  placeholder="you@example.com"
                  className="h-11 w-full rounded-2xl border border-line bg-white/90 px-3.5 text-sm text-ink outline-none transition-colors focus:border-berry"
                />
                {profileErrors.email && (
                  <p role="alert" className="mt-1 text-xs font-semibold text-rose-700">
                    {profileErrors.email}
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <Button type="submit" disabled={savingProfile}>
                {savingProfile && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                <span>{savingProfile ? "Saving..." : "Save Profile Changes"}</span>
              </Button>
            </div>
          </form>
        </GlassCard>
      )}

      {tab === "security" && (
        <GlassCard tone="strong" className="p-6">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-blush text-berry">
              <ShieldCheck className="size-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-bold text-ink">Change Password</h3>
              <p className="text-xs text-muted">Choose a strong password (at least 8 characters) to protect your health account.</p>
            </div>
          </div>

          <form onSubmit={handleChangePassword} className="max-w-lg space-y-4">
            <div>
              <label htmlFor="sec-cur" className="mb-1.5 block text-xs font-bold text-ink">
                Current Password *
              </label>
              <input
                id="sec-cur"
                type="password"
                value={currentPassword}
                onChange={(e) => {
                  setCurrentPassword(e.target.value);
                  setPasswordErrors((p) => ({ ...p, currentPassword: "" }));
                }}
                className="h-11 w-full rounded-2xl border border-line bg-white/90 px-3.5 text-sm text-ink outline-none transition-colors focus:border-berry"
              />
              {passwordErrors.currentPassword && (
                <p role="alert" className="mt-1 text-xs font-semibold text-rose-700">
                  {passwordErrors.currentPassword}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="sec-new" className="mb-1.5 block text-xs font-bold text-ink">
                New Password *
              </label>
              <input
                id="sec-new"
                type="password"
                value={newPassword}
                onChange={(e) => {
                  setNewPassword(e.target.value);
                  setPasswordErrors((p) => ({ ...p, newPassword: "" }));
                }}
                className="h-11 w-full rounded-2xl border border-line bg-white/90 px-3.5 text-sm text-ink outline-none transition-colors focus:border-berry"
              />
              {passwordErrors.newPassword && (
                <p role="alert" className="mt-1 text-xs font-semibold text-rose-700">
                  {passwordErrors.newPassword}
                </p>
              )}
            </div>

            <div>
              <label htmlFor="sec-confirm" className="mb-1.5 block text-xs font-bold text-ink">
                Confirm New Password *
              </label>
              <input
                id="sec-confirm"
                type="password"
                value={confirmPassword}
                onChange={(e) => {
                  setConfirmPassword(e.target.value);
                  setPasswordErrors((p) => ({ ...p, confirmPassword: "" }));
                }}
                className="h-11 w-full rounded-2xl border border-line bg-white/90 px-3.5 text-sm text-ink outline-none transition-colors focus:border-berry"
              />
              {passwordErrors.confirmPassword && (
                <p role="alert" className="mt-1 text-xs font-semibold text-rose-700">
                  {passwordErrors.confirmPassword}
                </p>
              )}
            </div>

            <div className="pt-2">
              <Button type="submit" disabled={savingPassword}>
                {savingPassword && <Loader2 className="size-4 animate-spin" aria-hidden="true" />}
                <span>{savingPassword ? "Updating..." : "Update Password"}</span>
              </Button>
            </div>
          </form>
        </GlassCard>
      )}

      {tab === "preferences" && (
        <GlassCard tone="strong" className="p-6">
          <div className="mb-5 flex items-center gap-2.5">
            <span className="inline-flex size-9 items-center justify-center rounded-xl bg-blush text-berry">
              <Bell className="size-4" aria-hidden="true" />
            </span>
            <div>
              <h3 className="text-base font-bold text-ink">Notification &amp; Language Settings</h3>
              <p className="text-xs text-muted">Control how you receive appointment reminders, telehealth alerts, and language prompts.</p>
            </div>
          </div>

          {loadingPrefs ? (
            <div className="flex items-center gap-2 py-6 text-xs text-muted">
              <Loader2 className="size-4 animate-spin text-berry" aria-hidden="true" />
              <span>Loading your preferences...</span>
            </div>
          ) : (
            <form onSubmit={handleSavePreferences} className="space-y-4">
              <div className="grid gap-3 sm:grid-cols-3">
                {[
                  {
                    key: "in_app_enabled" as const,
                    title: "In-App Alerts",
                    desc: "Show live appointment & message popups inside the app.",
                  },
                  {
                    key: "email_enabled" as const,
                    title: "Email Reminders",
                    desc: "Receive clinic visit summaries and reminders via email.",
                  },
                  {
                    key: "sms_enabled" as const,
                    title: "SMS Reminders",
                    desc: "Receive Nigerian SMS reminders for upcoming PHC visits.",
                  },
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex cursor-pointer items-start gap-3 rounded-2xl border border-line/80 bg-white/80 p-4 transition-colors hover:border-berry/35"
                  >
                    <input
                      type="checkbox"
                      checked={prefs[item.key]}
                      onChange={(e) => setPrefs((p) => ({ ...p, [item.key]: e.target.checked }))}
                      className="mt-0.5 size-4 rounded border-line accent-berry"
                    />
                    <div className="text-xs">
                      <p className="font-bold text-ink">{item.title}</p>
                      <p className="mt-0.5 text-muted">{item.desc}</p>
                    </div>
                  </label>
                ))}
              </div>

              <div className="max-w-xs">
                <label htmlFor="pref-lang" className="mb-1.5 flex items-center gap-1.5 text-xs font-bold text-ink">
                  <Globe className="size-3.5 text-berry" aria-hidden="true" />
                  Preferred Language
                </label>
                <select
                  id="pref-lang"
                  value={prefs.preferred_language}
                  onChange={(e) =>
                    setPrefs((p) => ({
                      ...p,
                      preferred_language: e.target.value === "ebira" ? "ebira" : "en",
                    }))
                  }
                  className="h-11 w-full rounded-2xl border border-line bg-white/90 px-3 text-sm text-ink outline-none focus:border-berry"
                >
                  <option value="en">English (Nigeria)</option>
                  <option value="ebira">Ebira (Okene Local Language)</option>
                </select>
              </div>

              <div className="flex justify-end pt-2">
                <Button type="submit" disabled={savingPrefs}>
                  {savingPrefs ? (
                    <Loader2 className="size-4 animate-spin" aria-hidden="true" />
                  ) : (
                    <CheckCircle2 className="size-4" aria-hidden="true" />
                  )}
                  <span>{savingPrefs ? "Saving..." : "Save Settings"}</span>
                </Button>
              </div>
            </form>
          )}
        </GlassCard>
      )}
    </div>
  );
}
