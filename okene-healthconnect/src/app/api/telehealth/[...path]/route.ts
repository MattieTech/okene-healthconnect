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
  return `${getBackendApiBaseUrl()}/consultations/telehealth/${clean ? `${clean}${trailing}` : ""}${search}`;
}

async function handleProxy(
  request: NextRequest,
  context: { params: Promise<{ path: string[] }> },
): Promise<NextResponse> {
  try {
    const { path } = await context.params;
    if ((path ?? []).some((seg) => seg === "." || seg === ".." || seg.includes("/") || seg.includes("\\"))) {
      return NextResponse.json({ detail: "Invalid telehealth path." }, { status: 400 });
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
      return NextResponse.json({ detail: "Session expired. Please sign in again." }, { status: 401 });
    }

    const upstreamUrl = buildUpstreamUrl(path ?? [], request.nextUrl.search);
    const contentType = request.headers.get("content-type") || "";

    let rawBody: Uint8Array | undefined;
    if (request.method !== "GET" && request.method !== "HEAD") {
      rawBody = new Uint8Array(await request.arrayBuffer());
    }

    const sendUpstream = async (bearer: string): Promise<Response> => {
      const headers = new Headers();
      headers.set("Authorization", `Bearer ${bearer}`);
      if (rawBody && rawBody.byteLength > 0) {
        headers.set("Content-Type", contentType || "application/json");
      }
      return fetch(upstreamUrl, {
        method: request.method,
        headers,
        body: rawBody ? (rawBody as unknown as BodyInit) : undefined,
        cache: "no-store",
      });
    };

    let upstreamRes: Response;
    try {
      upstreamRes = await sendUpstream(token);
      if (upstreamRes.status === 401 && refresh) {
        const nextToken = await refreshAccessToken(refresh);
        if (nextToken) {
          refreshed = nextToken;
          upstreamRes = await sendUpstream(nextToken);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Upstream unreachable";
      return NextResponse.json({ detail: `Unable to reach healthcare messaging server: ${msg}` }, { status: 502 });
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
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unexpected proxy error";
    return NextResponse.json({ detail: `Upload proxy error: ${msg}` }, { status: 500 });
  }
}

export async function GET(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return handleProxy(request, context);
}

export async function POST(request: NextRequest, context: { params: Promise<{ path: string[] }> }) {
  return handleProxy(request, context);
}
