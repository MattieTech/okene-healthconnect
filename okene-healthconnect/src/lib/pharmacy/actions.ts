"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { ACCESS_TOKEN_COOKIE, getBackendApiBaseUrl } from "@/lib/api/config";

export type PharmacyActionState = {
  status: "idle" | "success" | "error";
  message?: string;
};

export const INITIAL_PHARMACY_STATE: PharmacyActionState = { status: "idle" };

function getStr(formData: FormData, key: string): string {
  const v = formData.get(key);
  return typeof v === "string" ? v.trim() : "";
}

function getOptInt(formData: FormData, key: string): number | null {
  const s = getStr(formData, key);
  if (!s) return null;
  const n = Number.parseInt(s, 10);
  return Number.isFinite(n) ? n : null;
}

function firstApiError(payload: Record<string, unknown> | null, fallback: string): string {
  if (!payload) return fallback;
  if (typeof payload.detail === "string" && payload.detail) return payload.detail;
  for (const val of Object.values(payload)) {
    if (Array.isArray(val) && typeof val[0] === "string") return val[0];
    if (typeof val === "string" && val.trim()) return val;
  }
  return fallback;
}

async function postPharmacy(path: string, body: Record<string, unknown>) {
  const store = await cookies();
  const token = store.get(ACCESS_TOKEN_COOKIE)?.value ?? "";
  if (!token) return { ok: false, payload: { detail: "Session expired." }, offline: false };

  try {
    const res = await fetch(`${getBackendApiBaseUrl()}${path}`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${token}`,
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      cache: "no-store",
    });
    const payload = (await res.json().catch(() => null)) as Record<string, unknown> | null;
    return { ok: res.ok, payload, offline: false };
  } catch {
    return { ok: false, payload: null, offline: true };
  }
}

function revalidatePharmacy() {
  revalidatePath("/pharmacy");
  revalidatePath("/pharmacist/dashboard");
  revalidatePath("/admin/dashboard");
}

export async function dispenseItemAction(
  _prev: PharmacyActionState,
  formData: FormData,
): Promise<PharmacyActionState> {
  void _prev;
  const itemId = getStr(formData, "prescription_item_id");
  const qty = getOptInt(formData, "quantity");
  if (!itemId || !qty || qty <= 0) {
    return { status: "error", message: "Valid prescription item and dispense quantity are required." };
  }

  const { ok, payload, offline } = await postPharmacy("/pharmacy/prescriptions/dispense/", {
    prescription_item_id: itemId,
    quantity: qty,
    counselling_notes: getStr(formData, "counselling_notes"),
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not dispense prescription.") };

  revalidatePharmacy();
  return { status: "success", message: "Medication dispensed using FEFO batch order and inventory updated." };
}

export async function receiveStockAction(
  _prev: PharmacyActionState,
  formData: FormData,
): Promise<PharmacyActionState> {
  void _prev;
  const drugId = getStr(formData, "drug_id");
  const batchNumber = getStr(formData, "batch_number");
  const qty = getOptInt(formData, "quantity_received");
  const expiry = getStr(formData, "expiry_date");
  if (!drugId || !batchNumber || !qty || !expiry) {
    return { status: "error", message: "Drug, batch number, quantity, and expiry date are required." };
  }

  const { ok, payload, offline } = await postPharmacy("/pharmacy/inventory/", {
    drug_id: drugId,
    supplier_id: getStr(formData, "supplier_id") || null,
    batch_number: batchNumber,
    quantity_received: qty,
    reorder_threshold: getOptInt(formData, "reorder_threshold") ?? 50,
    expiry_date: expiry,
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Could not record stock receipt.") };

  revalidatePharmacy();
  return { status: "success", message: `Batch ${batchNumber} received into facility inventory.` };
}

export async function adjustStockAction(
  _prev: PharmacyActionState,
  formData: FormData,
): Promise<PharmacyActionState> {
  void _prev;
  const batchId = getStr(formData, "batch_id");
  const txType = getStr(formData, "transaction_type") || "adjustment";
  const delta = getOptInt(formData, "quantity_delta");
  const reason = getStr(formData, "reason");
  if (!batchId || delta === null || reason.length < 5) {
    return { status: "error", message: "Batch, quantity delta, and justification reason are required." };
  }

  const { ok, payload, offline } = await postPharmacy(`/pharmacy/inventory/${encodeURIComponent(batchId)}/adjust/`, {
    transaction_type: txType,
    quantity_delta: delta,
    reason,
  });

  if (offline) return { status: "error", message: "Backend API server is unreachable." };
  if (!ok) return { status: "error", message: firstApiError(payload, "Stock adjustment denied or invalid.") };

  revalidatePharmacy();
  return { status: "success", message: "Authorised stock adjustment recorded in audit ledger." };
}
