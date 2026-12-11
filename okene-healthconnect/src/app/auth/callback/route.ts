import { NextResponse, type NextRequest } from "next/server";
import { routes } from "@/config/site";
import { resolvePostLoginDestination } from "@/lib/auth/roles";
import { getCurrentAuthenticatedProfile } from "@/lib/auth/server";

function isSafeRelativePath(path: string | null): path is string {
  return Boolean(path && path.startsWith("/") && !path.startsWith("//") && !path.startsWith("/\\"));
}

/**
 * Handles post-verification / password-recovery redirects to the user's verified role workspace.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const typeParam = searchParams.get("type");
  const rawNext = searchParams.get("next");

  if (rawNext === routes.resetPassword || typeParam === "recovery") {
    return NextResponse.redirect(new URL(routes.resetPassword, origin));
  }

  const profile = await getCurrentAuthenticatedProfile();
  if (!profile) {
    return NextResponse.redirect(new URL(routes.login, origin));
  }

  if (isSafeRelativePath(rawNext) && rawNext === routes.patientOnboarding && profile.role === "patient") {
    return NextResponse.redirect(new URL(routes.patientOnboarding, origin));
  }

  const destination = resolvePostLoginDestination(profile.role, rawNext, !profile.onboardingCompleted);
  return NextResponse.redirect(new URL(destination, origin));
}
