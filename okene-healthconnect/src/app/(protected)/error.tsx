"use client";

import Link from "next/link";
import { AlertCircle, LayoutDashboard, RefreshCw } from "lucide-react";

export default function ProtectedError({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center bg-warm px-6 text-center">
      <div className="max-w-md rounded-3xl border border-line bg-white p-8 shadow-soft">
        <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-blush text-berry">
          <AlertCircle className="size-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-xl font-extrabold text-ink">Unable to load this workspace</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          A temporary connection error occurred while loading your care workspace. Please retry or return to your
          dashboard.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <button
            type="button"
            onClick={() => reset()}
            className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-full bg-berry px-5 text-xs font-bold text-white transition-opacity hover:opacity-90"
          >
            <RefreshCw className="size-3.5" aria-hidden="true" />
            <span>Retry Page</span>
          </button>
          <Link
            href="/staff/login"
            className="inline-flex h-10 items-center gap-2 rounded-full border border-line bg-warm px-5 text-xs font-semibold text-ink hover:bg-soft"
          >
            <LayoutDashboard className="size-3.5" aria-hidden="true" />
            <span>Back to Workspace</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
