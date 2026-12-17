"use client";

import { AlertTriangle, Check, Loader2 } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";
import { ESTIMATE_LABEL } from "@/lib/practice/marking";

/** Small typographic helpers shared by every Practice screen. */

export function Eyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("text-2xs font-medium tracking-eyebrow text-primary uppercase", className)}>
      {children}
    </p>
  );
}

export function Panel({
  children,
  className,
  as: Tag = "section",
  ...props
}: React.ComponentProps<"section"> & {
  children?: ReactNode;
  as?: "section" | "div" | "article";
}) {
  const Component = Tag as React.ElementType;
  return (
    <Component className={cn("rounded-xl border border-border/70 bg-card/40", className)} {...props}>
      {children}
    </Component>
  );
}

export function PanelHeader({
  title,
  detail,
  action,
}: {
  title: ReactNode;
  detail?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-3">
      <div className="min-w-0">
        <h2 className="text-sm font-medium">{title}</h2>
        {detail ? <p className="mt-0.5 text-xs text-muted-foreground">{detail}</p> : null}
      </div>
      {action}
    </div>
  );
}

/** The estimate label, at the top of a result and beside a number. */
export function EstimateNote({ compact = false }: { compact?: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border border-warning/40 bg-warning/10 font-medium text-warning",
        compact ? "px-2 py-0.5 text-2xs" : "px-2.5 py-1 text-xs",
      )}
    >
      <AlertTriangle aria-hidden="true" className={compact ? "size-3" : "size-3.5"} />
      {compact ? "Estimate" : ESTIMATE_LABEL}
    </span>
  );
}

export function MarkBadge({
  awarded,
  total,
  estimate = false,
  size = "md",
}: {
  awarded: number | null;
  total: number;
  estimate?: boolean;
  size?: "sm" | "md" | "lg";
}) {
  return (
    <span className="inline-flex flex-wrap items-baseline gap-2">
      <span
        className={cn(
          "font-mono font-medium tabular-nums text-foreground",
          size === "lg" && "text-4xl tracking-[-0.04em]",
          size === "md" && "text-2xl tracking-[-0.03em]",
          size === "sm" && "text-sm",
        )}
      >
        {awarded === null ? "—" : awarded}
        <span className="text-muted-foreground"> / {total}</span>
      </span>
      {estimate ? <EstimateNote compact /> : null}
    </span>
  );
}

export function Meter({
  value,
  total,
  label,
  tone = "primary",
}: {
  value: number;
  total: number;
  label: string;
  tone?: "primary" | "success" | "warning";
}) {
  const percent = total > 0 ? Math.min(100, Math.max(0, Math.round((value / total) * 100))) : 0;
  return (
    <div
      aria-label={label}
      aria-valuemax={total}
      aria-valuemin={0}
      aria-valuenow={value}
      className="h-1.5 w-full overflow-hidden rounded-full bg-border/60"
      role="progressbar"
    >
      <div
        className={cn(
          "h-full rounded-full transition-[width] duration-(--motion-medium) ease-(--ease-out-quart)",
          tone === "primary" && "bg-primary",
          tone === "success" && "bg-success",
          tone === "warning" && "bg-warning",
        )}
        style={{ width: `${percent}%` }}
      />
    </div>
  );
}

export function FieldLabel({
  htmlFor,
  children,
  hint,
}: {
  htmlFor: string;
  children: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <div className="flex items-baseline justify-between gap-2">
      <label className="text-xs font-medium text-foreground" htmlFor={htmlFor}>
        {children}
      </label>
      {hint ? <span className="text-2xs text-muted-foreground">{hint}</span> : null}
    </div>
  );
}

export function Select({
  className,
  children,
  ...props
}: React.ComponentProps<"select">) {
  return (
    <select
      className={cn(
        "h-8 w-full min-w-0 rounded-lg border border-input bg-transparent px-2 text-sm text-foreground outline-none transition-colors duration-(--motion-micro) focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50 dark:bg-input/30",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
}

export function StatusLine({
  state,
  children,
}: {
  state: "working" | "ok" | "error";
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        "flex items-center gap-2 text-xs",
        state === "error" ? "text-destructive" : "text-muted-foreground",
      )}
      role={state === "error" ? "alert" : "status"}
    >
      {state === "working" ? (
        <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
      ) : state === "ok" ? (
        <Check aria-hidden="true" className="size-3.5 text-success" />
      ) : (
        <AlertTriangle aria-hidden="true" className="size-3.5" />
      )}
      {children}
    </p>
  );
}

export function duration(seconds: number): string {
  const whole = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(whole / 60);
  const rest = whole % 60;
  return `${minutes}:${String(rest).padStart(2, "0")}`;
}

/** A four-step progress bar with the stage named beside it. */
export function StageProgress({ percent, label }: { percent: number; label: string }) {
  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between gap-3 text-xs">
        <span className="text-foreground">{label}</span>
        <span className="font-mono text-2xs text-muted-foreground tabular-nums">{percent}%</span>
      </div>
      <Meter label={label} total={100} value={percent} />
    </div>
  );
}
