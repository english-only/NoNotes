"use client";

import { liveQuery } from "dexie";
import {
  BookOpen,
  CalendarClock,
  Clock3,
  RefreshCw,
  Target,
  TrendingUp,
  TriangleAlert,
} from "lucide-react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PageFrame } from "@/components/layout/page-frame";
import {
  buildMetrics,
  buildSummary,
  type InsightData,
  type InsightPeriod,
  type Metric,
} from "@/features/insights/services/metrics";
import { loadInsightData } from "@/features/insights/services/load";
import { formatTime } from "@/utils/dates";
import { cn } from "@/utils/cn";
import { MetricCard } from "./metric-card";

const GROUPS_ORDER = ["Study", "Mastery", "Assessment", "Plan"] as const;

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

const GROUP_COPY: Record<Metric["group"], string> = {
  Study: "The time you put in.",
  Mastery: "What you have covered, and the mistakes that repeat.",
  Assessment: "How the marks are actually moving.",
  Plan: "Whether the plan meets the exam.",
};

function SummaryTile({
  icon: Icon,
  label,
  value,
  detail,
}: {
  icon: typeof Clock3;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <div className="flex min-w-0 items-start gap-3 rounded-xl border border-border/70 bg-card/40 px-4 py-3.5">
      <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary">
        <Icon aria-hidden="true" className="size-4" />
      </span>
      <div className="min-w-0">
        <p className="text-2xs tracking-caps uppercase text-muted-foreground">{label}</p>
        <p className="mt-0.5 truncate font-mono text-xl leading-tight font-medium tabular-nums">
          {value}
        </p>
        <p className="mt-0.5 truncate text-2xs text-muted-foreground">{detail}</p>
      </div>
    </div>
  );
}

function LoadingState() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading Insights"
      className="flex flex-col gap-6"
      role="status"
    >
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }).map((_, index) => (
          <Skeleton className="h-20 rounded-xl" key={index} />
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        {Array.from({ length: 6 }).map((_, index) => (
          <Skeleton className="h-64 rounded-xl" key={index} />
        ))}
      </div>
    </div>
  );
}

export function InsightsScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const period = parsePeriod(searchParams.get("period"));
  const courseFilter = searchParams.get("course");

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
  const summary = useMemo(() => (data ? buildSummary(data) : null), [data]);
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
    setAnchor(Date.now());
    setReloadKey((value) => value + 1);
  };

  return (
    <PageFrame wide>
      <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-eyebrow text-primary uppercase">Insights</p>
          <h1 className="mt-2 font-heading text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
            What the work says.
          </h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-muted-foreground">
            Thirteen measures of your own study, each with its window and its denominator. No
            comparisons with anyone else, and no number dressed up to flatter.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="insight-course">
            Filter by course
          </label>
          <select
            className="h-8 rounded-lg border border-input bg-background px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            id="insight-course"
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
            aria-label="Refresh Insights"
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

      {loading && !data ? <LoadingState /> : null}

      {error ? (
        <section
          className="flex flex-col items-start gap-3 rounded-xl border border-destructive/30 bg-destructive/5 p-5"
          role="alert"
        >
          <div className="flex items-center gap-2 text-destructive">
            <TriangleAlert aria-hidden="true" className="size-4" />
            <h2 className="text-sm font-medium">Insights is unavailable</h2>
          </div>
          <p className="text-sm text-muted-foreground">{error}</p>
          <Button onClick={refresh} size="sm" type="button" variant="outline">
            Try again
          </Button>
        </section>
      ) : null}

      {!error && data ? (
        <>
          {courses.length === 0 ? (
            <section className="flex flex-col items-start gap-3 rounded-xl border border-border/70 bg-card/40 p-6">
              <BookOpen aria-hidden="true" className="size-5 text-primary" />
              <h2 className="font-heading text-lg font-medium">No courses yet</h2>
              <p className="max-w-md text-sm leading-6 text-muted-foreground">
                Insights measures the work you record. Pick your HSC courses first, then study,
                practise and sit a paper. The numbers start from there.
              </p>
              <Button onClick={() => router.push("/welcome")} size="sm" type="button">
                Pick your courses
              </Button>
            </section>
          ) : null}

          {summary ? (
            <section aria-label="Summary" className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <SummaryTile
                detail="last 7 days"
                icon={Clock3}
                label="Time studied"
                value={summary.minutesDisplay}
              />
              <SummaryTile
                detail={`${summary.reviews} all time`}
                icon={TrendingUp}
                label="Reviews"
                value={String(summary.reviews)}
              />
              <SummaryTile
                detail="last 30 days · target 90%"
                icon={Target}
                label="Retention"
                value={summary.retentionDisplay}
              />
              <SummaryTile
                detail={summary.marks === null ? "no marks yet" : "last 10 answers"}
                icon={CalendarClock}
                label="Recent mean mark"
                value={summary.marksDisplay}
              />
            </section>
          ) : null}

          {metrics.length ? (
            <div className="flex flex-col gap-10">
              {(["Study", "Mastery", "Assessment", "Plan"] as const).map((group) => {
                const groupMetrics = metrics.filter((metric) => metric.group === group);
                const offset = GROUPS_ORDER.slice(0, GROUPS_ORDER.indexOf(group)).reduce(
                  (total, earlier) => total + metrics.filter((metric) => metric.group === earlier).length,
                  0,
                );
                if (!groupMetrics.length) return null;
                return (
                  <section aria-labelledby={`group-${group}`} key={group}>
                    <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2 border-b border-border/70 pb-2">
                      <div>
                        <h2
                          className="font-heading text-xl font-medium tracking-[-0.02em]"
                          id={`group-${group}`}
                        >
                          {group}
                        </h2>
                        <p className="mt-0.5 text-xs text-muted-foreground">{GROUP_COPY[group]}</p>
                      </div>
                      <span className="font-mono text-2xs tabular-nums text-muted-foreground">
                        {String(groupMetrics.length).padStart(2, "0")} metrics
                      </span>
                    </div>
                    <div className="grid gap-4 lg:grid-cols-2">
                      {groupMetrics.map((metric, position) => (
                        <MetricCard key={metric.id} metric={metric} position={position + offset} />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : null}

          <footer className="flex flex-col gap-2 border-t border-border/70 pt-6 text-2xs leading-5 text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
            <p>
              Read-only. Nothing here changes a due date, an interval or a plan block. Charts are
              hand-built SVG; a metric with fewer than five data points says so instead of drawing
              a line.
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
