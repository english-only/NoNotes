"use client";

import { MessageSquareQuote } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent } from "react";

import { ArrowLink } from "@/components/marketing/motion-link";
import type { SubjectDemo } from "@/components/marketing/subject-demos";

type SubjectTabsProps = {
  demos: SubjectDemo[];
};

/**
 * WAI-ARIA tabs with roving tabindex and arrow/Home/End keys. Panels show a
 * real stuck example and the agent's response for the chosen subject.
 */
export function SubjectTabs({ demos }: SubjectTabsProps) {
  const baseId = useId().replace(/:/g, "");
  const [active, setActive] = useState(0);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  if (demos.length === 0) return null;
  const current = demos[active] ?? demos[0];

  const focusTab = (index: number) => {
    const next = (index + demos.length) % demos.length;
    setActive(next);
    tabRefs.current[next]?.focus();
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    switch (event.key) {
      case "ArrowRight":
        event.preventDefault();
        focusTab(active + 1);
        break;
      case "ArrowLeft":
        event.preventDefault();
        focusTab(active - 1);
        break;
      case "Home":
        event.preventDefault();
        focusTab(0);
        break;
      case "End":
        event.preventDefault();
        focusTab(demos.length - 1);
        break;
      default:
        break;
    }
  };

  return (
    <div className="mt-8">
      <div
        aria-label="Choose a subject demo"
        className="flex flex-wrap gap-1.5 rounded-xl border border-border bg-card p-1.5"
        onKeyDown={onKeyDown}
        role="tablist"
      >
        {demos.map((demo, index) => {
          const selected = index === active;
          return (
            <button
              aria-controls={`${baseId}-panel`}
              aria-selected={selected}
              className={
                selected
                  ? "min-h-11 rounded-lg bg-primary px-3.5 text-sm font-semibold text-primary-foreground sm:text-base"
                  : "min-h-11 rounded-lg px-3.5 text-sm font-medium text-ink-soft hover:bg-secondary hover:text-ink sm:text-base"
              }
              id={`${baseId}-tab-${index}`}
              key={demo.slug}
              onClick={() => setActive(index)}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              role="tab"
              tabIndex={selected ? 0 : -1}
              type="button"
            >
              {demo.courseTitle}
            </button>
          );
        })}
      </div>

      <div
        aria-labelledby={`${baseId}-tab-${active}`}
        className="mt-5"
        id={`${baseId}-panel`}
        role="tabpanel"
        tabIndex={0}
      >
        <div
          className="mk-panel-enter grid gap-5 lg:grid-cols-[0.85fr_1.15fr]"
          key={current.slug}
        >
          <div className="min-w-0 rounded-xl border border-border bg-card p-5 sm:p-6">
            <p className="text-xs font-semibold tracking-eyebrow text-saffron-ink uppercase">
              {current.module} · {current.topicTitle}
            </p>
            <h3 className="mt-3 font-heading text-xl font-semibold tracking-[-0.02em] text-ink sm:text-2xl">
              The stuck moment
            </h3>
            <p className="mt-3 text-base leading-7 text-ink-soft">
              {current.stuck}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="rounded-md border border-border bg-background px-2 py-1 font-medium text-ink-soft">
                {current.courseTitle}
              </span>
              <span className="mk-num rounded-md border border-border bg-background px-2 py-1 font-medium text-ink-soft">
                Est. {current.creditEstimate} credits
              </span>
            </div>
          </div>

          <div className="min-w-0 rounded-xl border border-border bg-card p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <MessageSquareQuote
                aria-hidden="true"
                className="size-4 text-primary"
              />
              <h3 className="m-0 text-base font-semibold text-ink">
                Agent preview
              </h3>
            </div>
            <ol className="mt-4 space-y-3">
              {current.turns.map((turn, index) => (
                <li
                  className={
                    turn.speaker === "student"
                      ? "ml-0 rounded-xl bg-accent px-3.5 py-2.5 text-sm leading-6 text-ink sm:ml-6"
                      : "mr-0 rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm leading-6 text-ink sm:mr-6"
                  }
                  key={`${current.slug}-${index}`}
                >
                  <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                    {turn.speaker === "student" ? "You" : "Manan agent"}
                  </span>
                  {turn.text}
                </li>
              ))}
            </ol>
            <p className="mt-4 text-sm leading-6 text-ink-soft">
              {current.nextStep}
            </p>
            <div className="mt-3">
              <ArrowLink href={`/subjects/${current.slug}`}>
                See {current.courseTitle} in Manan
              </ArrowLink>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
