import type { Metadata } from "next";
import { Suspense } from "react";
import { Wifi } from "lucide-react";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { OfflineSyncWorkspace } from "@/components/offline/offline-sync-workspace";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { STAFF_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";
import { fetchOfflineDevices } from "@/lib/offline/api";

export const metadata: Metadata = {
  title: "Offline-First PWA Capture & Sync Queue",
};

async function OfflineSyncPageContent() {
  const profile = await requireRole(STAFF_ROLES, {
    loginRedirect: routes.staffLogin,
    attemptedPath: routes.offlineSync,
  });

  const devices = await fetchOfflineDevices();

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="offline_sync" />

      <main id="main" className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
            <Wifi className="size-3.5" aria-hidden="true" />
            Slice 10 · Offline-First PWA &amp; Encrypted Sync
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Offline Field Capture, Encrypted Sync &amp; Device Revocation
          </h1>
          <p className="mt-1 text-sm text-muted">
            Capture CHW and clinical observations offline in AES-GCM encrypted IndexedDB, resolve timestamp conflicts
            on reconnection, and remotely revoke lost or stolen field tablets.
          </p>
        </div>

        <OfflineSyncWorkspace userId={profile.id} initialDevices={devices} />
      </main>
    </div>
  );
}

export default function OfflineSyncPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <OfflineSyncPageContent />
    </Suspense>
  );
}
