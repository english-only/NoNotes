"use client";

import {
  ArrowRight,
  Check,
  CircleSlash,
  Flame,
  RotateCcw,
  Sparkles,
} from "lucide-react";
import { useState } from "react";

type Step = "today" | "mark" | "cards";

const STEPS: Array<{ id: Step; label: string }> = [
  { id: "today", label: "Today" },
  { id: "mark", label: "Marking" },
  { id: "cards", label: "Cards" },
];

const NEXT_ACTIONS: Array<{ id: Step; title: string; meta: string }> = [
  { id: "mark", title: "Mark a 6-mark question on exchange surfaces", meta: "12 min · 4 credits" },
  { id: "cards", title: "Review 14 cards due today", meta: "6 min · free" },
  { id: "mark", title: "Read the agent note on your last answer", meta: "2 min · 1 credit" },
];

const RUBRIC = [
  { text: "Names the ratio between surface area and volume", earned: true },
  { text: "Explains why folding a villus helps absorption", earned: true },
  { text: "Links the example back to the stem's wording", earned: false },
  { text: "Uses correct units in the final sentence", earned: false },
];

const GRADES = ["Again", "Hard", "Good", "Easy"] as const;

/**
 * The product itself, in the hero: the next action, the marking and the review
 * queue on one surface. Everything a visitor clicks here is a real branch of the
 * component — no screenshots, no video.
 */
