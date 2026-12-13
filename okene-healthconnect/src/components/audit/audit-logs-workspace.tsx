"use client";

import { useState } from "react";
import { CheckCircle2, Search, ShieldAlert, ShieldCheck } from "lucide-react";
import type { AuditChainVerifyResult, AuditLogItem } from "@/lib/audit/api";

export function AuditLogsWorkspace({
  logs,
  chain,
}: {
  logs: AuditLogItem[];
  chain: AuditChainVerifyResult | null;
}) {
  const [searchQuery, setSearchQuery] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [roleFilter, setRoleFilter] = useState("");

  const uniqueActions = Array.from(new Set(logs.map((l) => l.action))).sort();
  const uniqueRoles = Array.from(new Set(logs.map((l) => l.actor_role).filter(Boolean))).sort();

  const filtered = logs.filter((l) => {
    if (actionFilter && l.action !== actionFilter) return false;
    if (roleFilter && l.actor_role !== roleFilter) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.trim().toLowerCase();
      const hay = `${l.sequence_no} ${l.actor_name} ${l.actor_role} ${l.action} ${l.entity_type} ${l.entity_id} ${l.facility_name} ${JSON.stringify(l.details ?? {})}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  return (
    <div className="space-y-6">
      {chain && (
        <section className="rounded-3xl border border-line bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <span
                className={`inline-flex size-11 shrink-0 items-center justify-center rounded-2xl ${
                  chain.valid ? "bg-emerald-50 text-emerald-700" : "bg-rose-50 text-rose-700"
                }`}
              >
                {chain.valid ? <CheckCircle2 className="size-5" /> : <ShieldAlert className="size-5" />}
              </span>
              <div>
                <h2 className="text-base font-bold text-ink">
                  Cryptographic Chain Status:{" "}
                  <span className={chain.valid ? "text-emerald-700" : "text-rose-700"}>
                    {chain.valid ? "Verified & Intact" : `Broken at Sequence #${chain.broken_at_sequence ?? "?"}`}
                  </span>
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  {chain.checked_records} tamper-evident SHA-256 hash-chained events verified.
                </p>
              </div>
            </div>
            {chain.head_hash && (
              <div className="rounded-2xl border border-line bg-warm px-3 py-2 text-[11px]">
                <span className="font-semibold text-muted">Head Hash: </span>
                <span className="font-mono font-bold text-ink">{chain.head_hash.slice(0, 20)}…</span>
              </div>
            )}
          </div>
        </section>
      )}

      <section className="rounded-3xl border border-line bg-white p-6 shadow-xs">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="size-5 text-berry" aria-hidden="true" />
            <h2 className="text-base font-bold text-ink">
              Activity &amp; Security Audit Trail ({filtered.length} of {logs.length} events)
            </h2>
          </div>
        </div>

        <div className="mt-4 grid gap-3 sm:grid-cols-3">
          <div className="relative">
            <Search className="pointer-events-none absolute top-3 left-3 size-4 text-muted" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search actor, action, entity, or details..."
              className="h-10 w-full rounded-2xl border border-line bg-warm pl-9 pr-3 text-xs text-ink outline-none focus:border-berry"
            />
          </div>
          <select
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            className="h-10 rounded-2xl border border-line bg-warm px-3 text-xs text-ink outline-none focus:border-berry"
          >
            <option value="">All Actions</option>
            {uniqueActions.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          <select
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value)}
            className="h-10 rounded-2xl border border-line bg-warm px-3 text-xs text-ink outline-none focus:border-berry"
          >
            <option value="">All Actor Roles</option>
            {uniqueRoles.map((r) => (
              <option key={r} value={r}>
                {r.replace(/_/g, " ")}
              </option>
            ))}
          </select>
        </div>

        {filtered.length === 0 ? (
          <p className="mt-6 rounded-2xl bg-warm p-6 text-center text-sm text-muted">
            No audit log records match the selected filters.
          </p>
        ) : (
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-line text-muted">
                  <th className="py-2.5 pr-3 font-semibold">#</th>
                  <th className="py-2.5 pr-3 font-semibold">Timestamp</th>
                  <th className="py-2.5 pr-3 font-semibold">Actor</th>
                  <th className="py-2.5 pr-3 font-semibold">Action</th>
                  <th className="py-2.5 pr-3 font-semibold">Target Entity</th>
                  <th className="py-2.5 pr-3 font-semibold">Facility</th>
                  <th className="py-2.5 pr-3 font-semibold">Details</th>
                  <th className="py-2.5 font-semibold">Hash</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((log) => (
                  <tr key={log.id} className="border-b border-line/60 align-top last:border-0">
                    <td className="py-3 pr-3 font-mono font-bold text-muted">{log.sequence_no}</td>
                    <td className="py-3 pr-3 whitespace-nowrap text-muted">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-bold text-ink">{log.actor_name}</p>
                      <p className="text-[11px] text-muted capitalize">
                        {log.actor_role ? log.actor_role.replace(/_/g, " ") : "system"}
                        {log.ip_address ? ` · ${log.ip_address}` : ""}
                      </p>
                    </td>
                    <td className="py-3 pr-3">
                      <span className="inline-block rounded-full bg-blush px-2.5 py-0.5 font-mono text-[11px] font-bold text-berry">
                        {log.action}
                      </span>
                    </td>
                    <td className="py-3 pr-3">
                      <p className="font-semibold text-ink">{log.entity_type || "—"}</p>
                      {log.entity_id && (
                        <p className="max-w-36 truncate font-mono text-[10px] text-muted">{log.entity_id}</p>
                      )}
                    </td>
                    <td className="py-3 pr-3 text-muted">{log.facility_name || "LGA / Global"}</td>
                    <td className="py-3 pr-3">
                      {log.details && Object.keys(log.details).length > 0 ? (
                        <pre className="max-w-64 overflow-x-auto rounded-xl bg-warm p-2 font-mono text-[10px] text-ink">
                          {JSON.stringify(log.details, null, 2)}
                        </pre>
                      ) : (
                        <span className="text-muted">—</span>
                      )}
                    </td>
                    <td className="py-3 font-mono text-[10px] text-muted" title={log.record_hash}>
                      {log.record_hash.slice(0, 12)}…
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
