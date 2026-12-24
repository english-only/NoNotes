"use client";

import { MessageSquareQuote } from "lucide-react";
import { useId, useRef, useState, type KeyboardEvent } from "react";

import { ArrowLink } from "@/features/marketing/components/motion-link";
import type { SubjectDemo } from "@/features/marketing/components/subject-demos";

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
    // Focus moves, the page does not: without preventScroll the browser brings
    // the newly focused tab into view and the page jumps on every arrow key.
    tabRefs.current[next]?.focus({ preventScroll: true });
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
        className="flex flex-wrap gap-x-7 border-b border-rule/70 pb-1"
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
                  ? "relative min-h-11 shrink-0 whitespace-nowrap border-b border-ink font-heading text-base text-ink sm:text-lg"
                  : "min-h-11 shrink-0 whitespace-nowrap border-b border-transparent pb-1 text-base text-ink-soft hover:border-rule hover:text-ink sm:text-lg"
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
        className="mt-5 min-h-[26rem] [overflow-anchor:none]"
        id={`${baseId}-panel`}
        role="tabpanel"
        tabIndex={0}
      >
        <div
          className="mk-panel-enter grid gap-6 lg:grid-cols-[minmax(0,17rem)_minmax(0,1fr)]"
          key={current.slug}
        >
          <div className="min-w-0 border-t border-rule/70 pt-4">
            <p className="font-mono text-[10px] tracking-[0.16em] text-saffron-ink uppercase">
              {current.module} · {current.topicTitle}
            </p>
            <h3 className="mt-2 font-heading text-2xl font-normal tracking-[-0.01em] text-ink sm:text-[1.7rem]">
              The stuck moment
            </h3>
            <p className="mt-3 text-base leading-7 text-ink-soft">
              {current.stuck}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
              <span className="py-1 font-mono text-[10px] tracking-[0.12em] text-ink-soft uppercase">
                {current.courseTitle}
              </span>
              <span className="mk-num py-1 font-mono text-[10px] tracking-[0.12em] text-ink-soft uppercase">
                Est. {current.creditEstimate} credits
              </span>
            </div>
          </div>

          <div className="min-w-0 border-t border-rule/70 pt-4">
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
                      ? "ml-0 border-l-2 border-saffron/60 bg-accent/60 px-3.5 py-2.5 text-sm leading-6 text-ink sm:ml-6"
                      : "mr-0 border-l border-rule bg-transparent px-3.5 py-2.5 text-sm leading-6 text-ink sm:mr-6"
                  }
                  key={`${current.slug}-${index}`}
                >
                  <span className="mb-1 block font-mono text-[10px] tracking-[0.14em] text-ink-soft uppercase">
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
