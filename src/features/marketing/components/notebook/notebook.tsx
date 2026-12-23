"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Flame,
  NotebookPen,
  Sparkles,
} from "lucide-react";

type Scenario = {
  id: string;
  label: string;
  kicker: string;
  title: string;
  lines: Array<{ text: string; meta?: string; done?: boolean }>;
  footnote: string;
};

const SCENARIOS: Scenario[] = [
  {
    id: "today",
    label: "Today",
    kicker: "Biology · HSC 2028",
    title: "One thing, then the next.",
    lines: [
      { text: "Mark a 6-mark question on exchange surfaces", meta: "12 min · 4 credits" },
      { text: "Review 14 cards due", meta: "Surface area to volume", done: true },
      { text: "Read the agent note on your last answer", meta: "Villus, not volume" },
    ],
    footnote: "Every credit spent is receipted.",
  },
  {
    id: "practice",
    label: "Practice",
    kicker: "Mathematics Advanced · Differentiation",
    title: "Marked against the rubric.",
    lines: [
      { text: "Q3 · Differentiate y = x³ − 3x", meta: "2 marks · correct" },
      { text: "Q4 · Find the turning points", meta: "3 of 4 marks · lost a sign" },
      { text: "Why: sign test stated, then abandoned", meta: "Agent note" },
    ],
    footnote: "Quoted working, criterion by criterion.",
  },
  {
    id: "review",
    label: "Review",
    kicker: "14 cards due · FSRS",
    title: "The right card, the right day.",
    lines: [
      { text: "Why does surface area to volume matter?", meta: "Again · 1 d" },
      { text: "Explain the sign test", meta: "Good · 6 d" },
      { text: "Villus folding, three functions", meta: "Easy · 21 d" },
    ],
    footnote: "Grades stay logged, so undo is honest.",
  },
  {
    id: "insights",
    label: "Insights",
    kicker: "Thirteen metrics, no more",
    title: "Where the marks went.",
    lines: [
      { text: "Calculation 38% of lost marks", meta: "Falling" },
      { text: "Sign test: 4 misses in 5 attempts", meta: "Concept gap" },
      { text: "Plan adherence 82% this fortnight", meta: "Rising" },
    ],
    footnote: "AI explains the numbers; it never invents them.",
  },
];

/** Two sheets, four faces: one scenario per side, like a real sketchbook. */
const RINGS = Array.from({ length: 11 }, (_, index) => index);

const SHEETS = [
  { front: SCENARIOS[0], back: SCENARIOS[1] },
  { front: SCENARIOS[2], back: SCENARIOS[3] },
];

const SNAP_MS = 900;
const WHEEL_COOLDOWN_MS = 750;

