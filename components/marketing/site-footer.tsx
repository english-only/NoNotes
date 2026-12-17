import Link from "next/link";

import { RolloverLink } from "@/components/marketing/motion-link";
import { LEGAL_NAV } from "@/components/marketing/site";

const SUBJECT_LINKS = [
  { href: "/subjects/biology", label: "Biology" },
  { href: "/subjects/mathematics-advanced", label: "Mathematics Advanced" },
  { href: "/subjects/software-engineering", label: "Software Engineering" },
  { href: "/subjects", label: "All subjects" },
];

const PRODUCT_LINKS = [
  { href: "/pricing", label: "Pricing" },
  { href: "/help", label: "Help and FAQ" },
  { href: "/install", label: "Install Manan" },
  { href: "/sign-in", label: "Sign in" },
];

export function SiteFooter() {
  return (
    <footer className="border-t border-border bg-card">
      <div className="mx-auto grid w-full max-w-6xl gap-10 px-4 py-12 sm:px-6 md:grid-cols-[1.4fr_1fr_1fr_1fr] lg:px-8">
        <div className="max-w-sm">
          <Link
            aria-label="Manan home"
            className="inline-flex min-h-11 items-center gap-2 rounded-md"
            href="/"
          >
            <span
              aria-hidden="true"
              className="font-devanagari text-xl leading-none text-saffron-ink"
            >
              मनन
            </span>
            <span className="font-heading text-xl font-semibold tracking-[-0.02em] text-ink">
              Manan
            </span>
          </Link>
          <p className="mt-3 text-base leading-7 text-ink-soft">
            A hosted HSC study workspace. Notes, cards, timed papers and marking
            feedback in one place, with an agent that works across them.
          </p>
          <p className="mt-4 text-sm leading-6 text-muted-foreground">
            Manan is an independent study tool. It is not affiliated with or
            endorsed by any curriculum authority.
          </p>
        </div>

        <nav aria-label="Footer product">
          <h2 className="text-xs font-semibold tracking-eyebrow text-muted-foreground uppercase">
            Product
          </h2>
          <ul className="mt-3 flex flex-col">
            {PRODUCT_LINKS.map((item) => (
              <li key={item.href}>
                <RolloverLink
                  className="text-base text-ink-soft hover:text-ink"
                  href={item.href}
                >
                  {item.label}
                </RolloverLink>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Footer subjects">
          <h2 className="text-xs font-semibold tracking-eyebrow text-muted-foreground uppercase">
            Subjects
          </h2>
          <ul className="mt-3 flex flex-col">
            {SUBJECT_LINKS.map((item) => (
              <li key={item.href}>
                <RolloverLink
                  className="text-base text-ink-soft hover:text-ink"
                  href={item.href}
                >
                  {item.label}
                </RolloverLink>
              </li>
            ))}
          </ul>
        </nav>

        <nav aria-label="Footer legal">
          <h2 className="text-xs font-semibold tracking-eyebrow text-muted-foreground uppercase">
            Legal
          </h2>
          <ul className="mt-3 flex flex-col">
            {LEGAL_NAV.map((item) => (
              <li key={item.href}>
                <RolloverLink
                  className="text-base text-ink-soft hover:text-ink"
                  href={item.href}
                >
                  {item.label}
                </RolloverLink>
              </li>
            ))}
          </ul>
        </nav>
      </div>

      <div className="border-t border-border">
        <div className="mx-auto flex w-full max-w-6xl flex-col gap-2 px-4 py-6 text-sm text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:px-6 lg:px-8">
          <p>© 2026 Manan. Hosted in Sydney, Australia.</p>
          <p>
            Legal pages are pre-launch drafts pending review.{" "}
            <Link
              className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink"
              href="/legal/terms"
            >
              Read the Terms
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
