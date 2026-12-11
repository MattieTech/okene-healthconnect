export const ACCESS_TOKEN_COOKIE = "ohc_access_token";
export const REFRESH_TOKEN_COOKIE = "ohc_refresh_token";

export function getBackendApiBaseUrl(): string {
  const raw = process.env.BACKEND_INTERNAL_API_URL?.trim() || process.env.NEXT_PUBLIC_API_BASE_URL?.trim();
  if (raw && (raw.startsWith("http://") || raw.startsWith("https://"))) {
    return raw.replace(/\/+$/, "");
  }
  return "http://127.0.0.1:8000/api/v1";
}
