import type { NextRequest } from "next/server";
import { forwardAuthJson } from "@/lib/api/proxy-auth";

export async function GET(request: NextRequest) {
  const q = request.nextUrl.searchParams.get("q")?.trim() ?? "";
  const query = q ? `?q=${encodeURIComponent(q)}` : "";
  return forwardAuthJson(`/patients/${query}`, { method: "GET" });
}