export function LiveSurface() {
  const [step, setStep] = useState<Step>("today");
  const [receipted, setReceipted] = useState(false);
  const [graded, setGraded] = useState<(typeof GRADES)[number] | null>(null);

  const stepIndex = STEPS.findIndex((item) => item.id === step);

  return (
    <div
      className="relative overflow-hidden rounded-2xl border border-border bg-card text-left shadow-[0_40px_90px_-50px_color-mix(in_oklch,var(--indigo-deep)_75%,transparent)]"
      data-live-surface
    >
      <div className="flex items-center gap-3 border-b border-border px-4 py-3 sm:px-5">
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-ink-soft">
          <Flame aria-hidden="true" className="size-3.5 text-saffron-ink" />
          Biology · HSC 2028
        </span>
        <span className="ml-auto text-[11px] text-muted-foreground">14 days to the paper</span>
      </div>

      <div
        aria-label="A short tour of the workspace"
        className="flex gap-1 border-b border-border bg-background/60 px-3 py-2 sm:px-4"
        role="tablist"
      >
        {STEPS.map((item, index) => {
          const selected = item.id === step;
          return (
            <button
              aria-controls={`live-panel-${item.id}`}
              aria-selected={selected}
              className={
                selected
                  ? "min-h-9 rounded-lg bg-primary px-3 text-[13px] font-semibold text-primary-foreground"
                  : "min-h-9 rounded-lg px-3 text-[13px] font-medium text-ink-soft transition-colors duration-200 hover:bg-secondary hover:text-ink"
              }
              id={`live-tab-${item.id}`}
              key={item.id}
              onClick={() => setStep(item.id)}
              role="tab"
              tabIndex={selected ? 0 : -1}
              type="button"
            >
              <span className="mr-1.5 font-mono text-[10px] text-current/60">{index + 1}</span>
              {item.label}
            </button>
          );
        })}
        <span aria-hidden="true" className="ml-auto hidden items-center gap-1.5 self-center text-[11px] text-muted-foreground sm:inline-flex">
          <Sparkles className="size-3.5 text-saffron-ink" />
          One action at a time
        </span>
      </div>

      <div
        aria-labelledby={`live-tab-${step}`}
        className="min-h-[19rem] px-4 py-4 sm:px-5 sm:py-5"
        id={`live-panel-${step}`}
        key={step}
        role="tabpanel"
      >
        {step === "today" ? (
          <div className="mk-fade-in">
            <p className="font-mono text-[10px] tracking-[0.16em] text-ink-soft uppercase">
              Next up
            </p>
            <ul className="mt-3 flex flex-col gap-2">
              {NEXT_ACTIONS.map((action, index) => (
                <li key={action.title}>
                  <button
                    className="flex w-full items-start gap-2.5 rounded-xl border border-border/70 bg-background/70 px-3 py-2.5 text-left transition-colors duration-200 hover:border-primary/40 hover:bg-accent/50"
                    onClick={() => setStep(action.id)}
                    type="button"
                  >
                    <span className="mt-0.5 size-4 shrink-0 rounded-full border border-border" aria-hidden="true" />
                    <span className="min-w-0">
                      <span className="block text-[13px] leading-snug font-medium text-ink">
                        {action.title}
                      </span>
                      <span className="mk-num mt-0.5 block text-[11px] text-ink-soft">
                        {action.meta}
                      </span>
                    </span>
                    {index === 0 ? (
                      <ArrowRight aria-hidden="true" className="ml-auto size-4 shrink-0 self-center text-ink-soft" />
                    ) : null}
                  </button>
                </li>
              ))}
            </ul>
            <p className="mt-4 border-t border-rule/60 pt-3 text-[11px] text-ink-soft">
              Every credit spent is receipted.
            </p>
          </div>
        ) : null}

        {step === "mark" ? (
          <div className="mk-fade-in">
            <p className="font-mono text-[10px] tracking-[0.16em] text-ink-soft uppercase">
              Question 4 · 6 marks
            </p>
            <h3 className="mt-2 font-heading text-xl leading-tight text-ink sm:text-2xl">
              Explain how exchange surfaces stay efficient as an animal grows.
            </h3>

            <ul className="mt-4 flex flex-col gap-2">
              {RUBRIC.map((line) => (
                <li className="flex items-start gap-2.5 text-[13px] leading-6 text-ink" key={line.text}>
                  {line.earned ? (
                    <Check aria-hidden="true" className="mt-1 size-4 shrink-0 text-success" />
                  ) : (
                    <CircleSlash aria-hidden="true" className="mt-1 size-4 shrink-0 text-saffron-ink" />
                  )}
                  <span className={line.earned ? undefined : "text-ink-soft"}>{line.text}</span>
                </li>
              ))}
            </ul>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-rule/60 pt-3">
              <button
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0"
                onClick={() => setReceipted(true)}
                type="button"
              >
                {receipted ? (
                  <RotateCcw aria-hidden="true" className="size-3.5" />
                ) : (
                  <Sparkles aria-hidden="true" className="size-3.5" />
                )}
                {receipted ? "Run it again" : "Run marking · 4 credits"}
              </button>
              <span
                className="mk-num inline-flex items-center gap-1.5 text-[11px] text-ink-soft transition-opacity duration-300"
                style={{ opacity: receipted ? 1 : 0 }}
              >
                <Check aria-hidden="true" className="size-3.5 text-success" />
                Receipted · 4 credits · 2 of 6 marks kept
              </span>
            </div>
          </div>
        ) : null}

        {step === "cards" ? (
          <div className="mk-fade-in">
            <p className="font-mono text-[10px] tracking-[0.16em] text-ink-soft uppercase">
              Card 3 of 14 due
            </p>
            <h3 className="mt-2 font-heading text-xl leading-tight text-ink sm:text-2xl">
              Why does a villus have folds?
            </h3>
            <p className="mt-2 text-[13px] leading-6 text-ink-soft">
              Answer out loud, then grade yourself honestly. FSRS books the next day from the grade.
            </p>

            <div className="mt-4 flex flex-wrap gap-2">
              {GRADES.map((grade) => (
                <button
                  className={
                    graded === grade
                      ? "min-h-9 rounded-lg border border-primary bg-primary px-3 text-xs font-semibold text-primary-foreground"
                      : "min-h-9 rounded-lg border border-border bg-background px-3 text-xs font-medium text-ink-soft transition-colors duration-200 hover:border-ink/30 hover:text-ink"
                  }
                  key={grade}
                  onClick={() => setGraded(grade)}
                  type="button"
                >
                  {grade}
                </button>
              ))}
            </div>

            <p
              className="mk-num mt-3 border-t border-rule/60 pt-3 text-[11px] text-ink-soft transition-opacity duration-300"
              style={{ opacity: graded ? 1 : 0 }}
            >
              {graded ? `Graded ${graded} · next review in ${graded === "Again" ? "10 minutes" : graded === "Hard" ? "2 days" : graded === "Good" ? "4 days" : "9 days"}` : "Pick a grade"}
            </p>
          </div>
        ) : null}
      </div>

      <div className="flex items-center gap-1.5 border-t border-border bg-background/60 px-4 py-2.5 sm:px-5">
        {STEPS.map((item, index) => (
          <span
            aria-hidden="true"
            className="h-1 flex-1 rounded-full transition-colors duration-300"
            key={item.id}
            style={{ background: index <= stepIndex ? "var(--indigo)" : "color-mix(in oklch, var(--ink) 12%, transparent)" }}
          />
        ))}
        <span className="ml-2 font-mono text-[10px] tracking-[0.12em] text-ink-soft uppercase">
          {stepIndex + 1} / {STEPS.length}
        </span>
      </div>
    </div>
  );
}
