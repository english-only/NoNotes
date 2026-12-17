"use client";

import Link from "next/link";

import { parseDateKey, formatShortDate, weekdayShort } from "@/lib/dates";
import type { ForecastDay } from "@/lib/plan/forecast";
import { totalPlannedMinutes, totalReviewMinutes } from "@/lib/plan/forecast";
import { cn } from "@/lib/utils";

import { Section } from "./plan-ui";

function Bar({
  label,
  value,
  scale,
  tone,
}: {
  label: string;
  value: number;
  scale: number;
  tone: string;
}) {
  const width = scale > 0 ? Math.min(100, (value / scale) * 100) : 0;
  return (
    <div className="flex items-center gap-2">
      <span className="w-9 shrink-0 text-2xs text-muted-foreground">{label}</span>
      <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-secondary">
        <div
          className={cn("h-full rounded-full", tone)}
          style={{ width: `${width}%` }}
        />
      </div>
      <span className="w-7 shrink-0 text-right font-mono text-2xs text-muted-foreground tabular-nums">
        {value}
      </span>
    </div>
  );
}

export function ForecastBlock({
  days,
  goal,
}: {
  days: ForecastDay[];
  goal: number;
}) {
  const planned = totalPlannedMinutes(days);
  const review = totalReviewMinutes(days);
  const scale = Math.max(
    goal,
    ...days.map((day) => Math.max(day.reviewMinutes, day.plannedMinutes)),
    1,
  );

  return (
    <Section
      action={
        <div className="flex items-center gap-3 text-2xs text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2 rounded-full bg-primary" />
            Plan
          </span>
          <span className="flex items-center gap-1.5">
            <span aria-hidden="true" className="size-2 rounded-full bg-saffron" />
            Review
          </span>
        </div>
      }
      description={`${planned} min planned and ${review} min of review due across fourteen days.`}
      step="04"
      title="Fourteen-day forecast"
    >
      <ol className="divide-y divide-border/50">
        {days.map((day) => {
          const date = parseDateKey(day.date);
          return (
            <li
              className={cn(
                "grid grid-cols-[3.6rem_minmax(0,1fr)] gap-x-3 gap-y-1 py-2.5 sm:grid-cols-[4rem_minmax(0,1fr)_minmax(0,14rem)] sm:items-center",
                day.isToday && "bg-secondary/25",
              )}
              key={day.date}
            >
              <div className="flex flex-col">
                <span
                  className={cn(
                    "font-mono text-xs tabular-nums",
                    day.isToday && "text-saffron-ink",
                  )}
                >
                  {formatShortDate(date)}
                </span>
                <span className="text-2xs text-muted-foreground">
                  {day.isToday ? "Today" : weekdayShort(date)}
                </span>
              </div>

              <div className="flex min-w-0 flex-col gap-1.5">
                <Bar label="Plan" scale={scale} tone="bg-primary" value={day.plannedMinutes} />
                <Bar label="Rev" scale={scale} tone="bg-saffron" value={day.reviewMinutes} />
              </div>

              <div className="col-span-2 min-w-0 pt-0.5 sm:col-span-1 sm:pt-0">
                {day.suggested ? (
                  <Link
                    className="block max-w-full truncate text-left text-2xs text-muted-foreground transition-colors duration-(--motion-micro) hover:text-foreground"
                    href={`/courses/${day.suggested.courseId}?topic=${day.suggested.topicId}`}
                    title={`Suggested: ${day.suggested.topicTitle} · ${day.suggested.courseTitle}`}
                  >
                    <span className="text-foreground/80">Suggested</span>{" "}
                    {day.suggested.topicTitle}
                    <span className="hidden lg:inline"> · {day.suggested.courseTitle}</span>
                  </Link>
                ) : (
                  <span className="text-2xs text-muted-foreground/70">
                    {day.dueCards > 0 ? "Review only" : "No unstudied topic left"}
                  </span>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <p className="mt-3 border-t border-border/60 pt-3 text-2xs leading-4 text-muted-foreground">
        Review minutes use thirty seconds a card. Planned minutes come from the
        blocks on the week, and a skipped block is not counted.
      </p>
    </Section>
  );
}
