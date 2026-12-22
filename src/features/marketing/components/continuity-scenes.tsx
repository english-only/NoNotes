"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { useState } from "react";

import { Tilt } from "@/features/marketing/components/motion/tilt";
import { MarginNote, Section, SectionIntro } from "@/features/marketing/components/section";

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

function FlipBook({ scene }: { scene: (typeof SCENES)[number] }) {
  // A page peel, not a crossfade: the outgoing sheet lifts from the spine and
  // sweeps away — right to left for the next page, left to right for the
  // previous one — while the destination page sits underneath it.
  const [page, setPage] = useState(0);
  const [turn, setTurn] = useState<{ from: number; dir: 1 | -1 } | null>(null);
  const total = scene.pages.length;

  const go = (dir: 1 | -1) => {
    if (turn) return;
    const next = page + dir;
    if (next < 0 || next >= total) return;
    setTurn({ from: page, dir });
    setPage(next);
    window.setTimeout(() => setTurn(null), 760);
  };

  const shown = scene.pages[page];
  const outgoing = turn ? scene.pages[turn.from] : null;
  const shownNumber = (turn ? turn.from : page) + 1;

  return (
    <div className="relative flex min-w-0 flex-col border-t border-rule/70 pt-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-heading text-xl tracking-[-0.02em] text-ink sm:text-2xl">
            {scene.title}
          </h3>
          <p className="mt-1 text-sm leading-6 text-ink-soft">{scene.context}</p>
        </div>
        <span className="mk-num shrink-0 font-mono text-[10px] tracking-[0.12em] text-ink-soft uppercase">
          Page {shownNumber} of {total}
        </span>
      </div>

      <Tilt max={4} className="mk-leaf-stage mt-4 flex-1">
        <div className="mk-leaf__page" key={`${scene.id}-${page}`}>
          <PageFace page={shown} />
        </div>

        {outgoing ? (
          <div
            aria-hidden="true"
            className="mk-leaf__turn"
            data-dir={turn?.dir}
            key={`${scene.id}-turn-${turn?.from}`}
          >
            <PageFace page={outgoing} />
            <span className="mk-leaf__shade" />
          </div>
        ) : null}
      </Tilt>

      <div aria-live="polite" className="sr-only">
        {`Page ${page + 1} of ${total} in ${scene.title}: ${shown.title}`}
      </div>

      <div className="mt-3 flex items-center justify-between gap-3 pt-1">
        <button
          aria-label={`Previous page in ${scene.title}`}
          className="mk-leaf__nav"
          disabled={page === 0}
          onClick={() => go(-1)}
          type="button"
        >
          <ChevronLeft aria-hidden="true" className="size-4" />
          Previous
        </button>
        <button
          aria-label={`Next page in ${scene.title}`}
          className="mk-leaf__nav mk-leaf__nav--primary"
          disabled={page >= total - 1}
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

function PageFace({ page }: { page: { kicker: string; title: string; body: string; code?: string; foot: string } }) {
  return (
    <div className="flex h-full flex-col p-5">
      <p className="font-mono text-[10px] tracking-[0.16em] text-saffron-ink uppercase">
        {page.kicker}
      </p>
      <h4 className="mt-1.5 font-heading text-xl tracking-[-0.01em] text-ink">{page.title}</h4>
      <p className="mt-2 text-base leading-7 text-ink-soft">{page.body}</p>
      {page.code ? (
        <pre className="mt-3 border-l-2 border-saffron/40 bg-secondary/60 px-3 py-2.5 font-mono text-sm whitespace-pre-wrap break-words text-ink">
          <code>{page.code}</code>
        </pre>
      ) : null}
      <p className="mt-auto pt-4 text-sm font-medium text-ink">{page.foot}</p>
    </div>
  );
}

export function ContinuityScenes() {
  return (
    <Section
      labelledBy="continuity-heading"
      margin={
        <dl>
          <MarginNote term="The loop">
            Note, card, question, marked answer. The same four moves in every course.
          </MarginNote>
          <MarginNote term="Turn a page">
            Each sheet lifts from the spine rather than fading, so you can see what
            came before.
          </MarginNote>
        </dl>
      }
      numeral="v"
      tone="paper"
    >
      <SectionIntro
        id="continuity-heading"
        lede="The same note, card and practice loop follows you from a Science module to a Maths topic, and from a Software project to an Enterprise data model."
        title="One workspace carries the idea across subjects."
      />
      <div className="mt-8 grid gap-8 sm:grid-cols-2">
        {SCENES.map((scene) => (
          <FlipBook key={scene.id} scene={scene} />
        ))}
      </div>
    </Section>
  );
}
