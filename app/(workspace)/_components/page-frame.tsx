import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

/** Shared page chrome for the nine areas. Route files stay thin. */
export function PageFrame({
  children,
  wide = false,
}: {
  children: ReactNode;
  wide?: boolean;
}) {
  return (
    <div
      className={cn(
        "mx-auto flex w-full flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12",
        wide ? "max-w-7xl" : "max-w-6xl"
      )}
    >
      {children}
    </div>
  );
}

export function PageHeader({
  area,
  title,
  description,
}: {
  area: string;
  title: string;
  description: string;
}) {
  return (
    <header className="max-w-2xl">
      <p className="text-xs font-medium tracking-eyebrow text-primary uppercase">
        {area}
      </p>
      <h1 className="mt-2 font-heading text-2xl font-semibold tracking-[-0.03em] text-foreground sm:text-3xl">
        {title}
      </h1>
      <p className="mt-2 text-sm leading-6 text-muted-foreground">
        {description}
      </p>
    </header>
  );
}

/** Marks content that is a layout preview, not learner data. */
export function SampleBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-saffron/40 bg-saffron/10 px-2.5 py-0.5 text-2xs font-medium text-saffron-ink",
        className
      )}
    >
      Sample layout
    </span>
  );
}

export function EmptyPanel({
  icon: Icon,
  title,
  description,
  note,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  note?: string;
  action?: ReactNode;
}) {
  return (
    <section className="rounded-xl border border-border/70 bg-card/40 px-6 py-10 text-center sm:px-10 sm:py-14">
      <div className="mx-auto flex size-11 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
        <Icon aria-hidden="true" className="size-5" />
      </div>
      <h2 className="mt-5 font-heading text-lg font-semibold tracking-[-0.02em]">
        {title}
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
        {description}
      </p>
      {note ? (
        <p className="mx-auto mt-3 max-w-md text-xs leading-5 text-muted-foreground/80">
          {note}
        </p>
      ) : null}
      {action ? <div className="mt-6 flex justify-center">{action}</div> : null}
    </section>
  );
}
