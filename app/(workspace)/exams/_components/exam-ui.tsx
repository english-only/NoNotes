"use client";

import type { ReactNode } from "react";

import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p
      className={cn(
        "text-2xs font-medium tracking-eyebrow text-primary uppercase",
        className,
      )}
    >
      {children}
    </p>
  );
}

export function Panel({
  children,
  className,
  as: Tag = "section",
}: {
  children: ReactNode;
  className?: string;
  as?: "section" | "div" | "article";
}) {
  return (
    <Tag
      className={cn(
        "rounded-xl border border-border/70 bg-card/40 transition-[border-color,background-color,box-shadow] duration-(--motion-micro)",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function PanelTitle({
  title,
  hint,
  action,
}: {
  title: string;
  hint?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-3.5">
      <div>
        <h2 className="text-sm font-medium">{title}</h2>
        {hint ? <p className="mt-0.5 text-2xs text-muted-foreground">{hint}</p> : null}
      </div>
      {action}
    </div>
  );
}

export function MarkValue({
  awarded,
  total,
  size = "sm",
}: {
  awarded: number | null;
  total: number;
  size?: "sm" | "lg";
}) {
  return (
    <span
      className={cn(
        "inline-flex items-baseline gap-1 font-mono tabular-nums",
        size === "lg" ? "text-3xl font-semibold" : "text-xs",
      )}
    >
      <span>{awarded === null ? "—" : awarded}</span>
      <span className="text-muted-foreground">/ {total}</span>
    </span>
  );
}

export function EstimateStamp({ compact = false }: { compact?: boolean }) {
  return (
    <Badge
      className={cn(
        "rounded-md border-warning/40 bg-warning/10 font-medium tracking-wide text-warning uppercase",
        compact ? "px-1.5 text-2xs" : "px-2 text-2xs",
      )}
      variant="outline"
    >
      Estimated — not an official HSC mark
    </Badge>
  );
}

export function StatusDot({ state }: { state: "done" | "current" | "todo" | "warning" }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-block size-1.5 rounded-full",
        state === "done"
          ? "bg-success"
          : state === "current"
            ? "bg-primary"
            : state === "warning"
              ? "bg-saffron"
              : "bg-border",
      )}
    />
  );
}

export function EmptyState({
  icon,
  title,
  body,
  actions,
  note,
}: {
  icon: ReactNode;
  title: string;
  body: string;
  actions?: ReactNode;
  note?: string;
}) {
  return (
    <div className="rounded-xl border border-dashed border-border bg-card/25 px-6 py-12 text-center sm:px-10">
      <div className="mx-auto flex size-11 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
        {icon}
      </div>
      <h2 className="mt-4 font-heading text-lg font-semibold tracking-[-0.02em]">{title}</h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">{body}</p>
      {actions ? <div className="mt-6 flex flex-wrap justify-center gap-2">{actions}</div> : null}
      {note ? <p className="mx-auto mt-4 max-w-md text-2xs leading-5 text-muted-foreground/80">{note}</p> : null}
    </div>
  );
}

export function Field({
  label,
  hint,
  htmlFor,
  children,
  className,
}: {
  label: string;
  hint?: string;
  htmlFor: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("space-y-1.5", className)}>
      <label className="text-xs font-medium" htmlFor={htmlFor}>
        {label}
      </label>
      {children}
      {hint ? <p className="text-2xs leading-4 text-muted-foreground">{hint}</p> : null}
    </div>
  );
}
