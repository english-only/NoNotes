import Link from "next/link";
import type { ReactNode } from "react";

import { Section } from "@/features/marketing/components/section";

type LegalPageProps = {
  title: string;
  summary: string;
  updated?: string;
  children: ReactNode;
};

export function LegalPage({
  title,
  summary,
  updated = "17 December 2026",
  children,
}: LegalPageProps) {
  return (
    <Section containerClassName="max-w-3xl py-12 sm:py-16">
      <nav aria-label="Breadcrumb">
        <ol className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
          <li>
            <Link
              className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-ink"
              href="/"
            >
              Home
            </Link>
          </li>
          <li aria-hidden="true">/</li>
          <li aria-current="page" className="text-ink">
            {title}
          </li>
        </ol>
      </nav>

      <div className="mt-4 rounded-xl border border-border bg-saffron-soft px-4 py-3 text-sm leading-6 text-ink">
        <strong className="font-semibold">
          Pre-launch draft pending legal review.
        </strong>{" "}
        Manan is not yet open for accounts or payments. This page describes how
        the service intends to operate and will be reviewed by an Australian
        lawyer before launch.
      </div>

      <h1 className="mt-6 font-heading text-4xl font-semibold tracking-[-0.035em] text-ink text-balance sm:text-5xl">
        {title}
      </h1>
      <p className="mt-4 text-lg leading-8 text-ink-soft">{summary}</p>
      <p className="mt-2 text-sm text-muted-foreground">
        Last updated: {updated}
      </p>

      <div className="mt-10 space-y-10">{children}</div>
    </Section>
  );
}

type LegalSectionProps = {
  id: string;
  title: string;
  children: ReactNode;
};

export function LegalSection({ id, title, children }: LegalSectionProps) {
  return (
    <section aria-labelledby={id}>
      <h2
        className="font-heading text-2xl font-semibold tracking-[-0.02em] text-ink"
        id={id}
      >
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-base leading-7 text-ink-soft [&_strong]:font-semibold [&_strong]:text-ink">
        {children}
      </div>
    </section>
  );
}

export function LegalList({ children }: { children: ReactNode }) {
  return (
    <ul className="list-disc space-y-2 pl-5 marker:text-saffron">{children}</ul>
  );
}
