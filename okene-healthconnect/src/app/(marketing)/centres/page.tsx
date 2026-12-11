import type { Metadata } from "next";
import { Suspense } from "react";
import { ArrowRight, Building2, CheckCircle2, Clock, Hospital, MapPin, Phone } from "lucide-react";
import { Eyebrow } from "@/components/shared/section-heading";
import { ButtonLink } from "@/components/ui/button";
import { routes } from "@/config/site";
import { getBackendApiBaseUrl } from "@/lib/api/config";

export const metadata: Metadata = {
  title: "Participating Primary Healthcare Centres in Okene",
  description:
    "Explore Primary Healthcare Centres and referral facilities across Okene LGA, Kogi State, including service capacities, wards, and operating hours.",
};

type ApiFacility = {
  id: string;
  code: string;
  name: string;
  ward: string;
  lga: string;
  state: string;
  facility_tier: string;
  facility_tier_label: string;
  address: string;
  phone: string;
  operating_hours: string;
  is_referral_destination: boolean;
  capabilities: string[];
};

async function fetchOkeneFacilities(): Promise<{ facilities: ApiFacility[]; liveConnected: boolean }> {
  try {
    const res = await fetch(`${getBackendApiBaseUrl()}/facilities/`, {
      headers: { Accept: "application/json" },
      cache: "no-store",
    });
    if (!res.ok) return { facilities: [], liveConnected: false };
    const data = (await res.json()) as ApiFacility[];
    return { facilities: Array.isArray(data) ? data : [], liveConnected: true };
  } catch {
    return { facilities: [], liveConnected: false };
  }
}

async function CentresDirectoryContent() {
  const { facilities, liveConnected } = await fetchOkeneFacilities();
  const phcs = facilities.filter((f) => !f.is_referral_destination);
  const referralCentres = facilities.filter((f) => f.is_referral_destination);

  if (!liveConnected) {
    return (
      <div className="rounded-3xl border border-line bg-white p-8 text-center shadow-soft">
        <p className="text-base font-bold text-ink">Django API Server Offline</p>
        <p className="mx-auto mt-2 max-w-lg text-sm leading-relaxed text-muted">
          Start the Okene HealthConnect backend server (<code className="font-mono text-berry">uv run python manage.py runserver 8000</code>)
          to view the live Okene LGA Primary Healthcare Centre capability directory.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-12">
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold text-ink sm:text-2xl">
            Primary Healthcare Centres ({phcs.length})
          </h2>
          <span className="rounded-full bg-blush px-3.5 py-1 text-xs font-bold text-berry">
            Okene LGA · Service-Capability Configured
          </span>
        </div>

        <div className="mt-6 grid grid-cols-1 gap-6 md:grid-cols-2">
          {phcs.map((fac) => (
            <article
              key={fac.id}
              className="flex flex-col justify-between rounded-3xl border border-line bg-white p-6 shadow-soft transition-shadow hover:shadow-lift sm:p-7"
            >
              <div>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-soft px-3 py-1 text-xs font-bold text-berry">
                    <Building2 className="size-3.5" aria-hidden="true" />
                    {fac.facility_tier_label}
                  </span>
                  <span className="font-mono text-xs text-muted">{fac.code}</span>
                </div>

                <h3 className="mt-4 text-xl font-bold text-ink">{fac.name}</h3>

                <dl className="mt-3 space-y-2 text-sm text-muted">
                  <div className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                    <div>
                      <dt className="sr-only">Ward and address</dt>
                      <dd>
                        <strong className="font-semibold text-ink">{fac.ward} Ward</strong>
                        {fac.address ? ` — ${fac.address}` : ""}
                      </dd>
                    </div>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Clock className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                    <div>
                      <dt className="sr-only">Operating hours</dt>
                      <dd>{fac.operating_hours}</dd>
                    </div>
                  </div>
                  {fac.phone && (
                    <div className="flex items-start gap-2.5">
                      <Phone className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
                      <div>
                        <dt className="sr-only">Phone</dt>
                        <dd>{fac.phone}</dd>
                      </div>
                    </div>
                  )}
                </dl>

                <div className="mt-5">
                  <p className="text-xs font-bold tracking-wide text-muted uppercase">
                    Configured Clinical Services
                  </p>
                  <ul className="mt-2.5 flex flex-wrap gap-1.5">
                    {fac.capabilities.map((cap) => (
                      <li
                        key={cap}
                        className="inline-flex items-center gap-1 rounded-full border border-line bg-warm px-2.5 py-1 text-xs font-medium text-ink"
                      >
                        <CheckCircle2 className="size-3 text-accent" aria-hidden="true" />
                        {cap}
                      </li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="mt-6 border-t border-line pt-4">
                <ButtonLink href={routes.register} variant="secondary" size="sm">
                  Register / Book at this PHC <ArrowRight />
                </ButtonLink>
              </div>
            </article>
          ))}
        </div>
      </div>

      {referralCentres.length > 0 && (
        <div>
          <h2 className="text-xl font-bold text-ink sm:text-2xl">
            Secondary & Tertiary Electronic Referral Destination
          </h2>
          <p className="mt-1 text-sm text-muted">
            Coordinated electronic referrals and counter-referrals for cases requiring specialist or hospital-level care beyond PHC capacity.
          </p>

          <div className="mt-5 grid grid-cols-1 gap-6">
            {referralCentres.map((ref) => (
              <article
                key={ref.id}
                className="rounded-3xl border border-berry/25 bg-soft p-6 shadow-soft sm:p-8"
              >
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-bold text-berry">
                      <Hospital className="size-3.5" aria-hidden="true" />
                      {ref.facility_tier_label}
                    </span>
                    <h3 className="mt-3 text-xl font-bold text-ink">{ref.name}</h3>
                    <p className="mt-1 text-sm text-muted">
                      {ref.ward} · {ref.operating_hours}
                    </p>
                  </div>
                  <span className="w-fit rounded-full border border-berry/20 bg-white px-4 py-2 text-xs font-semibold text-berry">
                    Bidirectional Counter-Referral Connected
                  </span>
                </div>
              </article>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default function CentresPage() {
  return (
    <section className="bg-warm py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-5 sm:px-8">
        <div className="max-w-3xl">
          <Eyebrow>Okene LGA Healthcare Network</Eyebrow>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-ink sm:text-5xl">
            Participating Primary Healthcare Centres
          </h1>
          <p className="mt-4 text-base leading-relaxed text-muted sm:text-lg">
            Each Primary Healthcare Centre in Okene is configured according to its verified clinical staffing, maternity,
            pharmacy, and diagnostic laboratory capacity, with seamless electronic referral links to Reference Hospital, Okene.
          </p>
        </div>

        <div className="mt-10">
          <Suspense
            fallback={
              <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                <div className="h-64 animate-pulse rounded-3xl border border-line bg-white" />
                <div className="h-64 animate-pulse rounded-3xl border border-line bg-white" />
              </div>
            }
          >
            <CentresDirectoryContent />
          </Suspense>
        </div>
      </div>
    </section>
  );
}
