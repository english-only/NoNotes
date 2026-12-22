"use client";

import Link from "next/link";
import { ArrowUpRight, BookOpen, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatShortDate } from "@/utils/dates";
import { cn } from "@/utils/cn";
import type { CourseSummary } from "./course-data";
import { examDate } from "./course-data";
import { CourseStripe } from "./course-tint";
import { MeterRow } from "./course-meter";

export function CourseCard({
  summary,
  onRemove,
  index = 0,
}: {
  summary: CourseSummary;
  onRemove: (summary: CourseSummary) => void;
  index?: number;
}) {
  const { course, kla, syllabusYear, revision, completion, dueCount, noteCount, nextExam } =
    summary;

  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-xl border border-border/70 bg-card/50",
        "transition-[border-color,box-shadow,transform] duration-(--motion-short) ease-(--motion-ease-out)",
        "hover:-translate-y-0.5 hover:border-foreground/20 hover:shadow-[0_18px_40px_-32px_oklch(0_0_0/55%)]",
      )}
      style={{ animationDelay: `${index * 40}ms` }}
    >
      <CourseStripe tint={course.color} />

      <div className="flex flex-1 flex-col p-5 pt-6">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <p className="text-2xs font-medium tracking-eyebrow text-muted-foreground uppercase">
              {kla ?? "Course"}
              {syllabusYear ? (
                <span className="ml-2 font-mono tracking-normal normal-case">
                  {syllabusYear}
                </span>
              ) : null}
            </p>
            <h2 className="mt-1.5 font-heading text-xl font-semibold tracking-[-0.02em] text-balance">
              <Link
                className="after:absolute after:inset-0 after:content-[''] focus-visible:outline-none"
                href={`/courses/${course.id}`}
              >
                {course.title}
              </Link>
            </h2>
          </div>
          <Button
            aria-label={`Remove ${course.title}`}
            className="relative z-10 shrink-0 text-muted-foreground opacity-70 transition-opacity duration-(--motion-micro) group-hover:opacity-100"
            onClick={() => onRemove(summary)}
            size="icon-sm"
            variant="ghost"
          >
            <Trash2 aria-hidden="true" />
          </Button>
        </div>

        <div className="mt-5">
          <MeterRow completion={completion} revision={revision} />
        </div>

        <dl className="mt-5 grid grid-cols-3 items-end gap-2 border-t border-border/60 pt-3.5">
          <div>
            <dt className="text-2xs text-muted-foreground">Due now</dt>
            <dd
              className={cn(
                "mt-0.5 font-mono text-lg leading-none tabular-nums",
                dueCount > 0 ? "text-primary" : "text-foreground",
              )}
            >
              {dueCount}
            </dd>
          </div>
          <div>
            <dt className="text-2xs text-muted-foreground">Notes</dt>
            <dd className="mt-0.5 font-mono text-lg leading-none tabular-nums text-foreground">
              {noteCount}
            </dd>
          </div>
          <div className="min-w-0 text-right">
            <dt className="text-2xs text-muted-foreground">Next exam</dt>
            <dd className="mt-0.5 font-mono text-xs tabular-nums text-foreground">
              {nextExam ? formatShortDate(examDate(nextExam)) : "—"}
            </dd>
          </div>
        </dl>
      </div>

      <div className="relative z-10 flex items-center justify-between gap-2 border-t border-border/60 bg-muted/30 px-5 py-2.5">
        <span className="inline-flex items-center gap-1.5 text-2xs text-muted-foreground">
          <BookOpen aria-hidden="true" className="size-3.5" />
          {summary.topicCount} {summary.topicCount === 1 ? "topic" : "topics"}
        </span>
        <Link
          className="inline-flex items-center gap-1 text-xs font-medium text-primary-ink transition-colors duration-(--motion-micro) hover:text-primary"
          href={`/courses/${course.id}`}
        >
          Open
          <ArrowUpRight aria-hidden="true" className="size-3.5" />
        </Link>
      </div>
    </article>
  );
}
