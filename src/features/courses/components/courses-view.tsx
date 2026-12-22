"use client";

import Link from "next/link";
import { lazy, Suspense, useMemo, useState } from "react";
import { BookOpen, Lightbulb, Plus, RefreshCw } from "lucide-react";

import { PageFrame } from "@/components/layout/page-frame";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMananQuery } from "@/lib/database/manan/client";
import { useSettings } from "@/lib/database/manan/settings";
import { cn } from "@/utils/cn";
import { loadCourseSummaries, type CourseSummary } from "./course-data";
import { CourseCard } from "./course-card";

const AddCoursesDialog = lazy(() =>
  import("./add-courses-dialog").then((module) => ({ default: module.AddCoursesDialog })),
);
const RemoveCourseDialog = lazy(() =>
  import("./remove-course-dialog").then((module) => ({ default: module.RemoveCourseDialog })),
);

export function CoursesView() {
  const { settings } = useSettings();
  const { data: summaries, loading, error, reload } = useMananQuery<CourseSummary[]>(
    () => loadCourseSummaries(),
    [],
    [],
  );
  const [addOpen, setAddOpen] = useState(false);
  const [removeTarget, setRemoveTarget] = useState<CourseSummary | null>(null);

  const existingCodes = useMemo(
    () => new Set(summaries.map((summary) => summary.course.code)),
    [summaries],
  );
  const totals = useMemo(() => {
    return summaries.reduce(
      (acc, item) => ({
        topics: acc.topics + item.topicCount,
        due: acc.due + item.dueCount,
        notes: acc.notes + item.noteCount,
      }),
      { topics: 0, due: 0, notes: 0 },
    );
  }, [summaries]);

  return (
    <PageFrame wide>
      <header className="flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-eyebrow text-primary uppercase">
            Courses
          </p>
          <h1 className="mt-2 font-heading text-3xl font-semibold tracking-[-0.03em] text-balance sm:text-4xl">
            Your subjects, and where each one stands.
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Every course keeps its own syllabus, topics, notes and papers.
            Coverage is counted from topics you have studied, not from time spent.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <Button className="min-h-11" onClick={() => setAddOpen(true)}>
            <Plus aria-hidden="true" />
            Add courses
          </Button>
        </div>
      </header>

      {summaries.length > 0 ? (
        <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border/70 bg-border/60 sm:grid-cols-4">
          {[
            ["Courses", summaries.length],
            ["Topics", totals.topics],
            ["Due now", totals.due],
            ["Notes", totals.notes],
          ].map(([label, value]) => (
            <div className="bg-card/70 px-4 py-3.5" key={label}>
              <dt className="text-2xs text-muted-foreground">{label}</dt>
              <dd
                className={cn(
                  "mt-1 font-mono text-2xl leading-none tabular-nums",
                  label === "Due now" && Number(value) > 0
                    ? "text-primary"
                    : "text-foreground",
                )}
              >
                {value}
              </dd>
            </div>
          ))}
        </dl>
      ) : null}

      {error ? (
        <section className="flex flex-col items-center rounded-xl border border-destructive/30 bg-destructive/5 px-6 py-14 text-center">
          <p className="font-heading text-lg font-semibold">
            Your courses could not be read.
          </p>
          <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">
            {error.message}
          </p>
          <Button className="mt-5 min-h-11" onClick={reload} variant="outline">
            <RefreshCw aria-hidden="true" />
            Try again
          </Button>
        </section>
      ) : loading && summaries.length === 0 ? (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {Array.from({ length: 3 }).map((_, index) => (
            <div
              className="rounded-xl border border-border/60 bg-card/40 p-5"
              key={index}
            >
              <Skeleton className="h-3 w-1/4" />
              <Skeleton className="mt-3 h-6 w-3/4" />
              <div className="mt-6 grid grid-cols-2 gap-5">
                <Skeleton className="h-8 w-full" />
                <Skeleton className="h-8 w-full" />
              </div>
              <Skeleton className="mt-6 h-10 w-full" />
            </div>
          ))}
        </div>
      ) : summaries.length === 0 ? (
        <section className="relative overflow-hidden rounded-xl border border-border/70 bg-card/40 px-6 py-14 text-center sm:px-10 sm:py-20">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent"
          />
          <div className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
            <BookOpen aria-hidden="true" className="size-5" />
          </div>
          <h2 className="mt-5 font-heading text-2xl font-semibold tracking-[-0.02em]">
            Begin with your HSC courses.
          </h2>
          <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
            Pick from the 23 selectable courses. Each one arrives with its
            syllabus structure and a topic tree in Manan&rsquo;s own words.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
            <Link className={cn(buttonVariants(), "min-h-11 px-4")} href="/welcome">
              <Lightbulb aria-hidden="true" />
              Set up my courses
            </Link>
            <Button className="min-h-11" onClick={() => setAddOpen(true)} variant="outline">
              Add from the catalogue
            </Button>
          </div>
        </section>
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {summaries.map((summary, index) => (
            <CourseCard
              index={index}
              key={summary.course.id}
              onRemove={setRemoveTarget}
              summary={summary}
            />
          ))}
          <button
            className="flex min-h-[220px] flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-border/80 bg-transparent p-5 text-muted-foreground transition-colors duration-(--motion-micro) hover:border-primary/40 hover:bg-primary/[0.03] hover:text-primary"
            onClick={() => setAddOpen(true)}
            type="button"
          >
            <span className="flex size-9 items-center justify-center rounded-full border border-current/30">
              <Plus aria-hidden="true" className="size-4" />
            </span>
            <span className="text-sm font-medium">Add another course</span>
            <span className="max-w-[16rem] text-xs leading-5 text-muted-foreground">
              English, Maths, Science, HSIE and TAS are all in the catalogue.
            </span>
          </button>
        </div>
      )}

      {addOpen ? (
        <Suspense fallback={null}>
          <AddCoursesDialog
            cohortYear={settings.cohortYear}
            existingCodes={existingCodes}
            onAdded={reload}
            onOpenChange={setAddOpen}
            open
          />
        </Suspense>
      ) : null}

      {removeTarget ? (
        <Suspense fallback={null}>
          <RemoveCourseDialog
            courseId={removeTarget.course.id}
            courseTitle={removeTarget.course.title}
            onOpenChange={(open) => {
              if (!open) setRemoveTarget(null);
            }}
            open
          />
        </Suspense>
      ) : null}
    </PageFrame>
  );
}
