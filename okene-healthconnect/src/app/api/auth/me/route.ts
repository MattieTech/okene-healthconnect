import type { NextRequest } from "next/server";
import { forwardAuthJson } from "@/lib/api/proxy-auth";

export async function GET() {
  return forwardAuthJson("/auth/me/", { method: "GET" });
}

export async function PATCH(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  return forwardAuthJson("/auth/me/", { method: "PATCH", body });
}
