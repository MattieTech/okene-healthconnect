import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";
import type {
  DrugItem,
  InventoryBatchItem,
  PredictiveStockReport,
  PrescriptionQueueItem,
  SupplierItem,
} from "@/lib/pharmacy/types";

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

export async function fetchPharmacyWorkspaceData() {
  const [drugs, suppliers, inventory, prescriptions, report] = await Promise.all([
    fetchAuthJson<DrugItem[]>("/pharmacy/drugs/"),
    fetchAuthJson<SupplierItem[]>("/pharmacy/suppliers/"),
    fetchAuthJson<{ results: InventoryBatchItem[] }>("/pharmacy/inventory/"),
    fetchAuthJson<{ results: PrescriptionQueueItem[] }>("/pharmacy/prescriptions/"),
    fetchAuthJson<PredictiveStockReport>("/pharmacy/reports/"),
  ]);

  return {
    drugs: Array.isArray(drugs) ? drugs : [],
    suppliers: Array.isArray(suppliers) ? suppliers : [],
    batches: inventory?.results ?? [],
    prescriptions: prescriptions?.results ?? [],
    report,
  };
}
