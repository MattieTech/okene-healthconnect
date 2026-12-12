import { cookies } from "next/headers";
import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl, REFRESH_TOKEN_COOKIE } from "@/lib/api/config";

async function getAccessToken(): Promise<{ token: string; refreshed: string | null }> {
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

function buildUpstreamUrl(pathSegments: string[], search: string): string {
  const clean = pathSegments.map((s) => encodeURIComponent(s)).join("/");
  const trailing = clean.endsWith("/") ? "" : "/";
  return `${getBackendApiBaseUrl()}/consultations/telehealth/${clean ? `${clean}${trailing}` : ""}${search}`;
}

async function handleProxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  const { path } = await context.params;
  const { token, refreshed } = await getAccessToken();
  if (!token) {
    return NextResponse.json({ detail: "Session expired. Please sign in again." }, { status: 401 });
  }

  const upstreamUrl = buildUpstreamUrl(path ?? [], request.nextUrl.search);
  const headers = new Headers();
  headers.set("Authorization", `Bearer ${token}`);

  const contentType = request.headers.get("content-type");
  let body: BodyInit | undefined;
  if (request.method !== "GET" && request.method !== "HEAD") {
    if (contentType && contentType.includes("multipart/form-data")) {
      headers.set("Content-Type", contentType);
      body = await request.arrayBuffer();
    } else {
      headers.set("Content-Type", contentType || "application/json");
      body = await request.text();
    }
  }

  let upstreamRes: Response;
  try {
    upstreamRes = await fetch(upstreamUrl, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
    });
  } catch {
    return NextResponse.json({ detail: "Unable to reach healthcare messaging server." }, { status: 502 });
  }

  const resHeaders = new Headers();
  const upstreamType = upstreamRes.headers.get("content-type") || "application/json";
  resHeaders.set("Content-Type", upstreamType);
  const disposition = upstreamRes.headers.get("content-disposition");
  if (disposition) resHeaders.set("Content-Disposition", disposition);
  const cacheControl = upstreamRes.headers.get("cache-control");
  if (cacheControl) resHeaders.set("Cache-Control", cacheControl);
  resHeaders.set("X-Content-Type-Options", "nosniff");

  const buf = await upstreamRes.arrayBuffer();
  const response = new NextResponse(buf, {
    status: upstreamRes.status,
    headers: resHeaders,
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
