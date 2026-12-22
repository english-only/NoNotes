"use client";

import { CalendarDays, Plus, Trash2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatShortDate, parseDateKey } from "@/utils/dates";
import { cn } from "@/utils/cn";

import type { ExamView } from "./plan-data";
import { EmptyLine, Section } from "./plan-ui";

function monthShort(date: Date): string {
  return new Intl.DateTimeFormat("en-AU", { month: "short" }).format(date);
}

function daysLabel(days: number): string {
  if (days === 0) return "Today";
  if (days === 1) return "1 day";
  return `${days} days`;
}

function ExamRow({
  exam,
  past,
  onRemove,
}: {
  exam: ExamView;
  past: boolean;
  onRemove: (exam: ExamView) => void;
}) {
  const date = parseDateKey(exam.date);
  return (
    <li className={cn("flex items-start gap-3 py-3", past && "opacity-70")}>
      <div className="flex w-11 shrink-0 flex-col items-center rounded-lg border border-border/70 bg-background/60 py-1.5">
        <span className="font-mono text-[0.95rem] leading-none text-foreground tabular-nums">
          {date.getDate()}
        </span>
        <span className="mt-1 text-2xs tracking-caps text-muted-foreground uppercase">
          {monthShort(date)}
        </span>
      </div>
      <div className="min-w-0 flex-1">
        <p className="truncate text-sm font-medium">{exam.title}</p>
        <p className="mt-0.5 truncate text-xs text-muted-foreground">
          {exam.courseTitle}
          {" · "}
          {exam.paperCount === 0
            ? "No paper added"
            : `${exam.paperCount} ${exam.paperCount === 1 ? "paper" : "papers"}`}
        </p>
      </div>
      <div className="flex shrink-0 flex-col items-end gap-1">
        {past ? (
          <Badge variant="outline" className="font-mono text-2xs">
            Passed
          </Badge>
        ) : (
          <Badge
            variant={
              exam.daysLeft < 7
                ? "warning"
                : exam.daysLeft < 14
                  ? "secondary"
                  : "outline"
            }
            className="font-mono text-2xs tabular-nums"
          >
            {daysLabel(exam.daysLeft)}
          </Badge>
        )}
        <Button
          aria-label={`Remove ${exam.title}`}
          className="text-muted-foreground"
          onClick={() => onRemove(exam)}
          size="icon-xs"
          variant="ghost"
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}

export function ExamsPanel({
  exams,
  onAdd,
  onRemove,
}: {
  exams: ExamView[];
  onAdd: () => void;
  onRemove: (exam: ExamView) => void;
}) {
  const upcoming = exams
    .filter((exam) => exam.daysLeft >= 0)
    .sort((a, b) => a.daysLeft - b.daysLeft || a.date.localeCompare(b.date));
  const past = exams
    .filter((exam) => exam.daysLeft < 0)
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 6);
  const nearest = upcoming[0] ?? null;

  return (
    <Section
      action={
        <Button onClick={onAdd} size="sm" variant="ghost">
          <Plus aria-hidden="true" />
          Add
        </Button>
      }
      description={
        nearest
          ? `${daysLabel(nearest.daysLeft)} to ${nearest.courseTitle}.`
          : "Every exam, its paper and the days left."
      }
      step="01"
      title="Exams and countdown"
    >
      {upcoming.length === 0 ? (
        <EmptyLine
          action={
            <Button onClick={onAdd} size="sm" variant="outline">
              <CalendarDays aria-hidden="true" />
              Add an exam
            </Button>
          }
        >
          No exam dates yet. Add the papers you sit next, and the countdown
          starts on Plan and on Today.
        </EmptyLine>
      ) : (
        <ul className="divide-y divide-border/60">
          {upcoming.map((exam) => (
            <ExamRow exam={exam} key={exam.id} onRemove={onRemove} past={false} />
          ))}
        </ul>
      )}

      {past.length > 0 ? (
        <details className="mt-3 border-t border-border/60 pt-3">
          <summary className="cursor-pointer text-2xs text-muted-foreground">
            Past exams ({past.length})
          </summary>
          <ul className="divide-y divide-border/60">
            {past.map((exam) => (
              <ExamRow exam={exam} key={exam.id} onRemove={onRemove} past />
            ))}
          </ul>
        </details>
      ) : null}

      <p className="mt-4 border-t border-border/60 pt-3 text-2xs leading-4 text-muted-foreground">
        Exam dates are stored on this device. {nearest ? formatShortDate(parseDateKey(nearest.date)) : "No date"} is
        the next one.
      </p>
    </Section>
  );
}
