import { NextResponse, type NextRequest } from "next/server";
import { forwardAuthJson } from "@/lib/api/proxy-auth";

export async function POST(request: NextRequest) {
  const body = (await request.json().catch(() => ({}))) as { current_password?: unknown; password?: unknown };
  if (typeof body.current_password !== "string" || !body.current_password) {
    return NextResponse.json({ detail: "Your current password is required." }, { status: 400 });
  }
  return forwardAuthJson("/auth/password-update/", { method: "POST", body });
}
