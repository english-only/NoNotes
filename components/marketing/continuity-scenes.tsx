"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { Section, SectionIntro } from "@/components/marketing/section";

type Page = {
  kicker: string;
  title: string;
  body: string;
  code?: string;
  foot: string;
};

const SCENES: Array<{
  id: string;
  title: string;
  context: string;
  pages: Page[];
}> = [
  {
    id: "sciences-maths",
    title: "Sciences to Mathematics",
    context:
      "A Biology note becomes a card, then a calculus question in the same study session.",
    pages: [
      {
        kicker: "Biology · Organisation of living things",
        title: "Surface area to volume",
        body: "Small cells exchange faster because their surface area is large compared with their volume. The same ratio explains why a villus is folded.",
        foot: "Note · Card · 4-mark practice",
      },
      {
        kicker: "Mathematics Advanced · Differentiation",
        title: "The sign tells you the shape",
        body: "Left of a maximum the gradient is positive. Right of it, negative. The sign test turns a derivative into a sentence about the graph.",
        code: "f(x) = x³ − 3x   f'(x) = 3x² − 3",
        foot: "Note · Worked example · 3 optimisation questions",
      },
    ],
  },
  {
    id: "software-enterprise",
    title: "Software Engineering to Enterprise Computing",
    context:
      "Trace a loop in one subject, then model the data behind it in the next.",
    pages: [
      {
        kicker: "Software Engineering · Secure software",
        title: "Trace the loop boundary",
        body: "A function that passes the sample case can still fail on an empty list. Read the condition at the boundary before adding a guard.",
        code: "for (let i = 0; i < items.length; i += 1)",
        foot: "Fix · Edge-case tests · Rubric mark",
      },
      {
        kicker: "Enterprise Computing · Data and information",
        title: "Which table owns the fact?",
        body: "An order's address changes when the customer moves. Keep the address in the customer table and store the customer ID on the order.",
        code: "orders(customer_id) → customers(id, suburb)",
        foot: "Schema note · Join practice · Mark",
      },
    ],
  },
];

function FlipBook({
  scene,
}: {
  scene: (typeof SCENES)[number];
}) {
  const [index, setIndex] = useState(0);
  const page = scene.pages[index];
  const total = scene.pages.length;

  const go = (delta: number) => {
    setIndex((current) => (current + delta + total) % total);
  };

  return (
    <div className="min-w-0 rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-heading text-xl font-semibold tracking-[-0.02em] text-ink sm:text-2xl">
            {scene.title}
          </h3>
          <p className="mt-1 text-sm leading-6 text-ink-soft">{scene.context}</p>
        </div>
        <span className="mk-num shrink-0 rounded-md border border-border bg-background px-2 py-1 text-xs font-medium text-ink-soft">
          Page {index + 1} of {total}
        </span>
      </div>

      <div className="mk-page-stage mt-4">
        <article
          className="mk-page-flip flex min-h-[20rem] flex-col rounded-xl border border-border bg-background p-5 sm:min-h-[16rem]"
          key={`${scene.id}-${index}`}
        >
          <p className="text-xs font-semibold tracking-wide text-saffron-ink uppercase">
            {page.kicker}
          </p>
          <h4 className="mt-2 font-heading text-xl font-semibold tracking-[-0.02em] text-ink">
            {page.title}
          </h4>
          <p className="mt-2 text-base leading-7 text-ink-soft">{page.body}</p>
          {page.code ? (
            <pre className="mt-3 rounded-lg bg-secondary px-3 py-2.5 font-mono text-sm whitespace-pre-wrap break-words text-ink">
              <code>{page.code}</code>
            </pre>
          ) : null}
          <p className="mt-auto pt-4 text-sm font-medium text-ink">{page.foot}</p>
        </article>
      </div>

      <div
        aria-live="polite"
        className="sr-only"
      >{`Page ${index + 1} of ${total} in ${scene.title}: ${page.title}`}</div>

      <div className="mt-3 flex items-center justify-between gap-3">
        <button
          aria-label={`Previous page in ${scene.title}`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg border border-border bg-card px-3.5 text-sm font-medium text-ink hover:bg-secondary"
          onClick={() => go(-1)}
          type="button"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          Previous
        </button>
        <button
          aria-label={`Next page in ${scene.title}`}
          className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground hover:bg-indigo-deep"
          onClick={() => go(1)}
          type="button"
        >
          Turn the page
          <ChevronRight aria-hidden="true" className="size-4" />
        </button>
      </div>
    </div>
  );
}

export function ContinuityScenes() {
  return (
    <Section labelledBy="continuity-heading" tone="paper">
      <SectionIntro
        id="continuity-heading"
        lede="The same note, card and practice loop follows you from a Science module to a Maths topic, and from a Software project to an Enterprise data model."
        title="One workspace carries the idea across subjects."
      />
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        {SCENES.map((scene) => (
          <FlipBook key={scene.id} scene={scene} />
        ))}
      </div>
    </Section>
  );
}
