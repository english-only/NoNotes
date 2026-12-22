"use client";

import type { ReactNode } from "react";
import { BookOpen, FileText, PencilLine, RotateCcw } from "lucide-react";

import type { PlanBlockKind } from "@/lib/database/manan/schema";
import { cn } from "@/utils/cn";

export const KIND_LABEL: Record<PlanBlockKind, string> = {
  review: "Review",
  paper: "Paper",
  study: "Study",
  practice: "Practice",
};

export function KindIcon({
  kind,
  className,
}: {
  kind: PlanBlockKind;
  className?: string;
}) {
  const Icon =
    kind === "review"
      ? RotateCcw
      : kind === "paper"
        ? FileText
        : kind === "practice"
          ? PencilLine
          : BookOpen;
  return <Icon aria-hidden="true" className={cn("size-3.5", className)} />;
}

export function Section({
  step,
  title,
  description,
  action,
  children,
  className,
}: {
  step?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cn(
        "rounded-xl border border-border/70 bg-card/40 p-4 sm:p-5",
        className,
      )}
    >
      <header className="flex items-start justify-between gap-3 border-b border-border/60 pb-3">
        <div className="min-w-0">
          <p className="flex items-center gap-2 text-2xs font-medium tracking-eyebrow text-muted-foreground uppercase">
            {step ? (
              <span className="font-mono tracking-normal text-primary">{step}</span>
            ) : null}
            <span>{title}</span>
          </p>
          {description ? (
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {description}
            </p>
          ) : null}
        </div>
        {action ? <div className="shrink-0">{action}</div> : null}
      </header>
      <div className="pt-4">{children}</div>
    </section>
  );
}

export function Stat({
  label,
  value,
  detail,
  accent = false,
}: {
  label: string;
  value: ReactNode;
  detail?: string;
  accent?: boolean;
}) {
  return (
    <div className="bg-card/70 px-4 py-3.5">
      <dt className="text-2xs text-muted-foreground">{label}</dt>
      <dd
        className={cn(
          "mt-1 font-mono text-2xl leading-none tabular-nums",
          accent ? "text-primary" : "text-foreground",
        )}
      >
        {value}
        {detail ? (
          <span className="mt-1.5 block truncate font-sans text-2xs text-muted-foreground">
            {detail}
          </span>
        ) : null}
      </dd>
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <label className="text-xs font-medium" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint ? <p className="text-2xs leading-4 text-muted-foreground">{hint}</p> : null}
    </div>
  );
}

export const selectClassName =
  "h-8 w-full rounded-lg border border-input bg-transparent px-2.5 text-base outline-none transition-colors duration-(--motion-micro) focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 md:text-sm dark:bg-input/30";

export function EmptyLine({
  children,
  action,
}: {
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-lg border border-dashed border-border/80 px-4 py-6 text-center">
      <p className="max-w-sm text-xs leading-5 text-muted-foreground">{children}</p>
      {action}
    </div>
  );
}
