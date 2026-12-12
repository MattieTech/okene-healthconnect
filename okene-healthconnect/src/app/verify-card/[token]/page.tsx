import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { ArrowRight, Building2, CheckCircle2, ShieldAlert, ShieldCheck, UserCheck } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { WorkspaceLoadingFallback } from "@/components/auth/role-workspace-shell";
import { routes } from "@/config/site";
import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";
import { PATIENT_REGISTRY_ROLES, type UserRole } from "@/lib/auth/roles";
import { getCurrentAuthenticatedProfile } from "@/lib/auth/server";
import type { PatientEhrRecord } from "@/lib/patients/types";

export const metadata: Metadata = {
  title: "Verify Patient QR Card",
};

async function fetchPatientByQrToken(qrToken: string): Promise<PatientEhrRecord | null> {
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return null;
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/patients/by-qr/${encodeURIComponent(qrToken)}/`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as PatientEhrRecord;
  } catch {
    return null;
  }
}

function normalizeUuidToken(raw: string): string {
  const hex = raw.replace(/-/g, "").toLowerCase();
  if (/^[0-9a-f]{32}$/.test(hex)) {
    return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
  }
  return raw;
}

async function VerifyCardContent({ params }: { params: Promise<{ token: string }> }) {
  const { token: rawToken } = await params;
  const token = normalizeUuidToken(rawToken);
  const profile = await getCurrentAuthenticatedProfile();

  if (!profile) {
    redirect(`${routes.staffLogin}?next=${encodeURIComponent(`/verify-card/${token}`)}`);
  }

  const canVerifyAsStaff =
    (PATIENT_REGISTRY_ROLES as readonly UserRole[]).includes(profile.role) ||
    profile.role === "system_admin" ||
    profile.role === "lga_supervisor";

  const record = canVerifyAsStaff ? await fetchPatientByQrToken(token) : null;

  return (
    <div className="flex min-h-dvh flex-col bg-warm">
      <header className="border-b border-line bg-white px-4 py-3.5 sm:px-8">
        <div className="mx-auto flex max-w-3xl items-center justify-between">
          <Logo />
          <span className="inline-flex items-center gap-1.5 rounded-full bg-blush px-3 py-1 text-xs font-bold text-berry">
            <ShieldCheck className="size-3.5" />
            QR Card Verification
          </span>
        </div>
      </header>

      <main id="main" className="mx-auto flex w-full max-w-2xl flex-1 items-center px-4 py-8 sm:px-6">
        {!canVerifyAsStaff ? (
          <div className="w-full rounded-3xl border border-line bg-white p-6 text-center shadow-soft sm:p-8">
            <span className="mx-auto inline-flex size-14 items-center justify-center rounded-2xl bg-blush text-berry">
              <ShieldAlert className="size-7" />
            </span>
            <h1 className="mt-4 text-xl font-extrabold text-ink">Authorised Staff Verification Only</h1>
            <p className="mt-2 text-sm text-muted">
              To protect patient privacy under NDPA 2023, only authorised Okene PHC staff can verify and view patient
              records from a scanned QR card.
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Link
                href={routes.patientDashboard}
                className="inline-flex h-11 items-center rounded-full bg-berry px-6 text-sm font-bold text-white hover:bg-berry-dark"
              >
                Go to My Dashboard
              </Link>
            </div>
          </div>
        ) : !record ? (
          <div className="w-full rounded-3xl border border-rose-200 bg-white p-6 text-center shadow-soft sm:p-8">
            <span className="mx-auto inline-flex size-14 items-center justify-center rounded-2xl bg-rose-50 text-rose-700">
              <ShieldAlert className="size-7" />
            </span>
            <h1 className="mt-4 text-xl font-extrabold text-ink">Card Not Found or Inactive</h1>
            <p className="mt-2 text-sm text-muted">
              No active Okene HealthConnect patient record matched this QR code, or it belongs to a restricted facility.
            </p>
            <div className="mt-6">
              <Link
                href={routes.patients}
                className="inline-flex h-11 items-center rounded-full bg-berry px-6 text-sm font-bold text-white hover:bg-berry-dark"
              >
                Back to Patient Registry
              </Link>
            </div>
          </div>
        ) : (
          <div className="w-full rounded-3xl border border-emerald-200 bg-white p-6 shadow-lift sm:p-8">
            <div className="flex items-center gap-3">
              <span className="inline-flex size-12 shrink-0 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-700">
                <CheckCircle2 className="size-7" />
              </span>
              <div>
                <p className="text-xs font-bold tracking-wider text-emerald-700 uppercase">
                  Verified Okene HealthConnect Card
                </p>
                <h1 className="text-xl font-extrabold text-ink sm:text-2xl">{record.full_name}</h1>
              </div>
            </div>

            <dl className="mt-6 grid grid-cols-2 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-2xl bg-warm p-3">
                <dt className="text-muted">Patient ID</dt>
                <dd className="mt-1 font-mono text-sm font-bold text-berry">{record.patient_number}</dd>
              </div>
              <div className="rounded-2xl bg-warm p-3">
                <dt className="text-muted">Date of Birth / Sex</dt>
                <dd className="mt-1 font-semibold text-ink capitalize">
                  {record.date_of_birth} · {record.sex}
                </dd>
              </div>
              <div className="rounded-2xl bg-warm p-3">
                <dt className="text-muted">Primary PHC</dt>
                <dd className="mt-1 inline-flex items-center gap-1 font-semibold text-ink">
                  <Building2 className="size-3.5 text-berry" />
                  {record.primary_facility.name}
                </dd>
              </div>
              <div className="rounded-2xl bg-warm p-3">
                <dt className="text-muted">Ward</dt>
                <dd className="mt-1 font-semibold text-ink">{record.ward || record.primary_facility.ward}</dd>
              </div>
              <div className="rounded-2xl bg-warm p-3">
                <dt className="text-muted">Blood / Genotype</dt>
                <dd className="mt-1 font-semibold text-ink">
                  {record.blood_group || "—"} / {record.genotype || "—"}
                </dd>
              </div>
              <div className="rounded-2xl bg-warm p-3">
                <dt className="text-muted">Verified By</dt>
                <dd className="mt-1 inline-flex items-center gap-1 font-semibold text-ink">
                  <UserCheck className="size-3.5 text-emerald-600" />
                  {profile.firstName} {profile.lastName}
                </dd>
              </div>
            </dl>

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3 border-t border-line pt-5">
              <Link
                href={routes.patients}
                className="inline-flex h-11 items-center rounded-full border border-line px-5 text-sm font-semibold text-ink hover:bg-soft"
              >
                Patient Directory
              </Link>
              <Link
                href={`/patients/${record.id}`}
                className="inline-flex h-11 items-center gap-2 rounded-full bg-berry px-6 text-sm font-bold text-white hover:bg-berry-dark"
              >
                <span>Open Full Health Record</span>
                <ArrowRight className="size-4" />
              </Link>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

export default function VerifyCardPage(props: { params: Promise<{ token: string }> }) {
  return (
    <Suspense fallback={<WorkspaceLoadingFallback />}>
      <VerifyCardContent {...props} />
    </Suspense>
  );
}