export function Notebook() {
  // 0 = closed on the first spread, 2 = both sheets turned.
  const [turned, setTurned] = useState(0);
  const [drag, setDrag] = useState<{ sheet: number; progress: number } | null>(null);
  const [mobilePage, setMobilePage] = useState(0);
  const dragStart = useRef<{ x: number; sheet: number } | null>(null);
  const widthRef = useRef(0);
  const spreadRef = useRef<HTMLDivElement>(null);
  const wheelAt = useRef(0);

  const total = SHEETS.length;
  const activeSheet = Math.min(turned, total - 1);
  const currentSpread = activeSheet + 1;

  const turnTo = useCallback(
    (next: number) => {
      setDrag(null);
      setTurned(Math.max(0, Math.min(total, next)));
    },
    [total],
  );

  // Wheel over the book turns it and does not scroll the page — but only when a
  // turn is actually available, so the reader can never get stuck.
  useEffect(() => {
    const node = spreadRef.current;
    if (!node) return;
    const onWheel = (event: WheelEvent) => {
      if (Math.abs(event.deltaY) < 6) return;
      const direction = event.deltaY > 0 ? 1 : -1;
      const next = Math.max(0, Math.min(total, turned + direction));
      if (next === turned) return;
      event.preventDefault();
      const now = Date.now();
      if (now - wheelAt.current < WHEEL_COOLDOWN_MS) return;
      wheelAt.current = now;
      setTurned(next);
    };
    node.addEventListener("wheel", onWheel, { passive: false });
    return () => node.removeEventListener("wheel", onWheel);
  }, [total, turned]);

  const progressFor = (index: number) => {
    if (drag && drag.sheet === index) return drag.progress;
    return index < turned ? 1 : 0;
  };

  return (
    <div className="relative w-full select-none">
      {/* Phones get one page at a time: a two-page spread at 390 px would clip
          the copy, so the same four scenarios render as a stack of cards. */}
      <div className="md:hidden">
        <div className="mk-book--mobile relative overflow-hidden rounded-2xl border border-border bg-card shadow-[0_20px_50px_-36px_color-mix(in_oklch,var(--indigo-deep)_50%,transparent)]">
          <div className="mk-book__binder mk-book__binder--mobile" aria-hidden="true">
            {RINGS.map((ring) => (
              <span className="mk-book__ring" key={ring} />
            ))}
          </div>
          <div
            className="flex transition-transform duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            style={{ transform: `translate3d(-${mobilePage * 100}%, 0, 0)` }}
          >
            {SCENARIOS.map((scenario) => (
              <div className="w-full shrink-0 pl-7" key={scenario.id}>
                <PageBody scenario={scenario} />
              </div>
            ))}
          </div>
        </div>

        <div className="mt-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-1.5">
            {SCENARIOS.map((scenario, position) => (
              <button
                aria-label={`Page ${position + 1}: ${scenario.label}`}
                className="mk-book__dot"
                data-active={position === mobilePage}
                key={scenario.id}
                onClick={() => setMobilePage(position)}
                type="button"
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              aria-label="Previous page"
              className="mk-book__nav"
              disabled={mobilePage === 0}
              onClick={() => setMobilePage((page) => Math.max(0, page - 1))}
              type="button"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
            </button>
            <span className="mk-num text-xs tabular-nums text-ink-soft">
              {mobilePage + 1} / {SCENARIOS.length}
            </span>
            <button
              aria-label="Next page"
              className="mk-book__nav"
              disabled={mobilePage >= SCENARIOS.length - 1}
              onClick={() => setMobilePage((page) => Math.min(SCENARIOS.length - 1, page + 1))}
              type="button"
            >
              <ArrowRight aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>
      </div>

      <div
        aria-roledescription="carousel"
        aria-label="Manan on a page: two notebook spreads"
        className="mk-book hidden md:block"
        id="manan-notebook"
        onKeyDown={(event) => {
          if (event.key === "ArrowRight") {
            event.preventDefault();
            turnTo(turned + 1);
          }
          if (event.key === "ArrowLeft") {
            event.preventDefault();
            turnTo(turned - 1);
          }
        }}
        role="group"
        tabIndex={0}
      >
        <div className="mk-book__spread" ref={spreadRef}>
          <div aria-hidden="true" className="mk-book__board" />

          {turned === 0 ? (
            <div aria-hidden="true" className="mk-book__inside-cover">
              <span className="mk-book__crest">मनन</span>
              <span className="mk-book__inside-line">Manan</span>
              <span className="mk-book__inside-meta">HSC 2028 · Sydney</span>
            </div>
          ) : null}

          <div className="mk-book__stack">
            {SHEETS.map((sheet, index) => {
              const progress = progressFor(index);
              const isTurned = progress > 0.5;
              const visible = index === activeSheet || index === activeSheet - 1;
              return (
                <div
                  aria-hidden={!visible}
                  className="mk-sheet"
                  data-turned={isTurned}
                  key={sheet.front.id}
                  style={{
                    zIndex: isTurned ? index + 3 : total - index + 3,
                    transform: `rotateY(${(progress * -180).toFixed(2)}deg)`,
                    transition: drag
                      ? "none"
                      : `transform ${SNAP_MS}ms cubic-bezier(0.22, 1, 0.36, 1)`,
                  }}
                >
                  <div className="mk-sheet__face mk-sheet__face--front">
                    <PageBody scenario={sheet.front} />
                    <span
                      aria-hidden="true"
                      className="mk-sheet__shade mk-sheet__shade--front"
                      style={{ opacity: isTurned ? 0 : progress * 0.9 }}
                    />
                  </div>
                  <div className="mk-sheet__face mk-sheet__face--back">
                    <PageBody scenario={sheet.back} />
                    <span
                      aria-hidden="true"
                      className="mk-sheet__shade mk-sheet__shade--back"
                      style={{ opacity: isTurned ? (1 - progress) * 0.6 : 0.6 }}
                    />
                  </div>
                </div>
              );
            })}

            <div
              aria-hidden="true"
              className="mk-sheet__grab"
              data-cursor="drag"
              onPointerDown={(event) => {
                const sheet = Math.min(turned, total - 1);
                const stack = event.currentTarget.parentElement;
                widthRef.current = stack ? stack.getBoundingClientRect().width : 1;
                dragStart.current = { x: event.clientX, sheet };
                setDrag({ sheet, progress: turned >= sheet ? 0 : 0 });
                (event.target as HTMLElement).setPointerCapture(event.pointerId);
              }}
              onPointerMove={(event) => {
                if (!dragStart.current) return;
                const delta = dragStart.current.x - event.clientX;
                const progress = Math.max(0, Math.min(1, delta / (widthRef.current * 0.85)));
                setDrag({ sheet: dragStart.current.sheet, progress });
              }}
              onPointerUp={(event) => {
                if (!dragStart.current) return;
                const delta = dragStart.current.x - event.clientX;
                const sheet = dragStart.current.sheet;
                dragStart.current = null;
                setDrag(null);
                setTurned(delta > widthRef.current * 0.18 ? Math.min(sheet + 1, total) : sheet);
              }}
              onPointerCancel={() => {
                dragStart.current = null;
                setDrag(null);
              }}
            />
          </div>

          <div className="mk-book__pages mk-book__pages--left" aria-hidden="true" />
          <div className="mk-book__pages mk-book__pages--right" aria-hidden="true" />

          <div className="mk-book__spine" aria-hidden="true" />

          <div className="mk-book__binder" aria-hidden="true">
            {RINGS.map((ring) => (
              <span className="mk-book__ring" key={ring} />
            ))}
          </div>
        </div>

        <div className="mt-6 flex items-center justify-between gap-3">
          <div aria-label="Notebook spread" className="flex items-center gap-1.5" role="tablist">
            {SHEETS.map((sheet, position) => (
              <button
                aria-label={`Spread ${position + 1}: ${sheet.front.label} and ${sheet.back.label}`}
                aria-selected={position === activeSheet}
                className="mk-book__dot"
                data-active={position === activeSheet}
                key={sheet.front.id}
                onClick={() => turnTo(position)}
                role="tab"
                type="button"
              />
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              aria-label="Previous spread"
              data-cursor="back"
              className="mk-book__nav"
              disabled={turned === 0}
              onClick={() => turnTo(turned - 1)}
              type="button"
            >
              <ArrowLeft aria-hidden="true" className="size-4" />
            </button>
            <span className="mk-num text-xs tabular-nums text-ink-soft">
              Spread {currentSpread} / {total}
            </span>
            <button
              aria-label="Next spread"
              data-cursor="turn"
              className="mk-book__nav"
              disabled={turned >= total}
              onClick={() => turnTo(turned + 1)}
              type="button"
            >
              <ArrowRight aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>
      </div>

      <p className="mt-3 hidden text-center text-xs text-paper/70 md:block">
        Drag the page edge, scroll over the book, or use the arrows.
      </p>
    </div>
  );
}

function PageBody({ scenario }: { scenario: Scenario }) {
  return (
    <div className="flex h-full flex-col gap-4 p-5 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <span className="inline-flex items-center gap-2 rounded-full border border-border bg-background/70 px-2.5 py-1 text-[10px] font-medium tracking-wide text-ink-soft uppercase">
          <NotebookPen aria-hidden="true" className="size-3.5 text-indigo" />
          {scenario.kicker}
        </span>
        <span className="mk-num inline-flex items-center gap-1 text-[10px] text-ink-soft">
          <Flame aria-hidden="true" className="size-3.5 text-saffron-ink" />
          14 d
        </span>
      </div>

      <h2 className="font-heading text-[1.6rem] leading-[1.1] text-ink sm:text-[1.85rem]">
        {scenario.title}
      </h2>

      <ul className="flex flex-col gap-2">
        {scenario.lines.map((line) => (
          <li
            className="flex items-start gap-2 rounded-xl border border-border/70 bg-card/70 px-2.5 py-2"
            key={line.text}
          >
            {line.done ? (
              <CheckCircle2 aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-success" />
            ) : (
              <Sparkles aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-indigo" />
            )}
            <span className="min-w-0">
              <span className="block text-[13px] leading-snug font-medium text-ink">{line.text}</span>
              {line.meta ? (
                <span className="mt-0.5 block text-[11px] text-ink-soft">{line.meta}</span>
              ) : null}
            </span>
          </li>
        ))}
      </ul>

      <p className="mt-auto border-t border-rule/60 pt-2.5 text-[11px] text-ink-soft">
        {scenario.footnote}
      </p>
    </div>
  );
}
