import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { Logo } from "@/components/brand/logo";
import { mainNav, routes, siteConfig } from "@/config/site";

const serviceLinks = [
  { label: "Maternal and Antenatal Care", href: routes.maternal },
  { label: "Child Health and Immunization", href: routes.maternal },
  { label: "General Consultations", href: routes.services },
  { label: "Health Education", href: routes.services },
];

const linkClass =
  "rounded text-sm text-ink/75 transition-colors hover:text-berry focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent";

export function SiteFooter() {
  return (
    <footer className="border-t border-line bg-white">
      <div className="mx-auto grid max-w-7xl grid-cols-2 gap-x-6 gap-y-10 px-5 py-12 sm:gap-12 sm:px-8 sm:py-16 lg:grid-cols-12 lg:gap-8">
        <div className="col-span-2 lg:col-span-4">
          <Logo />
          <p className="mt-5 max-w-sm text-sm leading-relaxed text-muted">{siteConfig.description}</p>
        </div>

        <nav aria-label="Footer" className="lg:col-span-2">
          <h2 className="text-sm font-semibold text-ink">Navigation</h2>
          <ul className="mt-4 space-y-3">
            {mainNav.map((item) => (
              <li key={item.label}>
                <Link href={item.href} className={linkClass}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="col-span-1 lg:col-span-3">
          <h2 className="text-sm font-semibold text-ink">Healthcare Services</h2>
          <ul className="mt-4 space-y-3">
            {serviceLinks.map((item) => (
              <li key={item.label}>
                <Link href={item.href} className={linkClass}>
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="col-span-2 lg:col-span-3">
          <h2 className="text-sm font-semibold text-ink">Contact</h2>
          {/* Placeholder contact details — update in src/config/site.ts */}
          <ul className="mt-4 space-y-3 text-sm text-ink/75">
            <li className="flex items-start gap-2.5">
              <MapPin className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
              {siteConfig.location}
            </li>
            <li className="flex items-start gap-2.5">
              <Mail className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
              <a href={`mailto:${siteConfig.contact.email}`} className={linkClass}>
                {siteConfig.contact.email}
              </a>
            </li>
            <li className="flex items-start gap-2.5">
              <Phone className="mt-0.5 size-4 shrink-0 text-accent" aria-hidden="true" />
              <a href={`tel:${siteConfig.contact.phone.replace(/\s/g, "")}`} className={linkClass}>
                {siteConfig.contact.phone}
              </a>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 px-5 py-6 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-8">
          <p>© 2026 Okene HealthConnect. All rights reserved.</p>
          <ul className="flex gap-6">
            <li>
              <Link href={routes.privacy} className="hover:text-berry">
                Privacy Policy
              </Link>
            </li>
            <li>
              <Link href={routes.terms} className="hover:text-berry">
                Terms of Service
              </Link>
            </li>
          </ul>
        </div>
      </div>
    </footer>
  );
}
