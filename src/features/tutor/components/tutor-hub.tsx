"use client";

import Link from "next/link";
import { ArrowRight, BookOpen, Compass, KeyRound, MessageCircle, Plus } from "lucide-react";
import { useState } from "react";

import { PageFrame, PageHeader } from "@/components/layout/page-frame";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMananQuery } from "@/lib/database/manan/client";
import { listCourses, listTutorThreads } from "@/lib/database/manan/repositories";
import type { Course, TutorMode, TutorThread } from "@/lib/database/manan/schema";
import { formatShortDate } from "@/utils/dates";
import { MODE_COPY } from "@/features/tutor/services/prompts";

import { NewThreadDialog } from "./new-thread-dialog";

type HubData = { threads: TutorThread[]; courses: Course[] };

const EMPTY: HubData = { threads: [], courses: [] };

function ModeBadge({ mode }: { mode: TutorMode }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-2xs font-medium ${
        mode === "grounded"
          ? "border-primary/25 bg-primary/[0.06] text-primary"
          : "border-saffron/35 bg-saffron/10 text-saffron-ink"
      }`}
    >
      {mode === "grounded" ? (
        <BookOpen aria-hidden="true" className="size-3" />
      ) : (
        <Compass aria-hidden="true" className="size-3" />
      )}
      {MODE_COPY[mode].label}
    </span>
  );
}

function threadDate(timestamp: number): string {
  const date = new Date(timestamp);
  const today = new Date();
  if (date.toDateString() === today.toDateString()) {
    return new Intl.DateTimeFormat("en-AU", {
      hour: "numeric",
      minute: "2-digit",
    }).format(date);
  }
  return formatShortDate(date);
}

export function TutorHub() {
  const { data, loading } = useMananQuery<HubData>(
    async () => {
      const [threads, courses] = await Promise.all([listTutorThreads(), listCourses()]);
      return { threads, courses };
    },
    [],
    EMPTY,
  );
  const [dialogOpen, setDialogOpen] = useState(false);
  const courseName = (id: string) =>
    data.courses.find((course) => course.id === id)?.title ?? "Course";

  return (
    <PageFrame wide>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <PageHeader
          area="Tutor"
          title="One course, two ways to think."
          description="Grounded answers only from your own notes and sources, or Socratic questions that make you do the thinking."
        />
        <Button
          className="shrink-0"
          disabled={data.courses.length === 0}
          onClick={() => setDialogOpen(true)}
          size="lg"
        >
          <Plus aria-hidden="true" />
          New thread
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:items-start">
        <section aria-labelledby="threads-heading" className="min-w-0">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-heading text-base font-medium" id="threads-heading">
              Threads
            </h2>
            <span className="font-mono text-2xs text-muted-foreground tabular-nums">
              {data.threads.length}
            </span>
          </div>

          {loading ? (
            <div className="mt-3 flex flex-col gap-2">
              <Skeleton className="h-16 w-full" />
              <Skeleton className="h-16 w-full" />
            </div>
          ) : data.threads.length === 0 ? (
            <div className="mt-3 rounded-xl border border-border/70 bg-card/40 px-6 py-10 text-center sm:px-10 sm:py-12">
              <div className="mx-auto flex size-11 items-center justify-center rounded-xl border border-primary/25 bg-primary/10 text-primary">
                <MessageCircle aria-hidden="true" className="size-5" />
              </div>
              <h3 className="mt-5 font-heading text-lg font-semibold tracking-[-0.02em]">
                {data.courses.length === 0
                  ? "Add a course first"
                  : "No threads yet"}
              </h3>
              <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                {data.courses.length === 0
                  ? "The tutor works inside a course. Pick your HSC subjects in first run, then come back with a question."
                  : "Start a thread with a question. Grounded mode answers from your notes and sources and cites the title it used."}
              </p>
              {data.courses.length === 0 ? (
                <Button className="mt-6" nativeButton={false} render={<Link href="/welcome" />}>
                  Add courses
                  <ArrowRight aria-hidden="true" />
                </Button>
              ) : (
                <Button className="mt-6" onClick={() => setDialogOpen(true)}>
                  <Plus aria-hidden="true" />
                  New thread
                </Button>
              )}
            </div>
          ) : (
            <ul className="mt-3 divide-y divide-border/60 overflow-hidden rounded-xl border border-border/70 bg-card/40">
              {data.threads.map((thread) => (
                <li key={thread.id}>
                  <Link
                    className="group flex items-center gap-4 px-4 py-4 transition-colors duration-(--motion-micro) hover:bg-muted/40 sm:px-5"
                    href={`/tutor/${thread.id}`}
                  >
                    <span
                      aria-hidden="true"
                      className="flex size-10 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-background font-devanagari text-base leading-none text-primary"
                    >
                      म
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium text-foreground">
                        {thread.title}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                        <span className="truncate">{courseName(thread.courseId)}</span>
                        <span aria-hidden="true">·</span>
                        <ModeBadge mode={thread.mode} />
                      </span>
                    </span>
                    <span className="shrink-0 font-mono text-2xs text-muted-foreground tabular-nums">
                      {threadDate(thread.updatedAt)}
                    </span>
                    <ArrowRight
                      aria-hidden="true"
                      className="size-4 shrink-0 text-muted-foreground transition-transform duration-(--motion-micro) group-hover:translate-x-0.5 group-hover:text-foreground"
                    />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="flex flex-col gap-4">
          <section className="rounded-xl border border-border/70 bg-card/40 p-5">
            <h2 className="text-sm font-medium">The two modes</h2>
            <dl className="mt-3 flex flex-col gap-4">
              {(["grounded", "socratic"] as const).map((mode) => {
                const copy = MODE_COPY[mode];
                const Icon = mode === "grounded" ? BookOpen : Compass;
                return (
                  <div key={mode}>
                    <dt className="flex items-center gap-2 text-sm font-medium">
                      <Icon aria-hidden="true" className="size-4 text-primary" />
                      {copy.label}
                    </dt>
                    <dd className="mt-1 text-xs leading-5 text-muted-foreground">
                      {copy.description}
                    </dd>
                  </div>
                );
              })}
            </dl>
          </section>

          <section className="rounded-xl border border-border/70 bg-card/40 p-5">
            <h2 className="flex items-center gap-2 text-sm font-medium">
              <KeyRound aria-hidden="true" className="size-4 text-muted-foreground" />
              A key is optional
            </h2>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              Without a key, a thread shows the material it would read and the
              question it would ask. It never fakes an answer. The key stays in
              this browser and goes only to the provider you choose.
            </p>
            <Link
              className="mt-3 inline-flex text-xs font-medium text-primary underline-offset-4 hover:underline"
              href="/settings#ai"
            >
              Add a provider key
            </Link>
          </section>
        </aside>
      </div>

      <NewThreadDialog
        courses={data.courses}
        onOpenChange={setDialogOpen}
        open={dialogOpen}
      />
    </PageFrame>
  );
}
