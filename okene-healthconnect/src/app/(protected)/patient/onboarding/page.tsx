import type { Metadata } from "next";
import { Suspense } from "react";
import { routes } from "@/config/site";
import { requireRole } from "@/lib/auth/server";
import { AuthShell } from "@/components/auth/auth-shell";
import { PatientOnboardingForm } from "@/components/auth/patient-onboarding-form";

export const metadata: Metadata = {
  title: "Complete Your Profile",
  description: "Finish setting up your Okene HealthConnect patient profile.",
};

async function GuardedOnboardingContent() {
  const profile = await requireRole(["patient"], {
    loginRedirect: routes.login,
    attemptedPath: routes.patientOnboarding,
  });

  return <PatientOnboardingForm firstName={profile.firstName} />;
}

export default function PatientOnboardingPage() {
  return (
    <AuthShell
      badge="Step 2 of 2 · Profile Setup"
      title="Complete your profile"
      description="Add optional care preferences so Okene HealthConnect works smoothly for you and your family."
    >
      <Suspense fallback={<div className="h-72 animate-pulse rounded-2xl bg-white/70" />}>
        <GuardedOnboardingContent />
      </Suspense>
    </AuthShell>
  );
}
