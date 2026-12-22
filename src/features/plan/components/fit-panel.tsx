"use client";

import { CalendarDays, Gauge, Plus } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { formatMinutes, formatShortDate, parseDateKey } from "@/utils/dates";
import { cn } from "@/utils/cn";
import type { FitResult } from "@/features/plan/services/fit";
import { describeLastStudy } from "@/features/plan/services/fit";

import type { ExamView } from "./plan-data";
import { EmptyLine, Section } from "./plan-ui";

export const VERDICT_LABEL: Record<FitResult["verdict"], string> = {
  fits: "Fits",
  tight: "Tight",
  over: "Over",
  empty: "Revision only",
  past: "Exam day",
};

const VERDICT_TONE: Record<FitResult["verdict"], string> = {
  fits: "border-success/35 bg-success/10 text-success",
  tight: "border-warning/35 bg-warning/10 text-warning",
  over: "border-destructive/35 bg-destructive/10 text-destructive",
  empty: "border-info/35 bg-info/10 text-info",
  past: "border-destructive/35 bg-destructive/10 text-destructive",
};

export function FitPanel({
  fit,
  exam,
  lastStudyDate,
  today,
  onAddExam,
}: {
  fit: FitResult | null;
  exam: ExamView | null;
  lastStudyDate: string | null;
  today: string;
  onAddExam: () => void;
}) {
  if (!exam || !fit) {
    return (
      <Section
        description="Two dates decide the answer: the exam date and today."
        step="02"
        title="Fit"
      >
        <EmptyLine
          action={
            <Button onClick={onAddExam} size="sm" variant="outline">
              <Plus aria-hidden="true" />
              Add an exam
            </Button>
          }
        >
          Fit compares the remaining syllabus with the days left. Add an exam
          date, and this panel fills itself.
        </EmptyLine>
      </Section>
    );
  }

  const ratio = fit.goal > 0 ? Math.min(1, fit.requiredPerDay / fit.goal) : 0;
  const barTone =
    fit.verdict === "fits"
      ? "bg-success"
      : fit.verdict === "tight"
        ? "bg-warning"
        : "bg-destructive";

  return (
    <Section
      action={
        <Badge className={cn("border font-mono text-2xs", VERDICT_TONE[fit.verdict])}>
          {VERDICT_LABEL[fit.verdict]}
        </Badge>
      }
      description="The rest of the syllabus against the nearest exam."
      step="02"
      title="Fit"
    >
      <div className="flex flex-col gap-4">
        <div className="flex items-start gap-3">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-background/60 text-muted-foreground">
            <Gauge aria-hidden="true" className="size-4" />
          </span>
          <div className="min-w-0">
            <p className="font-heading text-base leading-snug text-balance">
              {fit.sentence}
            </p>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <CalendarDays aria-hidden="true" className="size-3.5" />
              <span>
                {exam.title} ·{" "}
                <span className="font-mono tabular-nums">
                  {formatShortDate(parseDateKey(exam.date))}
                </span>
              </span>
            </p>
          </div>
        </div>

        <div>
          <div
            aria-label={`${fit.requiredPerDay} minutes a day required, against a ${fit.goal}-minute goal`}
            className="h-1.5 overflow-hidden rounded-full bg-secondary"
            role="img"
          >
            <div
              className={cn(
                "h-full rounded-full transition-[width] duration-(--motion-medium) ease-(--motion-ease-out)",
                barTone,
              )}
              style={{ width: `${Math.max(2, ratio * 100)}%` }}
            />
          </div>
          <div className="mt-1.5 flex items-center justify-between font-mono text-2xs text-muted-foreground tabular-nums">
            <span>{fit.requiredPerDay} min/day needed</span>
            <span>{fit.goal} min/day goal</span>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-border/60 bg-border/60 sm:grid-cols-4">
          {[
            ["Days left", `${Math.max(0, fit.daysLeft)}`],
            ["Topics left", `${fit.remainingTopics}`],
            ["Needed", formatMinutes(fit.requiredPerDay)],
            ["Last study", describeLastStudy(lastStudyDate, today)],
          ].map(([label, value]) => (
            <div className="bg-card/70 px-3 py-2.5" key={label}>
              <dt className="text-2xs text-muted-foreground">{label}</dt>
              <dd className="mt-1 font-mono text-xs tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </div>
    </Section>
  );
}
