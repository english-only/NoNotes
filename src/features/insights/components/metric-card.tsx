"use client";

import {
  CalendarClock,
  ChevronDown,
  Clock3,
  Layers,
  Target,
  type LucideIcon,
} from "lucide-react";
import Link from "next/link";

import type { Metric } from "@/features/insights/services/metrics";
import { cn } from "@/utils/cn";
import { BarSeries, HorizontalBars, LineSeries, Ring, StreakStrip } from "./charts";

const GROUP_ICON: Record<Metric["group"], LucideIcon> = {
  Study: Clock3,
  Mastery: Layers,
  Assessment: Target,
  Plan: CalendarClock,
};

function MarkCompare({ metric }: { metric: Metric }) {
  const previous = metric.series[0]?.value ?? null;
  const recent = metric.series[1]?.value ?? null;
  return (
    <div className="flex flex-col gap-3">
      <div className="relative h-10">
        <div className="absolute inset-x-0 top-1/2 h-px bg-border" />
        {[
          { value: previous, label: "Previous 10", tone: "bg-muted-foreground/50" },
          { value: recent, label: "Last 10", tone: "bg-primary" },
        ].map((dot) =>
          dot.value === null ? null : (
            <span
              className="absolute top-1/2 flex -translate-y-1/2 flex-col items-center gap-1"
              key={dot.label}
              style={{ left: `calc(${Math.min(100, Math.max(0, dot.value))}% - 3px)` }}
              title={`${dot.label}: ${Math.round(dot.value)}%`}
            >
              <span className={cn("size-2.5 rounded-full", dot.tone)} />
            </span>
          ),
        )}
      </div>
      <div className="flex justify-between font-mono text-2xs text-muted-foreground tabular-nums">
        <span>Previous 10 · {previous === null ? "—" : `${Math.round(previous)}%`}</span>
        <span>Last 10 · {recent === null ? "—" : `${Math.round(recent)}%`}</span>
      </div>
    </div>
  );
}

