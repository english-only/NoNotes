import { MessageSquareQuote } from "lucide-react";

const SIDEBAR_ITEMS = [
  "Today",
  "Courses",
  "Library",
  "Review",
  "Practice",
  "Exams",
  "Plan",
  "Insights",
];

/**
 * Authored HTML product preview for the hero. This is a real-looking workspace
 * view built from the design tokens, not skeleton bars or a screenshot.
 * It is exposed as one labelled figure so the mock text is not read as controls.
 */
export function WorkspacePreview() {
  return (
    <figure className="w-full max-w-[43rem]">
      <div
        aria-label="Manan workspace preview: Today shows one next action for Biology, an agent note, a review card due and a receipt for credits spent."
        className="mk-shadow-float rounded-2xl border border-border bg-card p-2 sm:p-3"
        role="img"
      >
        <div className="overflow-hidden rounded-xl border border-border bg-background">
          <div className="flex items-center justify-between gap-3 border-b border-border bg-card px-3 py-2 sm:px-4">
            <div className="flex min-w-0 items-center gap-2">
              <span
                aria-hidden="true"
                className="font-devanagari text-base leading-none text-saffron-ink"
              >
                मनन
              </span>
              <span className="font-heading text-sm font-semibold text-ink">
                Manan
              </span>
              <span className="hidden truncate rounded-md border border-border bg-background px-2 py-0.5 text-xs text-ink-soft sm:inline">
                Biology · HSC 2028
              </span>
            </div>
            <span className="mk-num inline-flex items-center gap-1.5 text-xs font-medium text-ink-soft">
              <span className="size-1.5 rounded-full bg-success" />
              1,940 credits
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-[8rem_1fr]">
            <div className="hidden flex-col gap-0.5 border-r border-border bg-secondary p-2 sm:flex">
              {SIDEBAR_ITEMS.map((item) => (
                <div
                  className={
                    item === "Today"
                      ? "rounded-md bg-accent px-2.5 py-1.5 text-sm font-medium text-primary"
                      : "rounded-md px-2.5 py-1.5 text-sm text-ink-soft"
                  }
                  key={item}
                >
                  {item}
                </div>
              ))}
              <div className="mt-auto border-t border-border px-2.5 pt-2 pb-1 text-xs text-muted-foreground">
                Sydney, AU
              </div>
            </div>

            <div className="min-w-0 space-y-4 p-4 sm:p-5">
              <div>
                <p className="text-xs font-semibold tracking-eyebrow text-muted-foreground uppercase">
                  Today
                </p>
                <p className="mt-1 font-heading text-2xl font-semibold tracking-[-0.02em] text-ink">
                  Good afternoon.
                </p>
                <p className="mk-num mt-1 text-sm text-ink-soft">
                  14 cards due · Biology · Module 2 · exam in 96 days
                </p>
              </div>

              <div className="mk-rise mk-delay-1 mk-shadow-card rounded-xl border border-border bg-card p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="text-xs font-semibold tracking-caps text-saffron-ink uppercase">
                    Next action
                  </p>
                  <span className="mk-num rounded-md bg-secondary px-2 py-0.5 text-xs font-medium text-ink-soft">
                    Est. 4 credits
                  </span>
                </div>
                <p className="mt-2 font-heading text-lg font-semibold leading-snug text-ink">
                  Mark a 6-mark question on exchange surfaces
                </p>
                <p className="mt-1 text-sm leading-6 text-ink-soft">
                  Organisation of living things · 12 minutes · uses your note
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span className="inline-flex min-h-9 items-center rounded-lg bg-primary px-3 text-sm font-semibold whitespace-nowrap text-primary-foreground">
                    Start marking
                  </span>
                  <span className="text-sm text-muted-foreground">
                    Draft saved 2 min ago
                  </span>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div className="mk-rise mk-delay-2 rounded-xl border border-border bg-accent p-3.5">
                  <div className="flex items-center gap-1.5 text-xs font-semibold tracking-wide text-primary uppercase">
                    <MessageSquareQuote aria-hidden="true" className="size-4" />
                    Agent note
                  </div>
                  <p className="mt-2 text-sm leading-6 text-ink">
                    Your last answer named the villus but not the function. Want
                    one hint or a rubric mark?
                  </p>
                  <p className="mk-num mt-2 text-xs text-ink-soft">
                    3 credits · receipt saved
                  </p>
                </div>

                <div className="mk-rise mk-delay-3 rounded-xl border border-border bg-card p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                      Review due
                    </p>
                    <span className="mk-num text-xs font-medium text-ink-soft">
                      14 cards
                    </span>
                  </div>
                  <p className="mt-2 text-sm leading-6 text-ink">
                    Why does surface area to volume fall as a cell grows?
                  </p>
                  <span className="mt-2 inline-flex min-h-8 items-center rounded-lg border border-border bg-background px-2.5 text-xs font-medium text-ink-soft">
                    Show answer
                  </span>
                </div>
              </div>

              <div className="rounded-xl border border-border bg-card px-3.5 py-3">
                <div className="flex items-center justify-between gap-3 text-sm">
                  <span className="font-medium text-ink">
                    Module 2 progress
                  </span>
                  <span className="mk-num text-xs text-ink-soft">
                    3 of 5 topics
                  </span>
                </div>
                <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-secondary">
                  <div className="h-full w-3/5 rounded-full bg-primary" />
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      <figcaption className="mt-3 text-sm leading-6 text-muted-foreground">
        One next action, the agent&apos;s note, your review queue and a receipt
        for every credit spent.
      </figcaption>
    </figure>
  );
}
