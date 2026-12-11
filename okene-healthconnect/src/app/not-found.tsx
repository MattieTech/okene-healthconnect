import Link from "next/link";
import { ArrowLeft, SearchX } from "lucide-react";

export default function NotFoundPage() {
  return (
    <main id="main" className="flex min-h-dvh flex-col items-center justify-center bg-warm px-6 text-center">
      <div className="max-w-md rounded-3xl border border-line bg-white p-8 shadow-soft">
        <span className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-blush text-berry">
          <SearchX className="size-6" aria-hidden="true" />
        </span>
        <h1 className="mt-4 text-xl font-extrabold text-ink">Page Not Found</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          The healthcare page you requested could not be found or has moved.
        </p>
        <div className="mt-6 flex justify-center">
          <Link
            href="/"
            className="inline-flex h-10 items-center gap-2 rounded-full bg-berry px-5 text-xs font-bold text-white"
          >
            <ArrowLeft className="size-3.5" aria-hidden="true" />
            <span>Back to Okene HealthConnect</span>
          </Link>
        </div>
      </div>
    </main>
  );
}
