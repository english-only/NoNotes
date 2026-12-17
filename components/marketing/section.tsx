import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

type SectionProps = {
  id?: string;
  labelledBy?: string;
  tone?: "paper" | "recessed" | "indigo";
  className?: string;
  containerClassName?: string;
  children: ReactNode;
};

export function Section({
  id,
  labelledBy,
  tone = "paper",
  className,
  containerClassName,
  children,
}: SectionProps) {
  return (
    <section
      aria-labelledby={labelledBy}
      className={cn(
        "w-full",
        tone === "paper" && "bg-background",
        tone === "recessed" && "bg-secondary",
        tone === "indigo" && "bg-primary text-paper",
        className,
      )}
      id={id}
    >
      <div
        className={cn(
          "mx-auto w-full max-w-6xl px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24",
          containerClassName,
        )}
      >
        {children}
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

export function SectionIntro({
  id,
  title,
  lede,
  dark = false,
  className,
}: SectionIntroProps) {
  return (
    <div className={cn("max-w-2xl", className)}>
      <h2
        className={cn(
          "font-heading text-3xl font-semibold tracking-[-0.03em] text-balance sm:text-4xl",
          dark ? "text-paper" : "text-ink",
        )}
        id={id}
      >
        {title}
      </h2>
      {lede ? (
        <p
          className={cn(
            "mt-4 text-lg leading-8",
            dark ? "text-accent" : "text-ink-soft",
          )}
        >
          {lede}
        </p>
      ) : null}
    </div>
  );
}
