"use client";

import { liveQuery } from "dexie";
import { ArrowLeft, Download, RefreshCw, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { PageFrame } from "@/app/(workspace)/_components/page-frame";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/manan/toast";
import { getMananDatabase } from "@/lib/db/manan/client";
import { dateKey, formatTime } from "@/lib/dates";
import {
  checkMetricIntegrity,
  findMetricMeta,
  ownBaseline,
  seriesValueLabel,
} from "@/lib/insights/detail";
import { loadInsightData } from "@/lib/insights/load";
import {
  buildMetrics,
  type InsightData,
  type InsightPeriod,
  type Metric,
} from "@/lib/insights/metrics";
import { cn } from "@/lib/utils";
import { MetricChart } from "./metric-chart";

const PERIODS: Array<{ value: InsightPeriod; label: string }> = [
  { value: 7, label: "7 days" },
  { value: 30, label: "30 days" },
  { value: 90, label: "90 days" },
  { value: "all", label: "All" },
];

function parsePeriod(raw: string | null): InsightPeriod {
  if (raw === "7") return 7;
  if (raw === "90") return 90;
  if (raw === "all") return "all";
  return 30;
}

function downloadJson(payload: unknown, filename: string) {
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noreferrer";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function DetailLoading({ label }: { label: string }) {
  return (
    <div aria-busy="true" aria-label={`Loading ${label}`} className="flex flex-col gap-4" role="status">
      <Skeleton className="h-24 rounded-xl" />
      <Skeleton className="h-64 rounded-xl" />
      <Skeleton className="h-48 rounded-xl" />
    </div>
  );
}

function MetricTable({ metric }: { metric: Metric }) {
  const hasParts = Boolean(metric.parts?.length);
  const hasSeries = metric.series.length > 0;
  if (!hasSeries && !hasParts) {
    return (
      <p className="text-sm text-muted-foreground">
        No recorded rows for this metric in the current window.
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-4">
      {hasSeries ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-64 border-collapse text-left text-xs">
            <caption className="pb-2 text-left text-2xs text-muted-foreground">
              {metric.label}: recorded values in the current window
            </caption>
            <thead>
              <tr className="border-b border-border/70 text-2xs tracking-caps uppercase text-muted-foreground">
                <th className="py-2 pr-3 font-medium" scope="col">
                  Period
                </th>
                <th className="py-2 pr-3 text-right font-medium" scope="col">
                  Recorded value
                </th>
                <th className="py-2 font-medium" scope="col">
                  Note
                </th>
              </tr>
            </thead>
            <tbody>
              {metric.series.map((point) => (
                <tr className="border-b border-border/40 last:border-0" key={point.key}>
                  <th className="py-2 pr-3 font-normal text-foreground" scope="row">
                    {point.label}
                  </th>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums">
                    {seriesValueLabel(metric.id, point)}
                  </td>
                  <td className="py-2 text-muted-foreground">{point.detail ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}

      {hasParts ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-64 border-collapse text-left text-xs">
            <caption className="pb-2 text-left text-2xs text-muted-foreground">
              {metric.label}: breakdown
            </caption>
            <thead>
              <tr className="border-b border-border/70 text-2xs tracking-caps uppercase text-muted-foreground">
                <th className="py-2 pr-3 font-medium" scope="col">
                  Item
                </th>
                <th className="py-2 pr-3 text-right font-medium" scope="col">
                  Recorded value
                </th>
                <th className="py-2 font-medium" scope="col">
                  Detail
                </th>
              </tr>
            </thead>
            <tbody>
              {metric.parts?.map((part) => (
                <tr className="border-b border-border/40 last:border-0" key={part.label}>
                  <th className="py-2 pr-3 font-normal text-foreground" scope="row">
                    {part.label}
                  </th>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums">{part.value}</td>
                  <td className="py-2 text-muted-foreground">{part.detail ?? "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : null}
    </div>
  );
}

export function MetricDetail({ metricId }: { metricId: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const toast = useToast();
  const period = parsePeriod(searchParams.get("period"));
  const courseFilter = searchParams.get("course");
  const meta = findMetricMeta(metricId);

  const [anchor, setAnchor] = useState(() => Date.now());
  const [data, setData] = useState<InsightData | null>(null);
  const [loadedKey, setLoadedKey] = useState<string | null>(null);
  const [failure, setFailure] = useState<{ key: string; message: string } | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [asOf, setAsOf] = useState<number | null>(null);

  const queryKey = `${courseFilter ?? "all"}:${anchor}:${reloadKey}`;
  const loading = loadedKey !== queryKey;
  const error = failure?.key === queryKey ? failure.message : null;

  useEffect(() => {
    const subscription = liveQuery(() =>
      loadInsightData({ courseId: courseFilter, now: anchor }),
    ).subscribe({
      next: (value) => {
        setData(value);
        setAsOf(Date.now());
        setLoadedKey(queryKey);
        setFailure(null);
      },
      error: () => {
        setFailure({
          key: queryKey,
          message: "Insights could not read your records. Your data is still on this device.",
        });
      },
    });
    return () => subscription.unsubscribe();
  }, [courseFilter, anchor, queryKey]);

  const metrics = useMemo(
    () => (data ? buildMetrics(data, period) : []),
    [data, period],
  );
  const metric = metrics.find((item) => item.id === metricId);
  const integrityError = data && !loading ? checkMetricIntegrity(metric, metricId) : null;
  const courses = data?.courses ?? [];

  const setParam = (key: string, value: string | null) => {
    const params = new URLSearchParams(searchParams.toString());
    if (value === null || value === "") params.delete(key);
    else params.set(key, value);
    router.replace(`${pathname}${params.size ? `?${params.toString()}` : ""}`, {
      scroll: false,
    });
  };

  const refresh = () => {
    getMananDatabase();
    setAnchor(Date.now());
    setReloadKey((value) => value + 1);
  };

  const exportMetric = () => {
    if (!metric) return;
    const payload = {
      format: "manan-metric-export",
      exportedAt: Date.now(),
      metricId: metric.id,
      label: metric.label,
      number: metric.number,
      group: metric.group,
      definition: metric.definition,
      window: metric.window,
      denominator: metric.denominator,
      display: metric.display,
      enoughData: metric.enoughData,
      period,
      courseId: courseFilter,
      series: metric.series,
      parts: metric.parts ?? [],
    };
    downloadJson(payload, `manan-${metric.id}-${dateKey()}.json`);
    toast.push({
      title: `${metric.label} exported`,
      description: "One JSON file with this metric's recorded rows and definition.",
      tone: "success",
    });
  };

  if (!meta) {
    return (
      <PageFrame wide>
        <section
          className="flex flex-col items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-5"
          role="alert"
        >
          <div className="flex items-center gap-2 text-destructive">
            <TriangleAlert aria-hidden="true" className="size-4" />
            <h1 className="text-sm font-medium">This number could not be checked</h1>
          </div>
          <p className="text-sm text-muted-foreground">
            This metric is not in the published list of thirteen.
          </p>
          <Link className="text-sm text-primary underline-offset-2 hover:underline" href="/insights">
            Back to Insights
          </Link>
        </section>
      </PageFrame>
    );
  }

  return (
    <PageFrame wide>
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <Link
            className="inline-flex items-center gap-1.5 text-xs font-medium text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
            href="/insights"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            All Insights
          </Link>
          <p className="mt-4 text-xs font-medium tracking-eyebrow text-primary uppercase">
            {meta.group} · Metric {String(meta.number).padStart(2, "0")}
          </p>
          <h1 className="mt-2 font-heading text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
            {meta.label}
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">{meta.definition}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="detail-course">
            Filter by course
          </label>
          <select
            className="h-8 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            id="detail-course"
            onChange={(event) => setParam("course", event.target.value || null)}
            value={courseFilter ?? ""}
          >
            <option value="">All courses</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
          <div
            aria-label="Period"
            className="inline-flex rounded-lg border border-border/80 bg-card/50 p-0.5"
            role="group"
          >
            {PERIODS.map((option) => (
              <button
                aria-pressed={period === option.value}
                className={cn(
                  "h-7 rounded-md px-2.5 text-xs font-medium transition-[color,background-color,box-shadow] duration-(--motion-micro) outline-none focus-visible:ring-2 focus-visible:ring-ring/60",
                  period === option.value
                    ? "bg-primary/10 text-primary shadow-[inset_0_0_0_1px_color-mix(in_oklab,var(--primary)_30%,transparent)]"
                    : "text-muted-foreground hover:text-foreground",
                )}
                key={option.label}
                onClick={() => setParam("period", option.value === 30 ? null : String(option.value))}
                type="button"
              >
                {option.label}
              </button>
            ))}
          </div>
          <Button
            aria-label="Refresh this metric"
            onClick={refresh}
            size="icon-sm"
            title="Refresh"
            type="button"
            variant="outline"
          >
            <RefreshCw aria-hidden="true" />
          </Button>
        </div>
      </header>

      {loading && !data ? <DetailLoading label={meta.label} /> : null}

      {error || integrityError ? (
        <section
          className="flex flex-col items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-5"
          role="alert"
        >
          <div className="flex items-center gap-2 text-destructive">
            <TriangleAlert aria-hidden="true" className="size-4" />
            <h2 className="text-sm font-medium">This number could not be checked</h2>
          </div>
          <p className="text-sm text-muted-foreground">{error ?? integrityError}</p>
          <Button onClick={refresh} size="sm" type="button" variant="outline">
            Try again
          </Button>
        </section>
      ) : null}

      {!error && !integrityError && metric ? (
        <>
          <section className="rounded-xl border border-border/70 bg-card/40 p-5 sm:p-6">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <p className="text-2xs tracking-eyebrow text-muted-foreground uppercase">
                  {meta.label}
                </p>
                <p className="mt-1 font-mono text-4xl leading-none font-medium tracking-[-0.03em] tabular-nums">
                  {metric.display}
                </p>
                {metric.note ? (
                  <p className="mt-2 text-xs text-muted-foreground">{metric.note}</p>
                ) : null}
              </div>
              <Button onClick={exportMetric} type="button" variant="outline">
                <Download aria-hidden="true" />
                Export this metric
              </Button>
            </div>
            <dl className="mt-5 grid gap-3 border-t border-border/60 pt-4 sm:grid-cols-2">
              <div>
                <dt className="text-2xs tracking-caps uppercase text-muted-foreground">Window</dt>
                <dd className="mt-0.5 text-sm text-foreground">{metric.window}</dd>
              </div>
              <div>
                <dt className="text-2xs tracking-caps uppercase text-muted-foreground">
                  Denominator
                </dt>
                <dd className="mt-0.5 text-sm text-foreground">{metric.denominator}</dd>
              </div>
            </dl>
          </section>

          {metric.enoughData ? (
            <section className="rounded-xl border border-border/70 bg-card/40 p-5 sm:p-6">
              <h2 className="font-heading text-lg font-medium tracking-[-0.02em]">Chart</h2>
              <p className="mt-1 text-xs text-muted-foreground">
                Recorded values in this window. The table below carries the same numbers.
              </p>
              <div className="mt-4">
                <MetricChart label={meta.label} metric={metric} />
              </div>
            </section>
          ) : (
            <section className="flex flex-col gap-2 rounded-xl border border-dashed border-border/80 bg-surface-2/40 p-5 sm:p-6">
              <h2 className="font-heading text-lg font-medium tracking-[-0.02em]">
                Not enough data yet
              </h2>
              <p className="max-w-xl text-sm leading-6 text-muted-foreground">{metric.empty}</p>
              <p className="text-2xs leading-5 text-muted-foreground">
                No chart is drawn from a thin sample. The definition, window and denominator
                above stay visible.
              </p>
            </section>
          )}

          <section className="rounded-xl border border-border/70 bg-card/40 p-5 sm:p-6">
            <h2 className="font-heading text-lg font-medium tracking-[-0.02em]">
              Your own earlier baseline
            </h2>
            {(() => {
              const baseline = metric.enoughData ? ownBaseline(metric) : null;
              if (!baseline) {
                return (
                  <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
                    {metric.enoughData
                      ? "No earlier recorded point to compare yet. Comparison is only ever against your own earlier work."
                      : "A baseline appears once there is enough recorded data. Comparison is only ever against your own earlier work."}
                  </p>
                );
              }
              return (
                <div className="mt-3 flex flex-wrap items-center gap-x-6 gap-y-2">
                  <div>
                    <p className="text-2xs tracking-caps uppercase text-muted-foreground">
                      Earlier · {baseline.earlier.label}
                    </p>
                    <p className="mt-0.5 font-mono text-xl tabular-nums">
                      {seriesValueLabel(metric.id, baseline.earlier)}
                    </p>
                  </div>
                  <span aria-hidden="true" className="text-muted-foreground">
                    →
                  </span>
                  <div>
                    <p className="text-2xs tracking-caps uppercase text-muted-foreground">
                      Latest · {baseline.latest.label}
                    </p>
                    <p className="mt-0.5 font-mono text-xl tabular-nums">
                      {seriesValueLabel(metric.id, baseline.latest)}
                    </p>
                  </div>
                </div>
              );
            })()}
            <p className="mt-3 text-2xs leading-5 text-muted-foreground">
              Compared only with your own earlier records. Never with other students and never
              with a target you did not set.
            </p>
          </section>

          <section className="rounded-xl border border-border/70 bg-card/40 p-5 sm:p-6">
            <h2 className="font-heading text-lg font-medium tracking-[-0.02em]">
              History and table
            </h2>
            <div className="mt-4">
              <MetricTable metric={metric} />
            </div>
          </section>

          <footer className="flex flex-col gap-2 border-t border-border/70 pt-6 text-2xs leading-5 text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>
              Read-only. Nothing here changes a due date, an interval or a plan block. AI never
              writes a metric; marks remain estimates.
            </p>
            <p className="shrink-0 font-mono tabular-nums">
              {asOf ? `as of ${formatTime(new Date(asOf))}` : ""}
            </p>
          </footer>
        </>
      ) : null}
    </PageFrame>
  );
}
