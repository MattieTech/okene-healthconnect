import { getBackendApiBaseUrl } from "@/lib/api/config";

export type SupabasePublicEnv = {
  url: string;
  anonKey: string;
};

function isValidHttpUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function getSupabasePublicEnv(): SupabasePublicEnv | null {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const anonKey =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    "";

  if (!url || !anonKey || !isValidHttpUrl(url)) {
    return null;
  }

  return { url, anonKey };
}

/**
 * Returns true when the Django REST API backend URL (or optional Supabase env) is configured.
 * Because `getBackendApiBaseUrl()` provides a valid local default (`http://127.0.0.1:8000/api/v1`),
 * authentication forms render ready for sign-in without false "unconfigured" banners.
 */
export function isSupabaseConfigured(): boolean {
  return Boolean(getBackendApiBaseUrl());
}

export function getSiteUrl(fallbackOrigin?: string): string {
  const configured = process.env.NEXT_PUBLIC_SITE_URL?.trim();
  if (configured && isValidHttpUrl(configured)) {
    return configured.replace(/\/+$/, "");
  }
  if (fallbackOrigin && isValidHttpUrl(fallbackOrigin)) {
    return fallbackOrigin.replace(/\/+$/, "");
  }
  return "http://localhost:3000";
}
