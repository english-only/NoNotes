"use client";

import { ArrowLeft, CheckCircle2, ChevronDown, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { startExamAttempt } from "@/lib/database/manan/repositories";
import { useToast } from "@/components/ui/toast";
import type { Answer, ErrorKind } from "@/lib/database/manan/schema";
import { overrideAnswer } from "@/lib/database/manan/repositories";
import { formatLongDate } from "@/utils/dates";
import { compareAttempt, formatDuration, summariseAttempt } from "@/features/exams/services/results";
import { ERROR_KIND_META } from "@/features/practice/services/errors";
import { cn } from "@/utils/cn";

import type { AttemptBundle } from "../exams-data";
import { EstimateStamp, Eyebrow, MarkValue, Panel } from "../exam-ui";

export function AttemptResults({
  bundle,
  onReload,
}: {
  bundle: AttemptBundle;
  onReload: () => void;
}) {
  const { push } = useToast();
  const router = useRouter();
  const attempt = bundle.attempt!;
  const paper = bundle.paper!;
  const summary = useMemo(
    () =>
      summariseAttempt({
        questions: bundle.questions,
        answers: bundle.answers,
        structure: bundle.structure,
      }),
    [bundle.answers, bundle.questions, bundle.structure],
  );
  const previous = useMemo(
    () =>
      bundle.previous
        ? summariseAttempt({
            questions: bundle.questions,
            answers: bundle.previousAnswers,
            structure: bundle.structure,
          })
        : null,
    [bundle.previous, bundle.previousAnswers, bundle.questions, bundle.structure],
  );
  const comparison = comparisonOf(summary, previous);
  const [busy, setBusy] = useState<string | null>(null);
  const [editingMark, setEditingMark] = useState<string | null>(null);
  const [markDraft, setMarkDraft] = useState("");
  const [savingMark, setSavingMark] = useState(false);
  const [startingAgain, setStartingAgain] = useState(false);

  async function sitAgain() {
    if (startingAgain || summary.questions.length === 0) return;
    setStartingAgain(true);
    try {
      const next = await startExamAttempt({
        paperId: paper.id,
        courseId: attempt.courseId,
        durationMinutes: attempt.durationMinutes,
        markTotal: summary.total,
      });
      router.push(`/exams/${next.id}`);
    } catch {
      push({ title: "A new attempt could not be started", tone: "warning" });
      setStartingAgain(false);
    }
  }

  async function saveMark(answer: Answer, outOf: number) {
    const value = Number(markDraft);
    if (!Number.isFinite(value)) return;
    setSavingMark(true);
    try {
      await overrideAnswer(answer.id, {
        markAwarded: Math.min(outOf, Math.max(0, Math.round(value * 2) / 2)),
      });
      setEditingMark(null);
      push({
        title: "Mark changed",
        description: "The original mark stays in the record with the override.",
        tone: "success",
      });
      onReload();
    } catch {
      push({ title: "The mark was not changed", description: "Try again.", tone: "warning" });
    } finally {
      setSavingMark(false);
    }
  }

  async function toggleTag(answer: Answer, kind: ErrorKind) {
    const has = answer.errorKinds.includes(kind);
    setBusy(`${answer.id}:${kind}`);
    try {
      await overrideAnswer(answer.id, has ? { removeErrorKind: kind } : { addErrorKind: kind });
      onReload();
    } catch {
      push({ title: "The tag was not changed.", description: "Try again.", tone: "warning" });
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
      <Link
        className="inline-flex min-h-11 items-center gap-1.5 text-xs text-muted-foreground hover:text-foreground"
        href="/exams"
      >
        <ArrowLeft aria-hidden="true" className="size-3.5" />
        All exams
      </Link>

      <header className="mt-4 flex flex-wrap items-start justify-between gap-4">
        <div>
          <Eyebrow>
            {bundle.course?.title ?? "Paper"} · {formatLongDate(new Date(attempt.startedAt))}
          </Eyebrow>
          <h1 className="mt-1.5 font-heading text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
            {paper.title}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {summary.answered} answered · {summary.unanswered} blank ·{" "}
            {bundle.answers.reduce((sum, answer) => sum + answer.seconds, 0) > 0
              ? `${formatDuration(bundle.answers.reduce((sum, answer) => sum + answer.seconds, 0))} of work`
              : "Time not recorded"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            className="min-h-11"
            loading={startingAgain}
            onClick={() => void sitAgain()}
            variant="outline"
          >
            <RotateCcw aria-hidden="true" />
            Sit it again
          </Button>
        </div>
      </header>

      {summary.hasEstimate ? (
        <div className="mt-4">
          <EstimateStamp />
        </div>
      ) : null}

      <div className="mt-6 grid gap-4 sm:grid-cols-3">
        <Panel className="px-4 py-4">
          <p className="text-2xs tracking-eyebrow text-muted-foreground uppercase">Mark</p>
          <p className="mt-1.5 font-mono text-3xl font-semibold tabular-nums">
            {summary.awarded}
            <span className="text-base font-normal text-muted-foreground">
              {" "}/ {summary.total}
            </span>
          </p>
          <p className="mt-1 text-2xs text-muted-foreground">
            {summary.percentage === null ? "Not marked" : `${summary.percentage}%`}
            {attempt.markedBy === "self" ? " · self-marked" : attempt.markedBy === "ai" ? " · marked by AI, estimate" : ""}
          </p>
        </Panel>
        <Panel className="px-4 py-4">
          <p className="text-2xs tracking-eyebrow text-muted-foreground uppercase">Against last time</p>
          {comparison ? (
            <>
              <p
                className={cn(
                  "mt-1.5 font-mono text-3xl font-semibold tabular-nums",
                  comparison.direction === "up" && "text-success",
                  comparison.direction === "down" && "text-destructive",
                )}
              >
                {comparison.delta > 0 ? "+" : ""}
                {comparison.delta}%
              </p>
              <p className="mt-1 text-2xs text-muted-foreground">
                Previous attempt: {comparison.previous}%
              </p>
            </>
          ) : (
            <p className="mt-2 text-sm text-muted-foreground">
              This is the first marked attempt at this paper.
            </p>
          )}
        </Panel>
        <Panel className="px-4 py-4">
          <p className="text-2xs tracking-eyebrow text-muted-foreground uppercase">Marked questions</p>
          <p className="mt-1.5 font-mono text-3xl font-semibold tabular-nums">
            {summary.marked}
            <span className="text-base font-normal text-muted-foreground">
              {" "}/ {bundle.questions.length}
            </span>
          </p>
          <p className="mt-1 text-2xs text-muted-foreground">
            Every mark is recorded with the answer.
          </p>
        </Panel>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_18rem] lg:items-start">
        <section aria-labelledby="answers-heading" className="min-w-0">
          <h2 className="font-heading text-lg font-medium" id="answers-heading">
            Questions
          </h2>
          <ol className="mt-3 space-y-3">
            {summary.questions.map(({ question, answer, awarded }, index) => (
              <li key={question.id}>
                <Panel className="overflow-hidden">
                  <details className="group">
                    <summary className="flex cursor-pointer flex-wrap items-start justify-between gap-3 px-4 py-3 [&::-webkit-details-marker]:hidden">
                      <span className="flex min-w-0 items-start gap-3">
                        <span className="font-mono text-2xs tabular-nums text-muted-foreground">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <span className="min-w-0">
                          <span className="block text-sm leading-6 font-medium">{question.prompt}</span>
                          <span className="mt-1 flex flex-wrap items-center gap-1.5">
                            {answer && answer.errorKinds.length > 0
                              ? answer.errorKinds.map((kind) => (
                                  <Badge className="text-2xs" key={kind} variant="warning">
                                    {labelOf(kind)}
                                  </Badge>
                                ))
                              : null}
                            {!answer || !answer.text.trim() ? (
                              <span className="text-2xs text-muted-foreground">Unanswered</span>
                            ) : null}
                          </span>
                        </span>
                      </span>
                      <span className="flex shrink-0 items-center gap-2">
                        <MarkValue awarded={awarded} total={question.marks} />
                        <ChevronDown
                          aria-hidden="true"
                          className="size-4 text-muted-foreground transition-transform duration-(--motion-short) group-open:rotate-180"
                        />
                      </span>
                    </summary>

                    <div className="border-t border-border/60 px-4 py-4">
                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <p className="text-2xs tracking-eyebrow text-muted-foreground uppercase">
                            Your answer
                          </p>
                          <p className="mt-1.5 text-xs leading-6 whitespace-pre-wrap text-foreground/85">
                            {answer?.text.trim() || "Left blank."}
                          </p>
                          {question.modelAnswer ? (
                            <details className="mt-3 rounded-lg border border-border/70 bg-muted/30 px-3 py-2">
                              <summary className="cursor-pointer text-2xs text-muted-foreground">
                                Model answer
                              </summary>
                              <p className="mt-1.5 text-xs leading-5">{question.modelAnswer}</p>
                            </details>
                          ) : null}
                        </div>
                        <div>
                          <p className="text-2xs tracking-eyebrow text-muted-foreground uppercase">
                            Rubric and feedback
                          </p>
                          <ul className="mt-1.5 space-y-1.5">
                            {question.criteria.map((criterion) => {
                              const mark = answer?.criterionMarks.find(
                                (row) => row.criterionId === criterion.id,
                              );
                              return (
                                <li
                                  className="flex items-start justify-between gap-3 text-xs leading-5"
                                  key={criterion.id}
                                >
                                  <span className="min-w-0 text-foreground/85">{criterion.text}</span>
                                  <span className="shrink-0 font-mono text-2xs tabular-nums text-muted-foreground">
                                    {mark?.awarded ?? 0}/{criterion.marks}
                                  </span>
                                </li>
                              );
                            })}
                          </ul>
                          {answer?.feedback ? (
                            <div className="mt-3 space-y-2 text-xs leading-5">
                              <p>{answer.feedback.summary}</p>
                              {answer.feedback.quoted ? (
                                <blockquote className="rounded-lg border border-border/60 bg-surface-2/60 px-2.5 py-1.5 text-muted-foreground italic">
                                  “{answer.feedback.quoted}”
                                </blockquote>
                              ) : null}
                              <p className="text-foreground/85">
                                <span className="font-medium">Next step: </span>
                                {answer.feedback.nextStep}
                              </p>
                            </div>
                          ) : null}

                          {answer ? (
                            <div className="mt-3">
                              <p className="text-2xs text-muted-foreground">Error tags</p>
                              <div className="mt-1.5 flex flex-wrap gap-1.5">
                                {ERROR_KIND_META.map((meta) => {
                                  const active = answer.errorKinds.includes(meta.kind);
                                  return (
                                    <button
                                      aria-pressed={active}
                                      className={cn(
                                        "inline-flex min-h-11 items-center rounded-full border px-2 text-2xs transition-colors duration-(--motion-micro) disabled:opacity-50",
                                        active
                                          ? "border-warning/45 bg-warning/10 text-warning"
                                          : "border-border/70 text-muted-foreground hover:border-foreground/25",
                                      )}
                                      disabled={busy === `${answer.id}:${meta.kind}`}
                                      key={meta.kind}
                                      onClick={() => void toggleTag(answer, meta.kind)}
                                      title={meta.description}
                                      type="button"
                                    >
                                      {meta.label}
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ) : null}

                          {answer ? (
                            <div className="mt-3 border-t border-border/60 pt-2">
                              {editingMark === answer.id ? (
                                <div className="flex flex-wrap items-end gap-2">
                                  <div className="space-y-1">
                                    <label
                                      className="text-2xs text-muted-foreground"
                                      htmlFor={`mark-${answer.id}`}
                                    >
                                      Mark out of {question.marks}
                                    </label>
                                    <Input
                                      className="min-h-11 w-20 font-mono text-xs tabular-nums"
                                      id={`mark-${answer.id}`}
                                      max={question.marks}
                                      min={0}
                                      onChange={(event) => setMarkDraft(event.target.value)}
                                      step={0.5}
                                      type="number"
                                      value={markDraft}
                                    />
                                  </div>
                                  <Button
                                    className="min-h-11"
                                    loading={savingMark}
                                    onClick={() => void saveMark(answer, question.marks)}
                                    size="sm"
                                    variant="outline"
                                  >
                                    Save mark
                                  </Button>
                                  <Button
                                    className="min-h-11"
                                    onClick={() => setEditingMark(null)}
                                    size="sm"
                                    variant="ghost"
                                  >
                                    Cancel
                                  </Button>
                                </div>
                              ) : (
                                <Button
                                  className="min-h-11"
                                  onClick={() => {
                                    setEditingMark(answer.id);
                                    setMarkDraft(String(answer.markAwarded ?? 0));
                                  }}
                                  size="xs"
                                  variant="ghost"
                                >
                                  Change the mark
                                </Button>
                              )}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  </details>
                </Panel>
              </li>
            ))}
          </ol>
        </section>

        <aside className="space-y-4">
          <Panel className="px-4 py-4">
            <h2 className="text-sm font-medium">Time by section</h2>
            <ul className="mt-2 space-y-2">
              {summary.sections.map((section) => (
                <li className="text-xs" key={section.title}>
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="min-w-0 truncate">{section.title}</span>
                    <span className="shrink-0 font-mono text-2xs tabular-nums text-muted-foreground">
                      {section.seconds > 0 ? formatDuration(section.seconds) : "not timed"}
                    </span>
                  </div>
                  <div className="mt-1 flex items-baseline justify-between gap-2 text-2xs text-muted-foreground">
                    <span>
                      {section.questionCount} question
                      {section.questionCount === 1 ? "" : "s"}
                    </span>
                    <span className="font-mono tabular-nums">
                      {section.awarded}/{section.marks}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          </Panel>

          <Panel className="px-4 py-4">
            <h2 className="text-sm font-medium">Error mix</h2>
            {summary.taggedAnswers === 0 ? (
              <p className="mt-2 text-xs leading-5 text-muted-foreground">
                No error tags yet. Tag an answer above to make the mix real.
              </p>
            ) : (
              <ul className="mt-2 space-y-1.5">
                {summary.errorMix
                  .filter((row) => row.count > 0)
                  .sort((a, b) => b.count - a.count)
                  .map((row) => (
                    <li className="flex items-center gap-2 text-xs" key={row.kind}>
                      <span className="min-w-0 flex-1 truncate">{labelOf(row.kind)}</span>
                      <span className="h-1.5 w-16 overflow-hidden rounded-full bg-secondary">
                        <span
                          className="block h-full rounded-full bg-saffron"
                          style={{ width: `${row.share}%` }}
                        />
                      </span>
                      <span className="w-6 text-right font-mono text-2xs tabular-nums text-muted-foreground">
                        {row.count}
                      </span>
                    </li>
                  ))}
              </ul>
            )}
          </Panel>

          <p className="flex items-start gap-2 px-1 text-2xs leading-5 text-muted-foreground">
            <CheckCircle2 aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-success" />
            Marks and tags are stored with this attempt. Changing a tag keeps its history.
          </p>
        </aside>
      </div>
    </div>
  );
}

function labelOf(kind: ErrorKind): string {
  return ERROR_KIND_META.find((meta) => meta.kind === kind)?.label ?? kind;
}

function comparisonOf(
  summary: ReturnType<typeof summariseAttempt>,
  previous: ReturnType<typeof summariseAttempt> | null,
) {
  return compareAttempt(summary, previous);
}
