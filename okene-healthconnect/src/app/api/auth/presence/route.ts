import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl, REFRESH_TOKEN_COOKIE } from "@/lib/api/config";

async function resolveAccessToken(): Promise<{ token: string; refreshed: string | null }> {
  const store = await cookies();
  const access = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (access) return { token: access, refreshed: null };

  const refresh = store.get(REFRESH_TOKEN_COOKIE)?.value ?? "";
  if (!refresh) return { token: "", refreshed: null };

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/auth/refresh/`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify({ refresh }),
      cache: "no-store",
    });
    if (!res.ok) return { token: "", refreshed: null };
    const data = (await res.json()) as { access?: string };
    return { token: data.access ?? "", refreshed: data.access ?? null };
  } catch {
    return { token: "", refreshed: null };
  }
}

export async function POST(request: NextRequest) {
  const { token, refreshed } = await resolveAccessToken();
  if (!token) {
    return NextResponse.json({ detail: "Not authenticated." }, { status: 401 });
  }

  let body: unknown = {};
  try {
    body = await request.json();
  } catch {
    body = {};
  }

  try {
    const upstream = await fetch(`${getBackendApiBaseUrl()}/auth/presence/`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });

    const payload = await upstream.json().catch(() => ({}));
    const res = NextResponse.json(payload, { status: upstream.status });
    if (refreshed) {
      res.cookies.set(ACCESS_TOKEN_COOKIE, refreshed, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/",
        maxAge: 60 * 60 * 2,
      });
    }
    return res;
  } catch {
    return NextResponse.json({ detail: "Presence service unavailable." }, { status: 502 });
  }
}
