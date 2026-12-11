import Link from "next/link";
import { WifiOff } from "lucide-react";

export default function OfflineFallbackPage() {
  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center bg-warm px-6 text-center">
      <div className="max-w-md rounded-3xl border border-line bg-white p-8 shadow-sm">
        <div className="mx-auto flex size-12 items-center justify-center rounded-full bg-blush text-berry">
          <WifiOff className="size-6" aria-hidden="true" />
        </div>
        <h1 className="mt-4 text-xl font-extrabold text-ink">You Are Currently Offline</h1>
        <p className="mt-2 text-sm text-muted">
          Okene HealthConnect supports encrypted offline clinical &amp; CHW field capture in IndexedDB. Reconnect to
          synchronise your queued records with your PHC facility.
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            href="/offline-sync"
            className="inline-flex h-10 items-center rounded-full bg-berry px-5 text-xs font-bold text-white"
          >
            Open Offline Capture Queue
          </Link>
          <Link
            href="/"
            className="inline-flex h-10 items-center rounded-full border border-line bg-soft px-5 text-xs font-semibold text-ink"
          >
            Retry Home
          </Link>
        </div>
      </div>
    </main>
  );
}
