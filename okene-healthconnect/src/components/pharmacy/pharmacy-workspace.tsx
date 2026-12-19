"use client";

import { useActionState, useState } from "react";
import { ActionToastFeedback } from "@/components/ui/toast-provider";
import { AlertTriangle, CheckCircle2, PackagePlus, Pill, ShieldAlert, TrendingDown } from "lucide-react";
import {
  adjustStockAction,
  dispenseItemAction,
  receiveStockAction,
  type PharmacyActionState,
} from "@/lib/pharmacy/actions";
import type {
  DrugItem,
  InventoryBatchItem,
  PredictiveStockReport,
  PrescriptionQueueItem,
  SupplierItem,
} from "@/lib/pharmacy/types";

function DispenseLineControl({
  item,
  canDispense,
}: {
  item: PrescriptionQueueItem["items"][number];
  canDispense: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [state, action, pending] = useActionState<PharmacyActionState, FormData>(dispenseItemAction, { status: "idle" });

  return (
    <div className="glass-panel rounded-xl p-3 text-xs">
      <ActionToastFeedback state={state} successTitle="Medication Dispensed" />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="font-bold text-ink">{item.drug_name}</p>
          <p className="text-muted">
            {item.dosage_instruction} · {item.frequency} ({item.duration_days} days) · Dispensed:{" "}
            {item.quantity_dispensed}/{item.quantity_prescribed} {item.drug_unit}
          </p>
        </div>
        {canDispense && item.remaining_quantity > 0 ? (
          <button
            type="button"
            onClick={() => setOpen((v) => !v)}
            className="h-8 cursor-pointer rounded-full bg-berry px-3.5 font-semibold text-white hover:bg-berry-dark"
          >
            {open ? "Close" : `Dispense (${item.remaining_quantity} left)`}
          </button>
        ) : (
          <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 font-bold text-emerald-700">Fulfilled</span>
        )}
      </div>

      {state.message && <p className="mt-2 font-semibold text-berry">{state.message}</p>}

      {open && (
        <form action={action} className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-line pt-2.5">
          <input type="hidden" name="prescription_item_id" value={item.id} />
          <input
            name="quantity"
            type="number"
            min={1}
            max={item.remaining_quantity}
            defaultValue={item.remaining_quantity}
            required
            className="h-8 w-24 rounded-lg border border-line bg-warm px-2.5"
          />
          <input
            name="counselling_notes"
            placeholder="Patient counselling instructions"
            className="h-8 flex-1 rounded-lg border border-line bg-warm px-2.5"
          />
          <button type="submit" disabled={pending} className="h-8 cursor-pointer rounded-full bg-accent px-4 font-semibold text-white">
            {pending ? "Dispensing…" : "Confirm Dispense (Earliest Expiry)"}
          </button>
        </form>
      )}
    </div>
  );
}

export function PharmacyWorkspace({
  drugs,
  suppliers,
  batches,
  prescriptions,
  report,
  canDispense,
  canManageInventory,
  canAuthoriseAdjustment,
}: {
  drugs: DrugItem[];
  suppliers: SupplierItem[];
  batches: InventoryBatchItem[];
  prescriptions: PrescriptionQueueItem[];
  report: PredictiveStockReport | null;
  canDispense: boolean;
  canManageInventory: boolean;
  canAuthoriseAdjustment: boolean;
}) {
  const [rxState, rxAction, rxPending] = useActionState<PharmacyActionState, FormData>(receiveStockAction, { status: "idle" });
  const [adjState, adjAction, adjPending] = useActionState<PharmacyActionState, FormData>(adjustStockAction, { status: "idle" });

  const pendingRx = prescriptions.filter((r) => r.status === "pending" || r.status === "partially_dispensed");

  return (
    <div data-tour="pharmacy-workspace" className="space-y-6">
      <ActionToastFeedback state={rxState} successTitle="Stock Received" />
      <ActionToastFeedback state={adjState} successTitle="Stock Adjusted" />
      {/* KPIs */}
      <section className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <a
          href="#rx-queue"
          className="rounded-2xl border border-line bg-white p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-berry/40"
        >
          <p className="text-xs font-bold text-muted uppercase">Pending Prescriptions</p>
          <p className="mt-1.5 text-3xl font-extrabold text-berry">{pendingRx.length}</p>
          <p className="mt-1 text-[11px] font-semibold text-berry">View queue ↓</p>
        </a>
        <a
          href="#stock-report"
          className="rounded-2xl border border-line bg-white p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-berry/40"
        >
          <p className="text-xs font-bold text-muted uppercase">Low-Stock Medicines</p>
          <p className="mt-1.5 text-3xl font-extrabold text-berry">{report?.low_stock_drugs_count ?? 0}</p>
          <p className="mt-1 text-[11px] font-semibold text-berry">View stock report ↓</p>
        </a>
        <a
          href="#stock-report"
          className="rounded-2xl border border-line bg-white p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-berry/40"
        >
          <p className="text-xs font-bold text-muted uppercase">Stock-Out Alerts (&le;14d)</p>
          <p className="mt-1.5 text-3xl font-extrabold text-ink">{report?.critical_stockout_warnings ?? 0}</p>
          <p className="mt-1 text-[11px] font-semibold text-berry">View forecasts ↓</p>
        </a>
        <a
          href="#stock-report"
          className="rounded-2xl border border-line bg-white p-5 shadow-soft transition-all hover:-translate-y-0.5 hover:border-berry/40"
        >
          <p className="text-xs font-bold text-muted uppercase">Near-Expiry / Expired</p>
          <p className="mt-1.5 text-3xl font-extrabold text-ink">
            {(report?.near_expiry_count ?? 0) + (report?.expired_count ?? 0)}
          </p>
          <p className="mt-1 text-[11px] font-semibold text-berry">View batches ↓</p>
        </a>
      </section>

      {/* Prescription Dispensing Queue */}
      {prescriptions.length > 0 && (
        <section id="rx-queue" className="rounded-3xl border border-line bg-white p-6 shadow-soft">
          <div className="flex items-center gap-2">
            <Pill className="size-5 text-berry" />
            <h2 className="text-lg font-bold text-ink">Electronic Prescriptions &amp; FEFO Dispensing ({prescriptions.length})</h2>
          </div>

          <div className="mt-4 space-y-4">
            {prescriptions.map((rx) => (
              <article key={rx.id} className="rounded-2xl border border-line bg-warm p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-xs font-bold text-berry">{rx.patient_number}</span>
                    <span className="ml-2 text-sm font-bold text-ink">{rx.patient_name}</span>
                    <span className="ml-2 text-xs text-muted">· Prescribed by {rx.prescribed_by_name}</span>
                  </div>
                  <span className="rounded-full bg-white px-3 py-0.5 text-xs font-bold text-berry capitalize">
                    {rx.status.replace(/_/g, " ")}
                  </span>
                </div>
                <div className="mt-3 space-y-2">
                  {rx.items.map((it) => (
                    <DispenseLineControl key={it.id} item={it} canDispense={canDispense} />
                  ))}
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Predictive Drug Stock Management */}
      {report && (
        <section id="stock-report" className="rounded-3xl border border-line bg-white p-6 shadow-soft">
          <div className="flex items-center gap-2">
            <TrendingDown className="size-5 text-berry" />
            <div>
              <h2 className="text-lg font-bold text-ink">Predictive Drug Stock-Out &amp; 30-Day Consumption Report</h2>
              <p className="text-xs text-muted">
                Estimates days remaining until stock-out from rolling 30-day dispensing velocity.
              </p>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-[0.7rem] text-muted uppercase">
                  <th className="py-2.5 pr-4">Essential Medicine</th>
                  <th className="py-2.5 pr-4">Available Stock</th>
                  <th className="py-2.5 pr-4">Reorder Level</th>
                  <th className="py-2.5 pr-4">30d Dispensed</th>
                  <th className="py-2.5 pr-4">Est. Days Left</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {report.predictions.map((p) => (
                  <tr key={p.drug_id}>
                    <td className="py-3 pr-4 font-bold text-ink">{p.drug_name}</td>
                    <td className="py-3 pr-4 font-mono">
                      {p.available_stock} {p.unit}
                    </td>
                    <td className="py-3 pr-4 font-mono text-muted">{p.reorder_level}</td>
                    <td className="py-3 pr-4 font-mono">
                      {p.consumed_last_30_days} ({p.avg_daily_consumption}/day)
                    </td>
                    <td className="py-3 pr-4 font-mono font-bold text-berry">
                      {p.estimated_days_to_stockout !== null ? `${p.estimated_days_to_stockout} days` : "—"}
                    </td>
                    <td className="py-3">
                      <span
                        className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.68rem] font-bold ${
                          p.stock_status === "CRITICAL_REORDER"
                            ? "bg-berry text-white"
                            : p.stock_status === "LOW_STOCK"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-emerald-50 text-emerald-700"
                        }`}
                      >
                        {p.stock_status === "ADEQUATE" ? (
                          <CheckCircle2 className="size-3" />
                        ) : (
                          <AlertTriangle className="size-3" />
                        )}
                        {p.stock_status.replace(/_/g, " ")}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* Receive Stock & Authorised Adjustments */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {canManageInventory && (
          <section className="rounded-3xl border border-line bg-white p-6 shadow-soft">
            <div className="flex items-center gap-2 text-base font-bold text-ink">
              <PackagePlus className="size-5 text-berry" />
              <h2>Receive New Drug Batch</h2>
            </div>
            {rxState.message && <p className="mt-3 rounded-xl bg-soft px-3 py-2 text-xs font-semibold text-berry">{rxState.message}</p>}

            <form action={rxAction} className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <select name="drug_id" required defaultValue="" className="h-10 rounded-xl border border-line bg-warm px-3 sm:col-span-2">
                <option value="" disabled>
                  Select essential drug *
                </option>
                {drugs.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.generic_name} {d.strength} ({d.dosage_form})
                  </option>
                ))}
              </select>
              <select name="supplier_id" defaultValue="" className="h-10 rounded-xl border border-line bg-warm px-3 sm:col-span-2">
                <option value="">Select supplier (Optional)</option>
                {suppliers.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input name="batch_number" required placeholder="Batch # *" className="h-10 rounded-xl border border-line bg-warm px-3" />
              <input name="quantity_received" type="number" min={1} required placeholder="Quantity received *" className="h-10 rounded-xl border border-line bg-warm px-3" />
              <input name="expiry_date" type="date" required title="Expiry date" className="h-10 rounded-xl border border-line bg-warm px-3" />
              <input name="reorder_threshold" type="number" min={0} defaultValue={50} placeholder="Reorder threshold" className="h-10 rounded-xl border border-line bg-warm px-3" />
              <button type="submit" disabled={rxPending} className="h-10 cursor-pointer rounded-full bg-berry px-5 font-semibold text-white sm:col-span-2">
                {rxPending ? "Recording Batch…" : "Record Stock Receipt"}
              </button>
            </form>
          </section>
        )}

        {canAuthoriseAdjustment && batches.length > 0 && (
          <section className="rounded-3xl border border-line bg-white p-6 shadow-soft">
            <div className="flex items-center gap-2 text-base font-bold text-ink">
              <ShieldAlert className="size-5 text-berry" />
              <h2>Authorised Stock Adjustment (PHC Admin)</h2>
            </div>
            {adjState.message && <p className="mt-3 rounded-xl bg-soft px-3 py-2 text-xs font-semibold text-berry">{adjState.message}</p>}

            <form action={adjAction} className="mt-4 grid grid-cols-1 gap-3 text-xs sm:grid-cols-2">
              <select name="batch_id" required defaultValue="" className="h-10 rounded-xl border border-line bg-warm px-3 sm:col-span-2">
                <option value="" disabled>
                  Select inventory batch *
                </option>
                {batches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.drug_name} · {b.batch_number} (On hand: {b.quantity_on_hand})
                  </option>
                ))}
              </select>
              <select name="transaction_type" defaultValue="adjustment" className="h-10 rounded-xl border border-line bg-warm px-3">
                <option value="adjustment">Stock Count Adjustment</option>
                <option value="expired_writeoff">Expired Batch Write-Off</option>
                <option value="transfer">Inter-PHC Transfer</option>
              </select>
              <input name="quantity_delta" type="number" required placeholder="Delta (e.g. -5)" className="h-10 rounded-xl border border-line bg-warm px-3" />
              <input name="reason" required placeholder="Authorisation justification reason *" className="h-10 rounded-xl border border-line bg-warm px-3 sm:col-span-2" />
              <button type="submit" disabled={adjPending} className="h-10 cursor-pointer rounded-full bg-berry px-5 font-semibold text-white sm:col-span-2">
                {adjPending ? "Applying…" : "Authorise Stock Adjustment"}
              </button>
            </form>
          </section>
        )}
      </div>

      {/* Batch Inventory Table */}
      {batches.length > 0 && (
        <section className="rounded-3xl border border-line bg-white p-6 shadow-soft">
          <h2 className="text-lg font-bold text-ink">Batch Inventory (Ordered by Earliest Expiry)</h2>
          <div className="mt-4 divide-y divide-line overflow-hidden rounded-2xl border border-line">
            {batches.map((b) => (
              <div key={b.id} className="flex flex-wrap items-center justify-between gap-2 bg-white p-4 text-xs">
                <div>
                  <p className="font-bold text-ink">
                    {b.drug_name} <span className="font-mono text-berry">({b.batch_number})</span>
                  </p>
                  <p className="text-muted">
                    Expires: {b.expiry_date} · {b.supplier_name || "PHC Store"}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <span className="font-mono font-bold text-ink">
                    {b.quantity_on_hand} {b.drug_unit}
                  </span>
                  {b.is_expired && (
                    <span className="rounded-full bg-berry px-2.5 py-0.5 font-bold text-white">EXPIRED</span>
                  )}
                  {!b.is_expired && b.is_low_stock && (
                    <span className="rounded-full bg-amber-100 px-2.5 py-0.5 font-bold text-amber-900">LOW</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
