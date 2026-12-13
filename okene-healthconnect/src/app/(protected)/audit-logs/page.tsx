import type { Metadata } from "next";
import { Suspense } from "react";
import { ShieldCheck } from "lucide-react";
import { AuditLogsWorkspace } from "@/components/audit/audit-logs-workspace";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { WorkspaceHeader } from "@/components/workspace/workspace-header";
import { routes } from "@/config/site";
import { fetchAuditChainVerify, fetchAuditLogs } from "@/lib/audit/api";
import { STAFF_MANAGEMENT_ROLES } from "@/lib/auth/roles";
import { requireRole } from "@/lib/auth/server";

export const metadata: Metadata = {
  title: "Security & Activity Audit Trail",
};

async function AuditLogsContent() {
  const profile = await requireRole(STAFF_MANAGEMENT_ROLES, {
    loginRedirect: routes.staffLogin,
    attemptedPath: routes.auditLogs,
  });

  const [logs, chain] = await Promise.all([fetchAuditLogs(), fetchAuditChainVerify()]);

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <WorkspaceHeader profile={profile} activeNav="audit_logs" />

      <main id="main" className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-5 py-8 sm:px-8 sm:py-10">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
            <ShieldCheck className="size-3.5" aria-hidden="true" />
            Tamper-Evident Audit Ledger
          </span>
          <h1 className="mt-3 text-2xl font-extrabold tracking-tight text-ink sm:text-3xl">
            Security &amp; Activity Audit Trail
          </h1>
          <p className="mt-1 text-sm text-muted">
            Inspect every authentication, staff management, clinical, referral, and administrative action recorded in
            the SHA-256 hash-chained audit ledger.
          </p>
        </div>

        <AuditLogsWorkspace logs={logs} chain={chain} />
      </main>
    </div>
  );
}

export default function AuditLogsPage() {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <AuditLogsContent />
    </Suspense>
  );
}
