import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl, REFRESH_TOKEN_COOKIE } from "@/lib/api/config";

async function refreshAccessToken(refreshToken: string): Promise<string | null> {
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

function buildUpstreamUrl(pathSegments: string[], search: string): string {
  const clean = pathSegments.map((s) => encodeURIComponent(s)).join("/");
  const trailing = clean.endsWith("/") ? "" : "/";
  return `${getBackendApiBaseUrl()}/notifications/${clean ? `${clean}${trailing}` : ""}${search}`;
}

async function handleProxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const { path } = await context.params;
  if ((path ?? []).some((seg) => seg === "." || seg === ".." || seg.includes("/") || seg.includes("\\"))) {
    return NextResponse.json({ detail: "Invalid notification path." }, { status: 400 });
  }
  const store = await cookies();
  let token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  const refresh = store.get(REFRESH_TOKEN_COOKIE)?.value ?? "";
  let refreshed: string | null = null;

  if (!token && refresh) {
    refreshed = await refreshAccessToken(refresh);
    token = refreshed ?? "";
  }
  if (!token) {
    return NextResponse.json({ detail: "Session expired." }, { status: 401 });
  }

  const upstreamUrl = buildUpstreamUrl(path ?? [], request.nextUrl.search);
  const rawBody =
    request.method !== "GET" && request.method !== "HEAD" ? await request.text() : undefined;

  const sendUpstream = async (bearer: string) =>
    fetch(upstreamUrl, {
      method: request.method,
      headers: {
        Authorization: `Bearer ${bearer}`,
        ...(rawBody ? { "Content-Type": "application/json" } : {}),
        Accept: "application/json",
      },
      body: rawBody || undefined,
      cache: "no-store",
    });

  let upstreamRes = await sendUpstream(token);
  if (upstreamRes.status === 401 && refresh) {
    const nextToken = await refreshAccessToken(refresh);
    if (nextToken) {
      refreshed = nextToken;
      upstreamRes = await sendUpstream(nextToken);
    }
  }

  const body = await upstreamRes.text();
  const response = new NextResponse(body, {
    status: upstreamRes.status,
    headers: { "Content-Type": upstreamRes.headers.get("content-type") || "application/json" },
  });

  if (refreshed) {
    response.cookies.set(ACCESS_TOKEN_COOKIE, refreshed, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 2,
    });
  }
  return response;
}

export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return handleProxy(request, context);
}

export async function POST(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return handleProxy(request, context);
}

export async function PATCH(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return handleProxy(request, context);
}
