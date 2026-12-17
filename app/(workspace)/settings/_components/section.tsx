"use client";

import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/utils";

/** Shared chrome for the settings ledger. One heading level, one rhythm. */
export function SettingsSection({
  id,
  index,
  title,
  description,
  children,
  className,
}: {
  id: string;
  index: string;
  title: string;
  description: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      aria-labelledby={`${id}-heading`}
      className={cn(
        "scroll-mt-24 border-t border-border/60 pt-8 first:border-t-0 first:pt-0",
        className,
      )}
      id={id}
    >
      <div className="flex items-baseline gap-3">
        <span
          aria-hidden="true"
          className="shrink-0 font-mono text-2xs tracking-caps text-muted-foreground tabular-nums"
        >
          {index}
        </span>
        <div className="min-w-0">
          <h2
            className="font-heading text-xl font-semibold tracking-[-0.02em] text-foreground"
            id={`${id}-heading`}
          >
            {title}
          </h2>
          <p className="mt-1 max-w-xl text-sm leading-6 text-muted-foreground">
            {description}
          </p>
        </div>
      </div>
      <div className="mt-5 flex flex-col gap-3">{children}</div>
    </section>
  );
}

export function Panel({
  children,
  className,
  as: Tag = "div",
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "form" | "article";
}) {
  return (
    <Tag
      className={cn(
        "rounded-xl border border-border/70 bg-card/40 p-4 sm:p-5",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function Row({
  label,
  hint,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 border-b border-border/50 py-4 last:border-0 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0 max-w-sm">
        {htmlFor ? (
          <label className="text-sm font-medium text-foreground" htmlFor={htmlFor}>
            {label}
          </label>
        ) : (
          <p className="text-sm font-medium text-foreground">{label}</p>
        )}
        {hint ? (
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{hint}</p>
        ) : null}
      </div>
      <div className="flex min-w-0 shrink-0 flex-wrap items-center gap-2">
        {children}
      </div>
    </div>
  );
}

export function StatusPill({
  tone = "neutral",
  children,
}: {
  tone?: "neutral" | "ready" | "warning";
  children: ReactNode;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-2xs font-medium",
        tone === "ready" &&
          "border-success/40 bg-success/10 text-success",
        tone === "warning" &&
          "border-warning/40 bg-warning/10 text-warning",
        tone === "neutral" &&
          "border-border/70 bg-surface-2 text-muted-foreground",
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 rounded-full",
          tone === "ready" && "bg-success",
          tone === "warning" && "bg-warning",
          tone === "neutral" && "bg-muted-foreground/60",
        )}
      />
      {children}
    </span>
  );
}

export type Option<T extends string> = {
  value: T;
  label: string;
  hint?: string;
  icon?: LucideIcon;
};

/** A native radio group, styled as a segmented sheet. */
export function OptionGroup<T extends string>({
  legend,
  name,
  value,
  options,
  onChange,
  columns = 3,
  hideLegend = false,
}: {
  legend: string;
  name: string;
  value: T;
  options: ReadonlyArray<Option<T>>;
  onChange: (value: T) => void;
  columns?: 2 | 3 | 4;
  hideLegend?: boolean;
}) {
  return (
    <fieldset className="min-w-0">
      <legend className={hideLegend ? "sr-only" : "text-sm font-medium text-foreground"}>
        {legend}
      </legend>
      <div
        className={cn(
          "mt-2 grid gap-2",
          columns === 2 && "grid-cols-2",
          columns === 3 && "grid-cols-3",
          columns === 4 && "grid-cols-2 sm:grid-cols-4",
        )}
      >
        {options.map((option) => {
          const Icon = option.icon;
          return (
            <label
              className="relative flex min-h-11 cursor-pointer flex-col justify-center gap-0.5 rounded-lg border border-border/70 bg-background/60 px-2.5 py-2 text-left transition-[border-color,background-color,box-shadow] duration-(--motion-micro) hover:border-foreground/25 has-[:checked]:border-primary has-[:checked]:bg-primary/5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/60"
              key={option.value}
            >
              <input
                checked={value === option.value}
                className="sr-only"
                name={name}
                onChange={() => onChange(option.value)}
                type="radio"
                value={option.value}
              />
              <span className="flex items-center gap-1.5">
                {Icon ? (
                  <Icon aria-hidden="true" className="size-3.5 text-muted-foreground" />
                ) : null}
                <span className="text-xs font-medium text-foreground">
                  {option.label}
                </span>
              </span>
              {option.hint ? (
                <span className="text-2xs leading-4 text-muted-foreground">
                  {option.hint}
                </span>
              ) : null}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function InlineNote({
  tone = "info",
  children,
}: {
  tone?: "info" | "warning";
  children: ReactNode;
}) {
  return (
    <p
      className={cn(
        "rounded-lg border px-3 py-2 text-xs leading-5",
        tone === "warning"
          ? "border-warning/40 bg-warning/10 text-foreground"
          : "border-border/70 bg-surface-2 text-muted-foreground",
      )}
      role={tone === "warning" ? "note" : undefined}
    >
      {children}
    </p>
  );
}

export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const power = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** power;
  return `${value.toFixed(value >= 10 || power === 0 ? 0 : 1)} ${units[power]}`;
}
