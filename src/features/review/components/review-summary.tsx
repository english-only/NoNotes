"use client";

import Link from "next/link";
import { ArrowLeft, ArrowRight, Check, RotateCcw } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import { formatMinutes } from "@/utils/dates";
import { cn } from "@/utils/cn";
import type { SessionSummary } from "@/features/review/services/session";

const ROWS = [
  { key: "again", label: "Again", className: "bg-destructive" },
  { key: "hard", label: "Hard", className: "bg-warning" },
  { key: "good", label: "Good", className: "bg-primary" },
  { key: "easy", label: "Easy", className: "bg-success" },
] as const;

export function ReviewSummaryPanel({
  summary,
  origin,
  originLabel,
  hours,
  onContinue,
}: {
  summary: SessionSummary;
  origin: string;
  originLabel: string;
  hours: string;
  onContinue: () => void;
}) {
  const max = Math.max(1, summary.again, summary.hard, summary.good, summary.easy);
  const finished = summary.remaining === 0;
  const empty = summary.reviewed === 0;

  return (
    <div className="mx-auto w-full max-w-3xl px-4 py-8 sm:px-6 sm:py-10">
      <div className="rounded-xl border border-border/70 bg-card/70 p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-medium tracking-eyebrow text-primary uppercase">
              {finished ? "Session complete" : "Session paused"}
            </p>
            <h1 className="mt-2 font-heading text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
              {empty
                ? "Nothing graded yet."
                : finished
                  ? "That is the queue cleared for now."
                  : "Every rating so far is saved."}
            </h1>
          </div>
          <span
            aria-hidden="true"
            className={cn(
              "flex size-10 shrink-0 items-center justify-center rounded-full border",
              finished
                ? "border-success/30 bg-success/10 text-success"
                : "border-saffron/30 bg-saffron/10 text-saffron-ink",
            )}
          >
            {finished ? <Check className="size-5" /> : <RotateCcw className="size-5" />}
          </span>
        </div>

        <p className="mt-3 max-w-xl text-sm leading-6 text-muted-foreground">
          {finished
            ? summary.reviewed === 0
              ? "You left before the first card. The queue is still here when you come back."
              : "The scheduler has moved each card to its next date. Come back when the next batch is due."
            : `${summary.remaining} card${summary.remaining === 1 ? "" : "s"} stayed in the queue. They are not lost; continue when you are ready.`}
        </p>

        <dl className="mt-6 grid grid-cols-3 gap-3">
          <div className="rounded-lg border border-border/60 bg-background/50 px-3 py-2.5">
            <dt className="text-2xs text-muted-foreground">Reviewed</dt>
            <dd className="mt-0.5 font-mono text-xl font-medium tabular-nums">
              {summary.reviewed}
            </dd>
          </div>
          <div className="rounded-lg border border-border/60 bg-background/50 px-3 py-2.5">
            <dt className="text-2xs text-muted-foreground">Retention</dt>
            <dd className="mt-0.5 font-mono text-xl font-medium tabular-nums">
              {summary.reviewed === 0 ? "—" : `${Math.round(summary.retention * 100)}%`}
            </dd>
          </div>
          <div className="rounded-lg border border-border/60 bg-background/50 px-3 py-2.5">
            <dt className="text-2xs text-muted-foreground">Time on task</dt>
            <dd className="mt-0.5 font-mono text-xl font-medium tabular-nums">
              {summary.reviewed === 0 ? "—" : formatMinutes(summary.minutes)}
            </dd>
          </div>
        </dl>

        <div className="mt-6">
          <h2 className="text-sm font-medium">How the grades fell</h2>
          {summary.reviewed === 0 ? (
            <p className="mt-2 text-sm text-muted-foreground">
              Rate at least one card to see the distribution.
            </p>
          ) : (
            <ul className="mt-3 space-y-2.5">
              {ROWS.map((row) => {
                const count = summary[row.key];
                return (
                  <li className="flex items-center gap-3" key={row.key}>
                    <span className="w-14 text-xs text-muted-foreground">{row.label}</span>
                    <span className="h-2 min-w-0 flex-1 overflow-hidden rounded-full bg-muted">
                      <span
                        className={cn("block h-full rounded-full", row.className)}
                        style={{ width: `${(count / max) * 100}%` }}
                      />
                    </span>
                    <span className="w-6 text-right font-mono text-xs tabular-nums">
                      {count}
                    </span>
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <p className="mt-6 text-xs leading-5 text-muted-foreground">
          {summary.remaining > 0
            ? "The first card still in the queue is ready now."
            : (
              <>
                The next card is due{" "}
                <span className="font-mono tabular-nums">{hours}</span>.
              </>
            )}{" "}
          Retention counts Good and Easy, as the definition says.
        </p>

        <div className="mt-7 flex flex-col-reverse gap-2 border-t border-border/60 pt-5 sm:flex-row sm:items-center sm:justify-between">
          <Link className={buttonVariants({ variant: "outline" })} href={origin}>
            <ArrowLeft aria-hidden="true" />
            {originLabel}
          </Link>
          {summary.remaining > 0 ? (
            <button className={buttonVariants()} onClick={onContinue} type="button">
              Continue reviewing
              <ArrowRight aria-hidden="true" />
            </button>
          ) : (
            <Link className={buttonVariants({ variant: "secondary" })} href="/insights">
              See the evidence
              <ArrowRight aria-hidden="true" />
            </Link>
          )}
        </div>
      </div>
    </div>
  );
}
