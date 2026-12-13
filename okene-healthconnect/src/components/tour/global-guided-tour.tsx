import { Suspense } from "react";
import { getCurrentAuthenticatedProfile } from "@/lib/auth/server";
import { GuidedTourProvider } from "./guided-tour-provider";

async function AuthenticatedGuidedTour() {
  const profile = await getCurrentAuthenticatedProfile();
  if (!profile) return null;
  return <GuidedTourProvider profile={profile} />;
}

export function GlobalGuidedTour() {
  return (
    <Suspense fallback={null}>
      <AuthenticatedGuidedTour />
    </Suspense>
  );
}
