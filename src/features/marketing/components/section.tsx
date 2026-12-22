import type { ReactNode } from "react";

import { cn } from "@/utils/cn";

type SectionProps = {
  id?: string;
  labelledBy?: string;
  numeral?: string;
  margin?: ReactNode;
  tone?: "paper" | "recessed" | "indigo";
  className?: string;
  containerClassName?: string;
  contentClassName?: string;
  children: ReactNode;
};

/**
 * A folio section: a hairline rule, a folio number in the margin, one measured
 * column of text, and an optional marginal note that carries the secondary
 * layer. No fade-up, no card, no surface — the rule and the number do the work.
 */
export function Section({
  id,
  labelledBy,
  numeral,
  margin,
  tone = "paper",
  className,
  containerClassName,
  contentClassName,
  children,
}: SectionProps) {
  return (
    <section
      aria-labelledby={labelledBy}
      className={cn(
        "w-full border-t",
        tone === "paper" && "border-rule/70 bg-background",
        tone === "recessed" && "border-rule/70 bg-secondary/40",
        tone === "indigo" && "border-transparent bg-primary text-paper",
        className,
      )}
      id={id}
    >
      <div className="mx-auto w-full max-w-6xl px-4 sm:px-6 lg:px-8">
        <div
          data-folio-grid=""
          className={cn(
            "grid gap-x-10 gap-y-6 py-14 sm:py-16 lg:grid-cols-[3.5rem_minmax(0,1fr)_15rem] lg:py-20",
            containerClassName,
          )}
        >
          <div
            aria-hidden="true"
            className={cn(
              "hidden font-mono text-2xs tabular-nums lg:block",
              tone === "indigo" ? "text-paper/55" : "text-saffron-ink/80",
            )}
          >
            {numeral}
          </div>

          <div className={cn("min-w-0 max-w-[62ch]", contentClassName)}>{children}</div>

          {margin ? (
            <aside
              className={cn(
                "min-w-0 lg:border-l lg:pl-5",
                tone === "indigo" ? "lg:border-paper/20" : "lg:border-rule/70",
              )}
            >
              {margin}
            </aside>
          ) : null}
        </div>
      </div>
    </section>
  );
}

type SectionIntroProps = {
  id: string;
  title: string;
  lede?: string;
  dark?: boolean;
  className?: string;
};

export function SectionIntro({ id, title, lede, dark = false, className }: SectionIntroProps) {
  return (
    <div className={className}>
      <h2
        className={cn(
          "font-heading text-[1.9rem] leading-[1.15] font-normal tracking-[-0.01em] text-balance sm:text-[2.35rem]",
          dark ? "text-paper" : "text-ink",
        )}
        id={id}
      >
        {title}
      </h2>
      {lede ? (
        <p
          className={cn(
            "mt-3 text-[1.0625rem] leading-8",
            dark ? "text-paper/80" : "text-ink-soft",
          )}
        >
          {lede}
        </p>
      ) : null}
    </div>
  );
}

/** A short labelled fact for the margin: the secondary layer of the folio. */
export function MarginNote({
  term,
  children,
  dark = false,
}: {
  term: string;
  children: ReactNode;
  dark?: boolean;
}) {
  return (
    <div className="border-b border-rule/60 py-2.5 last:border-b-0">
      <dt
        className={cn(
          "font-mono text-[10px] tracking-[0.14em] uppercase",
          dark ? "text-paper/55" : "text-ink-soft/80",
        )}
      >
        {term}
      </dt>
      <dd className={cn("mt-1 text-[13px] leading-5", dark ? "text-paper/85" : "text-ink-soft")}>
        {children}
      </dd>
    </div>
  );
}
