import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";
import type { ChildrenRegistryResponse, DefaultersResponse } from "@/lib/immunisation/types";

async function fetchAuthJson<T>(path: string): Promise<T | null> {
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return null;
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}${path}`, {
      headers: { Authorization: `Bearer ${token}`, Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  }
}

export async function fetchChildrenRegistry(): Promise<ChildrenRegistryResponse | null> {
  return fetchAuthJson<ChildrenRegistryResponse>("/immunisation/children/");
}

export async function fetchImmunisationDefaulters(): Promise<DefaultersResponse | null> {
  return fetchAuthJson<DefaultersResponse>("/immunisation/defaulters/");
}
