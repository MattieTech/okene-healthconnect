import { NextResponse, type NextRequest } from "next/server";
import { routes } from "@/config/site";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl, REFRESH_TOKEN_COOKIE } from "@/lib/api/config";
import { findProtectedRouteRule, getDashboardForRole } from "@/lib/auth/roles";
import { fetchVerifiedProfileByToken } from "@/lib/auth/server";

const AUTH_ENTRY_PATHS = new Set<string>([
  routes.login,
  routes.patientRegister,
  routes.staffLogin,
]);

async function tryRefreshAccessToken(refreshToken: string): Promise<string | null> {
  if (!refreshToken) return null;
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ refresh: refreshToken }),
      cache: "no-store",
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { access?: string };
    return data.access ?? null;
  } catch {
    return null;
  }
}

/**
 * Next.js 16 Proxy:
 * - Verifies session JWT against Django REST API (`/api/v1/auth/me/`) and transparently refreshes expired access tokens.
 * - Strictly enforces server-side RBAC across all 10 official HOD role workspaces.
 * - Redirects already-authenticated users away from `/login`, `/register/patient`, and `/staff/login`.
 */
export async function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const protectedRule = findProtectedRouteRule(pathname);

  let accessToken = request.cookies.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  const refreshToken = request.cookies.get(REFRESH_TOKEN_COOKIE)?.value ?? "";
  let refreshedAccessToken: string | null = null;

  let profile = accessToken ? await fetchVerifiedProfileByToken(accessToken) : null;

  if (!profile && refreshToken) {
    refreshedAccessToken = await tryRefreshAccessToken(refreshToken);
    if (refreshedAccessToken) {
      accessToken = refreshedAccessToken;
      profile = await fetchVerifiedProfileByToken(refreshedAccessToken);
    }
  }

  const attachRefreshedCookie = (res: NextResponse): NextResponse => {
    if (refreshedAccessToken) {
      res.cookies.set(ACCESS_TOKEN_COOKIE, refreshedAccessToken, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 2,
      });
    }
    return res;
  };

  if (protectedRule) {
    if (!profile || !profile.isActive) {
      const loginUrl = new URL(protectedRule.loginPath, request.url);
      loginUrl.searchParams.set("next", `${pathname}${search}`);
      const redirectRes = NextResponse.redirect(loginUrl);
      redirectRes.cookies.delete(ACCESS_TOKEN_COOKIE);
      return redirectRes;
    }

    if (!protectedRule.allowedRoles.includes(profile.role)) {
      return attachRefreshedCookie(
        NextResponse.redirect(new URL(getDashboardForRole(profile.role), request.url)),
      );
    }

    if (refreshedAccessToken) {
      request.cookies.set(ACCESS_TOKEN_COOKIE, refreshedAccessToken);
      return attachRefreshedCookie(NextResponse.next({ request }));
    }

    return NextResponse.next();
  }

  if (profile && profile.isActive && AUTH_ENTRY_PATHS.has(pathname)) {
    return attachRefreshedCookie(
      NextResponse.redirect(new URL(getDashboardForRole(profile.role), request.url)),
    );
  }

  return attachRefreshedCookie(NextResponse.next());
}

export const config = {
  matcher: [
    "/patients/:path*",
    "/patients",
    "/appointments/:path*",
    "/appointments",
    "/consultations/:path*",
    "/consultations",
    "/maternal/:path*",
    "/maternal",
    "/child-health/:path*",
    "/child-health",
    "/pharmacy/:path*",
    "/pharmacy",
    "/laboratory/:path*",
    "/laboratory",
    "/referrals/:path*",
    "/referrals",
    "/community/:path*",
    "/community",
    "/education/:path*",
    "/education",
    "/offline-sync/:path*",
    "/offline-sync",
    "/analytics/:path*",
    "/analytics",
    "/telehealth/:path*",
    "/telehealth",
    "/staff-accounts/:path*",
    "/staff-accounts",
    "/audit-logs/:path*",
    "/audit-logs",
    "/settings/:path*",
    "/settings",
    "/disease-management/:path*",
    "/disease-management",
    "/patient/:path*",
    "/doctor/:path*",
    "/nurse/:path*",
    "/chw/:path*",
    "/pharmacist/:path*",
    "/lab/:path*",
    "/records/:path*",
    "/admin/:path*",
    "/supervisor/:path*",
    "/super-admin/:path*",
    "/staff/:path*",
    "/login",
    "/register/:path*",
    "/forgot-password",
    "/reset-password",
  ],
};
