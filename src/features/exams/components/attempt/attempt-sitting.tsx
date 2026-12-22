"use client";

import { CheckCircle2, Clock, Loader2, Send, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import { useStudyTimer } from "@/hooks/use-study-timer";
import type {
  Answer,
  Course,
  ExamAttempt,
  Paper,
  Question,
} from "@/lib/database/manan/schema";
import type { PaperStructure } from "@/features/exams/services/paper";
import { getAiKey } from "@/lib/ai/manan-ai";
import { formatLongDate } from "@/utils/dates";
import { markQuestionWithAi, markingContext } from "@/features/exams/services/marking";
import { summariseAttempt } from "@/features/exams/services/results";
import {
  clearExamDraft,
  createAttemptAnswers,
  finishAttemptOnce,
  loadExamDraft,
  saveExamDraft,
  writeAnswerMarking,
} from "@/features/exams/services/store";
import {
  formatCountdown,
  shouldAutoSubmit,
  timerSnapshot,
} from "@/features/exams/services/timer";
import { cn } from "@/utils/cn";

import { Eyebrow, Panel } from "../exam-ui";
import { SelfMarkForm, type SelfMarkRow } from "./self-mark-form";

type Status = "editing" | "submitting" | "marking" | "self" | "done";
type Answers = Record<string, string>;
type Seconds = Record<string, number>;

const AUTOSAVE_MS = 800;

function wordCount(value: string): number {
  const trimmed = value.trim();
  return trimmed ? trimmed.split(/\s+/).length : 0;
}

export function AttemptSitting({
  attempt,
  course,
  paper,
  questions,
  savedAnswers,
  structure,
  onReload,
}: {
  attempt: ExamAttempt;
  course: Course | null;
  paper: Paper;
  questions: Question[];
  savedAnswers: Answer[];
  structure: PaperStructure | null;
  onReload: () => void;
}) {
  const { push } = useToast();
  const [answers, setAnswers] = useState<Answers>({});
  const [seconds, setSeconds] = useState<Seconds>({});
  const [activeId, setActiveId] = useState<string>(questions[0]?.id ?? "");
  const [loaded, setLoaded] = useState(false);
  const [status, setStatus] = useState<Status>("editing");
  const [now, setNow] = useState(() => attempt.startedAt);
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [progress, setProgress] = useState({ done: 0, total: questions.length });

  useStudyTimer({
    courseId: attempt.courseId,
    kind: "paper",
    enabled: status === "editing",
  });
  const [created, setCreated] = useState<Answer[]>(savedAnswers);
  const [selfSaving, setSelfSaving] = useState(false);

  const submittedRef = useRef(false);
  const autoFired = useRef(false);
  const abortRef = useRef<AbortController | null>(null);
  const activeRef = useRef(activeId);

  useEffect(() => {
    activeRef.current = activeId;
  }, [activeId]);

  const snapshot = useMemo(
    () => timerSnapshot(attempt.startedAt, attempt.durationMinutes, now),
    [attempt.startedAt, attempt.durationMinutes, now],
  );

  // Load the draft once. The paper may have been reloaded mid-sitting.
  useEffect(() => {
    let cancelled = false;
    void loadExamDraft(attempt.id).then((draft) => {
      if (cancelled) return;
      if (draft) {
        setAnswers(draft.answers
          ? Object.fromEntries(
              Object.entries(draft.answers).map(([id, value]) => [id, value.text ?? ""]),
            )
          : {});
        setSeconds(draft.answers
          ? Object.fromEntries(
              Object.entries(draft.answers).map(([id, value]) => [id, value.seconds ?? 0]),
            )
          : {});
        setSavedAt(draft.savedAt);
      } else if (savedAnswers.length) {
        setAnswers(Object.fromEntries(savedAnswers.map((answer) => [answer.questionId, answer.text])));
        setSeconds(Object.fromEntries(savedAnswers.map((answer) => [answer.questionId, answer.seconds])));
      }
      setLoaded(true);
    });
    return () => {
      cancelled = true;
    };
  }, [attempt.id, savedAnswers]);

  // One clock for the countdown and the per-question time.
  useEffect(() => {
    if (status !== "editing" && status !== "submitting") return;
    const interval = window.setInterval(() => {
      setNow(Date.now());
      const id = activeRef.current;
      if (!id) return;
      setSeconds((current) => ({ ...current, [id]: (current[id] ?? 0) + 1 }));
    }, 1000);
    return () => window.clearInterval(interval);
  }, [status]);

  // Debounced draft: a reload loses at most 800 ms of typing.
  useEffect(() => {
    if (!loaded || status !== "editing") return;
    const timer = window.setTimeout(() => {
      const at = Date.now();
      void saveExamDraft(attempt.id, {
        answers: Object.fromEntries(
          questions.map((question) => [
            question.id,
            { text: answers[question.id] ?? "", seconds: seconds[question.id] ?? 0 },
          ]),
        ),
        savedAt: at,
      })
        .then(() => setSavedAt(at))
        .catch(() => {});
    }, AUTOSAVE_MS);
    return () => window.clearTimeout(timer);
  }, [answers, seconds, attempt.id, loaded, questions, status]);

  const submit = useCallback(async (skipAi = false) => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setStatus("submitting");
    setError(null);

    try {
      // Every answer is written in one transaction (invariant 1). Answers
      // already created by a failed earlier submit are reused.
      const existing = new Set(created.map((answer) => answer.questionId));
      const missing = questions.filter((question) => !existing.has(question.id));
      const createdRows = missing.length
        ? await createAttemptAnswers(
            missing.map((question) => ({
              questionId: question.id,
              courseId: attempt.courseId,
              text: answers[question.id] ?? "",
              seconds: seconds[question.id] ?? 0,
              markTotal: question.marks,
              attemptId: attempt.id,
            })),
          )
        : [];
      const allAnswers = [...created, ...createdRows];
      setCreated(allAnswers);
      const createdAt = new Map(allAnswers.map((answer) => [answer.questionId, answer]));

      const hasKey = !skipAi && Boolean(await getAiKey());
      if (!hasKey) {
        setStatus("self");
        push({
          title: "Submitted.",
          description: "No key is set, so mark against the rubric. Every answer is saved.",
          tone: "info",
        });
        return;
      }

      setStatus("marking");
      const controller = new AbortController();
      abortRef.current = controller;
      let awarded = 0;
      let failed: string | null = null;
      const total = questions.filter((q) => (answers[q.id] ?? "").trim().length > 0).length;
      let done = 0;
      setProgress({ done: 0, total });

      for (const question of questions) {
        if (controller.signal.aborted) break;
        const text = answers[question.id] ?? "";
        const answer = createdAt.get(question.id);
        if (!text.trim() || !answer) continue;
        const context = await markingContext(question);
        const run = await markQuestionWithAi({
          question,
          answerText: text,
          courseTitle: context.courseTitle,
          topicTitle: context.topicTitle,
          signal: controller.signal,
        });
        done += 1;
        setProgress({ done, total });
        if (!run.ok) {
          failed = run.reason;
          break;
        }
        await writeAnswerMarking(answer.id, {
          markAwarded: run.marking.total,
          criterionMarks: run.marking.criterionMarks,
          feedback: {
            summary: run.marking.summary,
            quoted: run.marking.quoted,
            nextStep: run.marking.nextStep,
          },
          errorKinds: run.marking.errorKinds,
          markedBy: "ai",
          isEstimate: true,
          rawResponseId: run.rawResponseId,
        });
        awarded += run.marking.total;
      }

      if (failed) {
        setStatus("self");
        push({
          title: "AI marking stopped.",
          description: `${failed} The answers are saved; mark them yourself.`,
          tone: "warning",
        });
        return;
      }

      await finishAttemptOnce(attempt.id, {
        markAwarded: Math.round(awarded * 2) / 2,
        markedBy: "ai",
      });
      await clearExamDraft(attempt.id);
      setStatus("done");
      onReload();
    } catch (cause) {
      submittedRef.current = false;
      setStatus("editing");
      setError(cause instanceof Error ? cause.message : "The paper was not submitted.");
    }
  }, [answers, attempt.courseId, attempt.id, created, onReload, push, questions, seconds]);

  // The clock submits once, at zero, and only from editing.
  useEffect(() => {
    if (!loaded) return;
    if (status === "editing" && shouldAutoSubmit(snapshot, "editing", autoFired.current)) {
      autoFired.current = true;
      push({
        title: "Time is up.",
        description: "The paper was submitted with the answers saved at the bell.",
        tone: "warning",
      });
      void submit();
    }
  }, [loaded, push, snapshot, status, submit]);

  async function startSelfMarking() {
    if (status === "editing") {
      await submit(true);
      return;
    }
    setStatus("self");
  }

  async function saveSelfMarks(rows: SelfMarkRow[]) {
    setSelfSaving(true);
    try {
      for (const row of rows) {
        await writeAnswerMarking(row.answerId, {
          markAwarded: row.markAwarded,
          criterionMarks: row.criterionMarks,
          feedback: null,
          errorKinds: [],
          markedBy: "self",
          isEstimate: false,
          rawResponseId: null,
        });
      }
      const awarded = rows.reduce((sum, row) => sum + row.markAwarded, 0);
      await finishAttemptOnce(attempt.id, { markAwarded: awarded, markedBy: "self" });
      await clearExamDraft(attempt.id);
      onReload();
    } catch {
      push({ title: "The marks were not saved.", description: "Try again.", tone: "warning" });
    } finally {
      setSelfSaving(false);
    }
  }

  if (status === "self" || status === "marking") {
    if (status === "marking") {
      return (
        <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-20 text-center">
          <Loader2 aria-hidden="true" className="size-6 animate-spin text-primary" />
          <h1 className="mt-4 font-heading text-2xl font-semibold">Marking the paper.</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            {progress.done} of {progress.total || questions.length} answered questions marked.
            Every mark is an estimate, labelled as one.
          </p>
          <div
            aria-label="Marking progress"
            aria-valuemax={progress.total || questions.length}
            aria-valuemin={0}
            aria-valuenow={progress.done}
            className="mt-6 h-1.5 w-full max-w-sm overflow-hidden rounded-full bg-muted"
            role="progressbar"
          >
            <div
              className="h-full origin-left rounded-full bg-primary transition-transform duration-(--motion-short) ease-(--motion-ease-in-out) motion-reduce:transition-none"
              style={{ transform: `scaleX(${progress.total ? progress.done / progress.total : 0})` }}
            />
          </div>
          <div className="mt-6 flex gap-2">
            <Button
              onClick={() => {
                abortRef.current?.abort();
                setStatus("self");
              }}
              variant="outline"
            >
              Stop and self-mark
            </Button>
          </div>
          <p className="mt-4 max-w-sm text-2xs text-muted-foreground">
            Stopping ends the request to the provider. Marks already written stay on their answers.
          </p>
        </div>
      );
    }
    return (
      <SelfMarkForm
        answers={created}
        error={error}
        onSave={saveSelfMarks}
        questions={questions}
        saving={selfSaving}
      />
    );
  }

  if (status === "done") {
    return (
      <div className="mx-auto flex w-full max-w-2xl flex-col items-center px-4 py-20 text-center">
        <CheckCircle2 aria-hidden="true" className="size-7 text-success" />
        <h1 className="mt-4 font-heading text-2xl font-semibold">Submitted once.</h1>
        <p className="mt-2 text-sm text-muted-foreground">Opening the results…</p>
      </div>
    );
  }

  const answeredCount = questions.filter((question) => (answers[question.id] ?? "").trim()).length;
  const answeredTotal = summariseAttempt({ questions, answers: created, structure });

  return (
    <div className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <Eyebrow>
            {course?.title ?? "Paper"} · {formatLongDate(new Date(attempt.startedAt))}
          </Eyebrow>
          <h1 className="mt-1.5 font-heading text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
            {paper.title}
          </h1>
          <p className="mt-1.5 text-sm text-muted-foreground">
            {questions.length} questions · {attempt.markTotal} marks · submit once at the end.
          </p>
        </div>
        <Link className={buttonVariants({ variant: "ghost" })} href="/exams">
          Save and leave
        </Link>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_15rem] lg:items-start">
        <div className="min-w-0">
          <ol className="space-y-4">
            {questions.map((question, index) => {
              const value = answers[question.id] ?? "";
              return (
                <li key={question.id}>
                  <Panel
                    className={cn(
                      "overflow-hidden",
                      activeId === question.id && "border-primary/35",
                    )}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 px-4 py-3">
                      <div className="flex min-w-0 items-start gap-3">
                        <span className="font-mono text-xs tabular-nums text-muted-foreground">
                          {String(index + 1).padStart(2, "0")}
                        </span>
                        <p className="text-sm leading-6 font-medium">{question.prompt}</p>
                      </div>
                      <span className="shrink-0 font-mono text-2xs tabular-nums text-muted-foreground">
                        {question.marks} marks
                      </span>
                    </div>
                    <div className="px-4 py-3">
                      <label className="sr-only" htmlFor={`answer-${question.id}`}>
                        Answer to question {index + 1}
                      </label>
                      <Textarea
                        className="min-h-36 leading-7"
                        id={`answer-${question.id}`}
                        onBlur={() => void saveExamDraftNow()}
                        onChange={(event) => {
                          const text = event.target.value;
                          setActiveId(question.id);
                          setAnswers((current) => ({ ...current, [question.id]: text }));
                        }}
                        onFocus={() => setActiveId(question.id)}
                        placeholder="Write your answer. Work is saved as you type."
                        value={value}
                      />
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-2xs text-muted-foreground">
                        <span className="font-mono tabular-nums">
                          {wordCount(value)} words
                        </span>
                        <span className="flex items-center gap-1">
                          {question.type === "extended"
                            ? "Extended response"
                            : question.type === "mc"
                              ? "Multiple choice"
                              : "Short answer"}
                        </span>
                      </div>
                    </div>
                  </Panel>
                </li>
              );
            })}
          </ol>
        </div>

        <aside className="space-y-3 lg:sticky lg:top-20">
          <Panel className={cn("px-4 py-4", snapshot.warning && "border-warning/40")}>
            <p className="flex items-center gap-1.5 text-2xs tracking-eyebrow text-muted-foreground uppercase">
              <Clock aria-hidden="true" className="size-3.5" />
              Time left
            </p>
            <p
              className={cn(
                "mt-1 font-mono text-3xl font-semibold tabular-nums",
                snapshot.warning && "text-warning",
              )}
              role="timer"
            >
              {formatCountdown(snapshot.remainingMs)}
            </p>
            <div className="mt-2 h-1 overflow-hidden rounded-full bg-muted">
              <div
                className={cn(
                  "h-full origin-left rounded-full transition-transform duration-(--motion-short) ease-(--motion-ease-in-out) motion-reduce:transition-none",
                  snapshot.warning ? "bg-warning" : "bg-primary",
                )}
                style={{ transform: `scaleX(${1 - snapshot.progress})` }}
              />
            </div>
            <p className="mt-2 text-2xs leading-4 text-muted-foreground">
              {attempt.durationMinutes} minutes allowed. The clock keeps its own record, so a reload
              cannot add time.
            </p>
          </Panel>

          <Panel className="px-4 py-4">
            <p className="text-2xs tracking-eyebrow text-muted-foreground uppercase">Questions</p>
            <div className="mt-2 grid grid-cols-6 gap-1.5">
              {questions.map((question, index) => {
                const answered = Boolean((answers[question.id] ?? "").trim());
                return (
                  <button
                    aria-label={`Question ${index + 1}${answered ? ", answered" : ", unanswered"}`}
                    className={cn(
                      "flex size-7 items-center justify-center rounded border font-mono text-2xs tabular-nums transition-colors duration-(--motion-micro)",
                      answered
                        ? "border-success/40 bg-success/10 text-success"
                        : "border-border/70 text-muted-foreground hover:border-foreground/30",
                      activeId === question.id && "ring-1 ring-primary/60",
                    )}
                    key={question.id}
                    onClick={() => {
                      setActiveId(question.id);
                      document
                        .getElementById(`answer-${question.id}`)
                        ?.scrollIntoView({ block: "center", behavior: "smooth" });
                    }}
                    type="button"
                  >
                    {index + 1}
                  </button>
                );
              })}
            </div>
            <p className="mt-3 font-mono text-2xs tabular-nums text-muted-foreground">
              {answeredCount} / {questions.length} answered
            </p>
            {savedAt ? (
              <p className="mt-1 text-2xs text-muted-foreground">
                Draft saved{" "}
                {new Intl.DateTimeFormat("en-AU", {
                  hour: "numeric",
                  minute: "2-digit",
                }).format(new Date(savedAt))}
              </p>
            ) : (
              <p className="mt-1 text-2xs text-muted-foreground">Draft saves as you type.</p>
            )}
            <Button
              className="mt-3 w-full"
              disabled={status !== "editing"}
              onClick={() => setConfirmOpen(true)}
              size="lg"
            >
              <Send aria-hidden="true" />
              Submit paper
            </Button>
            <Button
              className="mt-2 w-full"
              onClick={() => void startSelfMarking()}
              size="sm"
              variant="ghost"
            >
              Self-mark without AI
            </Button>
          </Panel>

          {error ? (
            <p
              className="rounded-lg border border-destructive/30 bg-destructive/[0.06] px-3 py-2.5 text-xs"
              role="alert"
            >
              {error}
            </p>
          ) : null}

          {snapshot.warning ? (
            <p className="flex items-start gap-2 rounded-lg border border-warning/35 bg-warning/[0.07] px-3 py-2.5 text-2xs leading-5 text-foreground/90">
              <TriangleAlert aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-warning" />
              Five minutes left. Finish the answer you are on, then submit.
            </p>
          ) : null}

          {answeredTotal.marked > 0 ? (
            <p className="px-1 text-2xs text-muted-foreground">
              {answeredTotal.marked} questions carry a mark.
            </p>
          ) : null}
        </aside>
      </div>

      <Dialog open={confirmOpen} onOpenChange={setConfirmOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Submit this paper?</DialogTitle>
            <DialogDescription>
              Submitting is once. You cannot edit an answer afterwards, and marking begins at the
              end, like the real paper.
            </DialogDescription>
          </DialogHeader>
          <p className="text-sm">
            {answeredCount} of {questions.length} questions have an answer.
            {answeredCount < questions.length
              ? ` ${questions.length - answeredCount} will be submitted blank.`
              : ""}
          </p>
          <DialogFooter>
            <Button onClick={() => setConfirmOpen(false)} variant="ghost">
              Keep editing
            </Button>
            <Button
              onClick={() => {
                setConfirmOpen(false);
                void submit();
              }}
            >
              Submit once
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );

  async function saveExamDraftNow() {
    const at = Date.now();
    try {
      await saveExamDraft(attempt.id, {
        answers: Object.fromEntries(
          questions.map((question) => [
            question.id,
            { text: answers[question.id] ?? "", seconds: seconds[question.id] ?? 0 },
          ]),
        ),
        savedAt: at,
      });
      setSavedAt(at);
    } catch {
      // The debounced save will try again; the text stays in the textarea.
    }
  }
}
