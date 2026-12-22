"use client";

import {
  ArrowRight,
  CalendarDays,
  FileText,
  Loader2,
  Play,
  Plus,
  Timer,
  Trash2,
  Trophy,
} from "lucide-react";
import Link from "next/link";
import { lazy, Suspense, useState } from "react";

import { useToast } from "@/components/ui/toast";
import { Button, buttonVariants } from "@/components/ui/button";
import { PageFrame, PageHeader } from "@/components/layout/page-frame";
import { useMananQuery } from "@/lib/database/manan/client";
import type { ExamAttempt, Paper } from "@/lib/database/manan/schema";
import { deleteExam, upcomingExams } from "@/lib/domain/exams";
import { bestAndLatest } from "./exam-results";
import { formatMinutes, parseDateKey, daysUntil, formatTime } from "@/utils/dates";
import { cn } from "@/utils/cn";
import { loadExamsHub, paperTotals, type ExamsHubData } from "./exams-data";
import { EmptyState, Eyebrow, MarkValue, Panel } from "./exam-ui";

const AddExamDialog = lazy(() =>
  import("./exam-dialog").then((module) => ({ default: module.AddExamDialog })),
);
const PaperImportDialog = lazy(() =>
  import("./paper-import-dialog").then((module) => ({ default: module.PaperImportDialog })),
);
const PaperStructureDialog = lazy(() =>
  import("./paper-structure-dialog").then((module) => ({
    default: module.PaperStructureDialog,
  })),
);
const StartPaperDialog = lazy(() =>
  import("./start-paper-dialog").then((module) => ({ default: module.StartPaperDialog })),
);

const EMPTY: ExamsHubData = {
  courses: [],
  papers: [],
  questions: [],
  attempts: [],
  exams: [],
  structures: {},
};

function percent(attempt: ExamAttempt): number | null {
  if (attempt.markAwarded === null || attempt.markTotal <= 0) return null;
  return Math.round((attempt.markAwarded / attempt.markTotal) * 100);
}

function attemptStatus(attempt: ExamAttempt): string {
  if (!attempt.submittedAt) return "In progress";
  return attempt.markedBy === "ai"
    ? "Marked by AI · estimate"
    : attempt.markedBy === "self"
      ? "Self-marked"
      : "Submitted";
}

