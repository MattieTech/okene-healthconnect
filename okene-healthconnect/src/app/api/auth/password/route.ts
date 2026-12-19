import type { NextRequest } from "next/server";
import { forwardAuthJson } from "@/lib/api/proxy-auth";

export async function POST(request: NextRequest) {
  const body = await request.json().catch(() => ({}));
  return forwardAuthJson("/auth/password-update/", { method: "POST", body });
}