function PartsRows({ metric, meter }: { metric: Metric; meter?: boolean }) {
  const rows = metric.series.length ? metric.series : [];
  if (!rows.length) {
    return (
      <p className="text-xs leading-5 text-muted-foreground">
        {metric.parts?.length ? "See the list below." : "Nothing to show yet."}
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-2.5">
      {rows.slice(0, 6).map((row) => (
        <li className="flex items-center gap-3" key={row.key}>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs text-foreground/90">{row.label}</span>
            {row.detail ? (
              <span className="block text-2xs text-muted-foreground">{row.detail}</span>
            ) : null}
          </span>
          {meter ? <Ring label={row.label} size={34} value={row.value} /> : null}
          <span className="w-11 shrink-0 text-right font-mono text-xs tabular-nums">
            {row.value === null ? "—" : `${row.value}%`}
          </span>
        </li>
      ))}
    </ul>
  );
}

function ErrorTrend({ metric }: { metric: Metric }) {
  const first = metric.series[0]?.value ?? null;
  const last = metric.series[1]?.value ?? null;
  const change = first === null || last === null ? null : last - first;
  return (
    <div className="flex items-center gap-4">
      <div className="flex items-end gap-1.5">
        {[first, last].map((value, index) => (
          <span
            className={cn(
              "w-8 rounded-t-[3px]",
              index === 1 ? "bg-saffron" : "bg-chart-1/70",
            )}
            key={index}
            style={{ height: `${Math.max(6, ((value ?? 0) / 100) * 56)}px` }}
            title={index === 0 ? `First 15 days: ${value ?? 0}%` : `Last 15 days: ${value ?? 0}%`}
          />
        ))}
      </div>
      <div className="min-w-0">
        <p className="font-mono text-sm tabular-nums">
          {first ?? 0}% <span className="text-muted-foreground">→</span> {last ?? 0}%
        </p>
        <p className="mt-0.5 text-2xs text-muted-foreground">
          {change === null
            ? "needs both halves"
            : change < 0
              ? `${Math.abs(change)} points fewer, as a share of tags`
              : change > 0
                ? `${change} points more, as a share of tags`
                : "no change, as a share of tags"}
        </p>
      </div>
    </div>
  );
}

function ExamRows({ metric }: { metric: Metric }) {
  if (!metric.parts?.length) {
    return <p className="text-xs text-muted-foreground">No upcoming exams.</p>;
  }
  return (
    <ul className="flex flex-col divide-y divide-border/60">
      {metric.parts.map((part) => (
        <li className="flex items-baseline gap-3 py-2 first:pt-0 last:pb-0" key={part.label}>
          <span className="min-w-0 flex-1">
            <span className="block truncate text-xs font-medium">{part.label}</span>
            <span className="block text-2xs leading-4 text-muted-foreground">{part.detail}</span>
          </span>
          <span className="shrink-0 font-mono text-2xs tabular-nums text-primary">{part.value}</span>
        </li>
      ))}
    </ul>
  );
}

export function MetricVisual({ metric }: { metric: Metric }) {
  if (!metric.enoughData) return null;
  switch (metric.id) {
    case "time-studied":
      return <BarSeries label="Study minutes per day" points={metric.series} unit="min" />;
    case "cards-reviewed":
      return <BarSeries label="Reviews per day" points={metric.series} unit="count" />;
    case "questions-answered":
      return <BarSeries label="Marked answers per day" points={metric.series} unit="count" />;
    case "plan-adherence":
      return <BarSeries label="Plan adherence per day" points={metric.series} unit="%" />;
    case "retention":
      return (
        <LineSeries
          domain={[40, 100]}
          label="Retention by week, target 90 per cent"
          points={metric.series}
          target={90}
        />
      );
    case "mean-mark":
      return <LineSeries domain={[0, 100]} label="Mean mark per day" points={metric.series} />;
    case "mark-trend":
      return <MarkCompare metric={metric} />;
    case "revision-coverage":
    case "syllabus-completion":
      return <PartsRows meter metric={metric} />;
    case "error-mix":
      return <HorizontalBars label="Error mix by kind" points={metric.series} />;
    case "error-trend":
      return <ErrorTrend metric={metric} />;
    case "study-streak":
      return <StreakStrip points={metric.series} />;
    case "exam-readiness":
      return <ExamRows metric={metric} />;
    default:
      return null;
  }
}

export function MetricCard({ metric, position }: { metric: Metric; position: number }) {
  const Icon = GROUP_ICON[metric.group];
  return (
    <article className="group flex flex-col gap-4 rounded-xl border border-border/70 bg-card/40 p-5 transition-[border-color,background-color] duration-(--motion-micro) hover:border-foreground/20">
      <header className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-card text-muted-foreground">
            <Icon aria-hidden="true" className="size-4" />
          </span>
          <div className="min-w-0">
            <h3 className="font-heading text-base font-medium leading-tight">
              <Link
                className="underline-offset-2 outline-none hover:underline focus-visible:underline focus-visible:ring-2 focus-visible:ring-ring/60"
                href={`/insights/${metric.id}`}
              >
                {metric.label}
              </Link>
            </h3>
            <p className="text-2xs tracking-caps uppercase text-muted-foreground">
              {metric.group}
            </p>
          </div>
        </div>
        <span className="font-mono text-2xs tabular-nums text-muted-foreground/70">
          {String(position + 1).padStart(2, "0")}
        </span>
      </header>

      <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
        <span className="font-mono text-3xl leading-none font-medium tracking-[-0.03em] tabular-nums">
          {metric.display}
        </span>
        {metric.note ? (
          <span className="text-2xs text-muted-foreground">{metric.note}</span>
        ) : null}
      </div>

      <p className="text-2xs leading-4 text-muted-foreground">
        <span className="text-foreground/70">{metric.window}</span>
        <span aria-hidden="true"> · </span>
        {metric.denominator}
      </p>

      {metric.enoughData ? (
        <div className="min-h-16">
          <MetricVisual metric={metric} />
        </div>
      ) : (
        <div className="flex min-h-16 flex-col justify-center rounded-lg border border-dashed border-border/80 bg-surface-2/40 px-3.5 py-3">
          <p className="text-xs font-medium text-foreground/80">Not enough data yet</p>
          <p className="mt-0.5 text-2xs leading-4 text-muted-foreground">{metric.empty}</p>
        </div>
      )}

      <details className="group/details mt-auto border-t border-border/60 pt-2.5">
        <summary className="flex cursor-pointer list-none items-center gap-1 text-2xs font-medium text-muted-foreground outline-none transition-colors duration-(--motion-micro) hover:text-foreground focus-visible:text-foreground">
          What is this?
          <ChevronDown
            aria-hidden="true"
            className="size-3 transition-transform duration-(--motion-micro) group-open/details:rotate-180"
          />
        </summary>
        <p className="mt-1.5 text-2xs leading-4 text-muted-foreground">{metric.definition}</p>
        <Link
          className="mk-link mt-1.5 inline-flex text-2xs font-medium text-primary"
          href={`/insights/${metric.id}`}
          aria-label={`History and export for ${metric.label}`}
        >
          History and export
        </Link>
      </details>
    </article>
  );
}
