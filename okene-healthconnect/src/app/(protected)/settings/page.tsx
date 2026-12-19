import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { Settings } from "lucide-react";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { ProfileSettingsWorkspace } from "@/components/settings/profile-settings-workspace";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { getCurrentAuthenticatedProfile } from "@/lib/auth/server";

export const metadata: Metadata = {
  title: "Profile & Settings",
};

async function SettingsPageContent() {
  const profile = await getCurrentAuthenticatedProfile();
  if (!profile) {
    redirect(`${routes.login}?next=${encodeURIComponent(routes.settings)}`);
  }

  return (
    <div className="flex min-h-dvh flex-col">
      <WorkspaceHeader profile={profile} activeNav="dashboard" />

      <main id="main" className="mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-6 sm:px-8 sm:py-8">
        <div>
          <span className="glass-pill inline-flex items-center gap-1.5 rounded-full px-3.5 py-1 text-xs font-bold text-berry">
            <Settings className="size-3.5" aria-hidden="true" />
            Account &amp; Preferences
          </span>
          <h1 className="mt-2.5 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Profile &amp; Settings
          </h1>
          <p className="mt-1 text-sm text-muted">
            Manage your personal details, password security, and notification preferences.
          </p>
        </div>

        <ProfileSettingsWorkspace profile={profile} />
      </main>
    </div>
  );
}

export default function SettingsPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <SettingsPageContent />
    </Suspense>
  );
}
