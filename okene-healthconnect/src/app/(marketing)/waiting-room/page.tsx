import type { Metadata } from "next";
import { Suspense } from "react";
import { Clock, ShieldCheck, Stethoscope, Tv } from "lucide-react";
import { Eyebrow } from "@/components/shared/section-heading";
import { fetchFacilitiesAndServices, fetchPublicQueueBoard } from "@/lib/appointments/api";

export const metadata: Metadata = {
  title: "PHC Waiting Room Display Board",
  description:
    "Live privacy-preserving queue display showing active consultation tokens and waiting positions at participating Okene Primary Healthcare Centres.",
};

type SearchParamsPromise = Promise<{ facility?: string }>;

async function WaitingRoomBoardContent({ searchParams }: { searchParams: SearchParamsPromise }) {
  const params = await searchParams;
  const facId = typeof params.facility === "string" ? params.facility : "";

  const [board, catalog] = await Promise.all([
    fetchPublicQueueBoard(facId),
    fetchFacilitiesAndServices(),
  ]);

  if (!board || !board.facility) {
    return (
      <div className="rounded-3xl border border-line bg-white p-8 text-center shadow-soft">
        <p className="text-base font-bold text-ink">Waiting-Room Display Unavailable</p>
        <p className="mt-2 text-sm text-muted">
          Start the Okene HealthConnect Django backend API server to stream live waiting queue tokens.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Facility Selector */}
      <form method="GET" action="/waiting-room" className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-white p-4 shadow-soft">
        <div className="flex items-center gap-2 text-xs text-muted">
          <ShieldCheck className="size-4 text-berry" aria-hidden="true" />
          <span>Privacy-safe display: shows queue tokens only (zero patient names or medical details).</span>
        </div>

        <div className="flex items-center gap-2">
          <select
            name="facility"
            defaultValue={board.facility.id}
            className="h-10 rounded-xl border border-line bg-warm px-3 text-xs font-semibold text-ink"
          >
            {catalog.facilities.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name} ({f.ward})
              </option>
            ))}
          </select>
          <button
            type="submit"
            className="inline-flex h-10 cursor-pointer items-center rounded-xl bg-berry px-4 text-xs font-semibold text-white hover:bg-berry-dark"
          >
            Switch PHC
          </button>
        </div>
      </form>

      {/* Live Metrics Banner */}
      {board.stats && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="rounded-2xl border border-line bg-white p-5 shadow-soft">
            <p className="text-xs font-bold text-muted uppercase">Currently In Consultation</p>
            <p className="mt-2 text-3xl font-extrabold text-berry">{board.stats.in_consultation}</p>
          </div>
          <div className="rounded-2xl border border-line bg-white p-5 shadow-soft">
            <p className="text-xs font-bold text-muted uppercase">Patients Waiting</p>
            <p className="mt-2 text-3xl font-extrabold text-ink">{board.stats.waiting}</p>
          </div>
          <div className="rounded-2xl border border-line bg-white p-5 shadow-soft">
            <p className="text-xs font-bold text-muted uppercase">Average Wait Today</p>
            <p className="mt-2 text-3xl font-extrabold text-ink">
              {board.stats.average_wait_minutes !== null ? `${board.stats.average_wait_minutes} mins` : "Updating"}
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Now Serving */}
        <section className="rounded-3xl border border-berry/30 bg-soft p-6 shadow-soft lg:col-span-5">
          <div className="flex items-center gap-2 text-lg font-extrabold text-berry">
            <Stethoscope className="size-5" aria-hidden="true" />
            <h2>Now Serving</h2>
          </div>
          {board.now_serving.length === 0 ? (
            <p className="mt-4 rounded-2xl bg-white p-5 text-sm text-muted">Awaiting next patient call.</p>
          ) : (
            <div className="mt-4 space-y-3">
              {board.now_serving.map((item, idx) => (
                <div key={idx} className="flex items-center justify-between rounded-2xl border border-berry/20 bg-white p-5">
                  <div>
                    <p className="font-mono text-2xl font-extrabold text-berry">{item.queue_token}</p>
                    <p className="mt-0.5 text-xs font-medium text-muted">{item.service_name}</p>
                  </div>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700 uppercase">
                    In Room
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Next in Queue */}
        <section className="rounded-3xl border border-line bg-white p-6 shadow-soft lg:col-span-7">
          <div className="flex items-center gap-2 text-lg font-extrabold text-ink">
            <Clock className="size-5 text-accent" aria-hidden="true" />
            <h2>Waiting Queue Order</h2>
          </div>
          {board.waiting_queue.length === 0 ? (
            <p className="mt-4 rounded-2xl bg-warm p-5 text-sm text-muted">No tokens currently waiting.</p>
          ) : (
            <ol className="mt-4 space-y-2.5">
              {board.waiting_queue.map((item) => (
                <li
                  key={`${item.position}-${item.queue_token}`}
                  className="flex items-center justify-between rounded-2xl border border-line bg-warm px-4 py-3.5"
                >
                  <div className="flex items-center gap-3.5">
                    <span className="inline-flex size-8 items-center justify-center rounded-full bg-white font-mono text-xs font-extrabold text-berry shadow-soft">
                      #{item.position}
                    </span>
                    <div>
                      <p className="font-mono text-base font-extrabold text-ink">{item.queue_token}</p>
                      <p className="text-xs text-muted">{item.service_name}</p>
                    </div>
                  </div>
                  <span className="rounded-full bg-white px-3 py-1 text-[0.7rem] font-bold text-berry uppercase">
                    {item.priority_tier}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </div>
  );
}

export default function WaitingRoomPage({ searchParams }: { searchParams: SearchParamsPromise }) {
  return (
    <section className="bg-warm py-12 sm:py-16">
      <div className="mx-auto max-w-6xl px-5 sm:px-8">
        <div className="flex items-center gap-2">
          <Tv className="size-5 text-berry" aria-hidden="true" />
          <Eyebrow>Live PHC Queue Board</Eyebrow>
        </div>
        <h1 className="mt-3 text-3xl font-extrabold tracking-tight text-ink sm:text-4xl">
          Primary Healthcare Waiting Room Display
        </h1>

        <div className="mt-8">
          <Suspense
            fallback={
              <div className="h-72 animate-pulse rounded-3xl border border-line bg-white" />
            }
          >
            <WaitingRoomBoardContent searchParams={searchParams} />
          </Suspense>
        </div>
      </div>
    </section>
  );
}