export function ExamsHub() {
  const { push } = useToast();
  const query = useMananQuery<ExamsHubData>(() => loadExamsHub(), [], EMPTY);
  const data = query.data;
  const [addExamOpen, setAddExamOpen] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [startPaper, setStartPaper] = useState<Paper | null>(null);
  const [structurePaper, setStructurePaper] = useState<Paper | null>(null);

  const upcoming = upcomingExams(data.exams);
  const orderedQuestions = [...data.questions].sort((a, b) => a.createdAt - b.createdAt);
  const submitted = data.attempts.filter((attempt) => attempt.submittedAt !== null);
  const inProgress = data.attempts.filter((attempt) => !attempt.submittedAt);
  const courseName = (courseId: string) =>
    data.courses.find((course) => course.id === courseId)?.title ?? "Course";

  const isEmpty = !query.loading && data.papers.length === 0 && data.exams.length === 0;

  async function removeExam(examId: string) {
    try {
      await deleteExam(examId);
      push({ title: "Exam removed", description: "The papers and attempts are untouched." });
      query.reload();
    } catch {
      push({
        title: "The exam could not be removed",
        description: "Try again. Nothing else was changed.",
        tone: "warning",
      });
    }
  }

  return (
    <PageFrame wide>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <PageHeader
          area="Exams"
          description="Sit a paper under time, submit once at the end, then see what the marker saw. Every AI mark is an estimate, never an official HSC mark."
          title="The paper, the clock, and the mark."
        />
        <div className="flex flex-wrap gap-2">
          <Button onClick={() => setAddExamOpen(true)} variant="outline">
            <CalendarDays aria-hidden="true" />
            Add exam
          </Button>
          <Button onClick={() => setImportOpen(true)}>
            <Plus aria-hidden="true" />
            Add paper
          </Button>
        </div>
      </div>

      {query.error ? (
        <p className="rounded-lg border border-destructive/30 bg-destructive/[0.06] px-4 py-3 text-sm text-destructive" role="alert">
          Papers could not be read from this browser. Reload the page, or export your data in
          Settings before trying again.
        </p>
      ) : null}

      {isEmpty ? (
        <EmptyState
          actions={
            <>
              <Button onClick={() => setImportOpen(true)}>
                <Plus aria-hidden="true" />
                Add your first paper
              </Button>
              <Button onClick={() => setAddExamOpen(true)} variant="outline">
                <CalendarDays aria-hidden="true" />
                Add an exam date
              </Button>
            </>
          }
          body="Manan ships no question bank. Bring a past paper, or type one in. A paper becomes a timed attempt, a mark and an honest record of what to fix."
          icon={<FileText aria-hidden="true" className="size-5" />}
          note="A paper PDF is read on this device. Nothing is uploaded."
          title="No papers or exams yet"
        />
      ) : null}

      {upcoming.length > 0 ? (
        <section aria-labelledby="exam-countdown" className="mot-fade-in space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-heading text-lg font-medium" id="exam-countdown">
              The countdown
            </h2>
            <Link className="text-xs font-medium text-primary hover:underline" href="/plan">
              Open the plan
            </Link>
          </div>
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {upcoming.slice(0, 6).map((exam) => {
              const days = daysUntil(exam.date);
              const soon = days < 14;
              const date = parseDateKey(exam.date);
              return (
                <div
                  className={cn(
                    "group flex items-start gap-3 rounded-xl border bg-card/40 p-4",
                    soon ? "border-saffron/40" : "border-border/70",
                  )}
                  key={exam.id}
                >
                  <div
                    className={cn(
                      "flex w-12 shrink-0 flex-col items-center rounded-lg border py-1.5",
                      soon
                        ? "border-saffron/35 bg-saffron/[0.07]"
                        : "border-border/70 bg-muted/40",
                    )}
                  >
                    <span className="text-2xs font-medium tracking-caps text-muted-foreground uppercase">
                      {new Intl.DateTimeFormat("en-AU", { month: "short" }).format(date)}
                    </span>
                    <span className="font-heading text-xl leading-tight tabular-nums">
                      {date.getDate()}
                    </span>
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-2xs text-muted-foreground">
                      {courseName(exam.courseId)}
                    </p>
                    <p className="mt-0.5 truncate text-sm font-medium">{exam.title}</p>
                    <p className="mt-1.5 font-mono text-2xs tabular-nums text-muted-foreground">
                      {days === 0 ? "Today" : days === 1 ? "Tomorrow" : `${days} days left`}
                    </p>
                  </div>
                  <Button
                    aria-label={`Remove ${exam.title} from the countdown`}
                    className="opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100"
                    onClick={() => removeExam(exam.id)}
                    size="icon-xs"
                    variant="ghost"
                  >
                    <Trash2 aria-hidden="true" />
                  </Button>
                </div>
              );
            })}
          </div>
          {data.exams.length > upcoming.length ? (
            <p className="text-2xs text-muted-foreground">
              {data.exams.length - upcoming.length} past exam
              {data.exams.length - upcoming.length === 1 ? "" : "s"} hidden from the countdown.
            </p>
          ) : null}
        </section>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)] lg:items-start">
        <section aria-labelledby="papers-heading" className="space-y-3">
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-heading text-lg font-medium" id="papers-heading">
              Papers
            </h2>
            <span className="font-mono text-2xs tabular-nums text-muted-foreground">
              {data.papers.length} paper{data.papers.length === 1 ? "" : "s"}
            </span>
          </div>

          {query.loading && data.papers.length === 0 ? (
            <div className="space-y-3" role="status">
              {[0, 1].map((row) => (
                <div className="h-28 animate-pulse rounded-xl border border-border/60 bg-muted/30" key={row} />
              ))}
              <span className="sr-only">Loading papers…</span>
            </div>
          ) : data.papers.length === 0 ? (
            <EmptyState
              actions={
                <Button onClick={() => setImportOpen(true)} variant="outline">
                  <Plus aria-hidden="true" />
                  Add a paper
                </Button>
              }
              body="A paper holds its questions, marks and time. Import a PDF, paste the text, or type it in."
              icon={<FileText aria-hidden="true" className="size-5" />}
              title="No papers yet"
            />
          ) : (
            <ul className="space-y-3">
              {data.papers.map((paper) => {
                const questions = orderedQuestions.filter(
                  (question) => question.paperId === paper.id,
                );
                const totals = paperTotals(questions);
                const structure = data.structures[paper.id] ?? null;
                const attempts = data.attempts
                  .filter((attempt) => attempt.paperId === paper.id)
                  .sort((a, b) => b.startedAt - a.startedAt);
                const running = attempts.filter((attempt) => !attempt.submittedAt);
                const { best, latest } = bestAndLatest(attempts);
                return (
                  <li
                    className="rounded-xl border border-border/70 bg-card/40 p-4 transition-[border-color,background-color] duration-(--motion-micro) hover:border-foreground/20 sm:p-5"
                    key={paper.id}
                  >
                    <div className="flex flex-wrap items-start gap-4">
                      <div className="min-w-0 flex-1">
                        <Eyebrow>
                          {courseName(paper.courseId)}
                          {paper.year ? ` · ${paper.year}` : ""}
                        </Eyebrow>
                        <h3 className="mt-1 font-heading text-lg font-medium tracking-[-0.01em]">
                          {paper.title}
                        </h3>
                        <p className="mt-1 font-mono text-2xs tabular-nums text-muted-foreground">
                          {totals.count} question{totals.count === 1 ? "" : "s"} · {totals.marks} marks
                          {structure?.durationMinutes
                            ? ` · ${formatMinutes(structure.durationMinutes)} suggested`
                            : ""}
                        </p>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {best ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 px-2 py-0.5 text-2xs text-muted-foreground">
                              <Trophy aria-hidden="true" className="size-3 text-saffron" />
                              Best {percent(best)}%
                            </span>
                          ) : null}
                          {latest && latest.id !== best?.id ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 px-2 py-0.5 text-2xs text-muted-foreground">
                              Latest {percent(latest)}%
                            </span>
                          ) : null}
                          {totals.count === 0 ? (
                            <span className="inline-flex items-center gap-1.5 rounded-full border border-warning/35 bg-warning/[0.06] px-2 py-0.5 text-2xs text-warning">
                              Needs a structure
                            </span>
                          ) : null}
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap gap-2">
                        <Button
                          disabled={totals.count === 0}
                          onClick={() => setStartPaper(paper)}
                        >
                          <Play aria-hidden="true" />
                          Start
                        </Button>
                        <Button onClick={() => setStructurePaper(paper)} variant="outline">
                          Structure
                        </Button>
                      </div>
                    </div>

                    {running.length > 0 ? (
                      <div className="mt-4 rounded-lg border border-saffron/35 bg-saffron/[0.06] px-3 py-2.5">
                        {running.map((attempt) => (
                          <div className="flex flex-wrap items-center gap-2" key={attempt.id}>
                            <Timer aria-hidden="true" className="size-3.5 text-saffron-ink" />
                            <p className="min-w-0 flex-1 text-xs text-foreground/90">
                              In progress — started {formatTime(new Date(attempt.startedAt))}, {attempt.durationMinutes} minutes allowed.
                            </p>
                            <Link
                              className={buttonVariants({ size: "xs", variant: "outline" })}
                              href={`/exams/${attempt.id}`}
                            >
                              Resume
                              <ArrowRight aria-hidden="true" />
                            </Link>
                          </div>
                        ))}
                      </div>
                    ) : null}

                    {attempts.length > 0 ? (
                      <ol className="mt-4 divide-y divide-border/60 border-t border-border/60">
                        {attempts.slice(0, 3).map((attempt) => (
                          <li className="flex items-center gap-3 py-2" key={attempt.id}>
                            <span className="font-mono text-2xs tabular-nums text-muted-foreground">
                              {new Intl.DateTimeFormat("en-AU", {
                                day: "numeric",
                                month: "short",
                              }).format(new Date(attempt.startedAt))}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-2xs text-muted-foreground">
                              {attemptStatus(attempt)}
                            </span>
                            <MarkValue awarded={attempt.markAwarded} total={attempt.markTotal} />
                            <Link
                              aria-label={`Open the attempt from ${new Intl.DateTimeFormat("en-AU", {
                                day: "numeric",
                                month: "long",
                              }).format(new Date(attempt.startedAt))}`}
                              className="inline-flex items-center gap-0.5 text-2xs font-medium text-primary hover:underline"
                              href={`/exams/${attempt.id}`}
                            >
                              {attempt.submittedAt ? "Results" : "Resume"}
                              <ArrowRight aria-hidden="true" className="size-3" />
                            </Link>
                          </li>
                        ))}
                      </ol>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <aside className="space-y-4">
          <Panel>
            <div className="border-b border-border/60 px-4 py-3">
              <h2 className="text-sm font-medium">Recent attempts</h2>
            </div>
            {submitted.length === 0 ? (
              <p className="px-4 py-4 text-xs leading-5 text-muted-foreground">
                No submitted attempts yet. A finished paper keeps its mark, its time and its error
                tags here.
              </p>
            ) : (
              <ol className="divide-y divide-border/60">
                {submitted
                  .sort((a, b) => b.startedAt - a.startedAt)
                  .slice(0, 5)
                  .map((attempt) => {
                    const paper = data.papers.find((row) => row.id === attempt.paperId);
                    return (
                      <li className="px-4 py-2.5" key={attempt.id}>
                        <Link className="group block" href={`/exams/${attempt.id}`}>
                          <span className="flex items-baseline justify-between gap-3">
                            <span className="min-w-0 truncate text-xs font-medium group-hover:text-primary">
                              {paper?.title ?? "Paper"}
                            </span>
                            <span className="shrink-0 font-mono text-2xs tabular-nums">
                              {percent(attempt)}%
                            </span>
                          </span>
                          <span className="mt-0.5 block text-2xs text-muted-foreground">
                            {attemptStatus(attempt)} ·{" "}
                            {new Intl.DateTimeFormat("en-AU", {
                              day: "numeric",
                              month: "short",
                            }).format(new Date(attempt.startedAt))}
                          </span>
                        </Link>
                      </li>
                    );
                  })}
              </ol>
            )}
          </Panel>

          <Panel className="px-4 py-4">
            <h2 className="text-sm font-medium">How a paper is marked</h2>
            <ol className="mt-2 space-y-2 text-xs leading-5 text-muted-foreground">
              <li className="flex gap-2">
                <span className="font-mono text-2xs text-primary">01</span>
                You answer every section, then submit once. There is no partial marking during the
                attempt.
              </li>
              <li className="flex gap-2">
                <span className="font-mono text-2xs text-primary">02</span>
                With a key, the app marks against the rubric and labels every mark an estimate.
                Without one, you mark against the same rubric.
              </li>
              <li className="flex gap-2">
                <span className="font-mono text-2xs text-primary">03</span>
                Error tags from the attempt feed the error mix in Insights. You can change any tag
                or mark.
              </li>
            </ol>
          </Panel>

          <p className="px-1 text-2xs leading-5 text-muted-foreground">
            A paper is only as good as its structure. Check the questions before you sit one.{" "}
            <span className="text-foreground/60">[13.1–13.6]</span>
          </p>
        </aside>
      </div>

      {addExamOpen ? (
        <Suspense fallback={null}>
          <AddExamDialog
            courses={data.courses}
            onOpenChange={setAddExamOpen}
            onSaved={query.reload}
            open
            papers={data.papers}
          />
        </Suspense>
      ) : null}
      {importOpen ? (
        <Suspense fallback={null}>
          <PaperImportDialog
            courses={data.courses}
            onCreated={query.reload}
            onOpenChange={setImportOpen}
            open
          />
        </Suspense>
      ) : null}
      {startPaper ? (
        <Suspense fallback={null}>
          <StartPaperDialog
            onOpenChange={(open) => {
              if (!open) setStartPaper(null);
            }}
            open
            paper={startPaper}
            questions={data.questions.filter((question) => question.paperId === startPaper.id)}
            structure={data.structures[startPaper.id] ?? null}
          />
        </Suspense>
      ) : null}
      {structurePaper ? (
        <Suspense fallback={null}>
          <PaperStructureDialog
            onChanged={query.reload}
            onOpenChange={(open) => {
              if (!open) setStructurePaper(null);
            }}
            open
            paper={structurePaper}
            questions={orderedQuestions.filter((question) => question.paperId === structurePaper.id)}
            structure={data.structures[structurePaper.id] ?? null}
          />
        </Suspense>
      ) : null}

      {inProgress.length > 0 ? (
        <p className="sr-only" role="status">
          {inProgress.length} attempt
          {inProgress.length === 1 ? " is" : "s are"} in progress. Open the paper to resume.
        </p>
      ) : null}
      {query.loading ? (
        <span className="sr-only" role="status">
          <Loader2 aria-hidden="true" />
          Loading exams…
        </span>
      ) : null}
    </PageFrame>
  );
}
