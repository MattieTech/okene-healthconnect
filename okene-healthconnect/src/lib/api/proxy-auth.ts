import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl, REFRESH_TOKEN_COOKIE } from "@/lib/api/config";

export async function refreshAccessToken(refreshToken: string): Promise<string | null> {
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

export async function forwardAuthJson(
  upstreamPath: string,
  init: { method: string; body?: unknown },
): Promise<NextResponse> {
  const store = await cookies();
  let token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  const refresh = store.get(REFRESH_TOKEN_COOKIE)?.value ?? "";
  let refreshed: string | null = null;

  if (!token && refresh) {
    refreshed = await refreshAccessToken(refresh);
    token = refreshed ?? "";
  }
  if (!token) {
    return NextResponse.json({ detail: "Session expired. Please sign in again." }, { status: 401 });
  }

  const send = async (bearer: string) =>
    fetch(`${getBackendApiBaseUrl()}${upstreamPath}`, {
      method: init.method,
      headers: {
        Authorization: `Bearer ${bearer}`,
        ...(init.body !== undefined ? { "Content-Type": "application/json" } : {}),
        Accept: "application/json",
      },
      body: init.body !== undefined ? JSON.stringify(init.body) : undefined,
      cache: "no-store",
    });

  try {
    let upstream = await send(token);
    if (upstream.status === 401 && refresh) {
      const nextToken = await refreshAccessToken(refresh);
      if (nextToken) {
        refreshed = nextToken;
        upstream = await send(nextToken);
      }
    }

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
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Upstream unreachable";
    return NextResponse.json({ detail: `Backend API unreachable: ${msg}` }, { status: 502 });
  }
}
