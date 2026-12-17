"use client";

import { Loader2, PenLine } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Answer, CriterionMark, Question } from "@/lib/db/manan/schema";
import { cn } from "@/lib/utils";
import { Eyebrow, Panel } from "../../_components/exam-ui";

export type SelfMarkRow = {
  answerId: string;
  markAwarded: number;
  criterionMarks: CriterionMark[];
};

/**
 * Self-marking, with the rubric in front of the learner. One input per
 * criterion, so the total is the rubric's total and nothing is invented.
 */
export function SelfMarkForm({
  questions,
  answers,
  error,
  saving,
  onSave,
}: {
  questions: Question[];
  answers: Answer[];
  error?: string | null;
  saving: boolean;
  onSave: (rows: SelfMarkRow[]) => void;
}) {
  const [marks, setMarks] = useState<Record<string, Record<string, string>>>(() => {
    const initial: Record<string, Record<string, string>> = {};
    for (const question of questions) {
      const answer = answers.find((row) => row.questionId === question.id);
      initial[question.id] = {};
      for (const criterion of question.criteria) {
        const found = answer?.criterionMarks.find(
          (mark) => mark.criterionId === criterion.id,
        );
        initial[question.id][criterion.id] = String(found?.awarded ?? 0);
      }
    }
    return initial;
  });

  const answerByQuestion = useMemo(
    () => new Map(answers.map((answer) => [answer.questionId, answer])),
    [answers],
  );

  function rowFor(question: Question): SelfMarkRow | null {
    const answer = answerByQuestion.get(question.id);
    if (!answer) return null;
    const criterionMarks: CriterionMark[] = question.criteria.map((criterion) => {
      const raw = Number(marks[question.id]?.[criterion.id] ?? 0);
      const value = Number.isFinite(raw) ? raw : 0;
      return {
        criterionId: criterion.id,
        awarded: Math.min(criterion.marks, Math.max(0, Math.round(value * 2) / 2)),
      };
    });
    return {
      answerId: answer.id,
      markAwarded: criterionMarks.reduce((sum, mark) => sum + mark.awarded, 0),
      criterionMarks,
    };
  }

  const rows = questions.map(rowFor).filter((row): row is SelfMarkRow => row !== null);
  const awarded = rows.reduce((sum, row) => sum + row.markAwarded, 0);
  const total = questions.reduce((sum, question) => sum + question.marks, 0);

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Eyebrow>Self-marking</Eyebrow>
          <h1 className="mt-1.5 font-heading text-2xl font-semibold tracking-[-0.03em]">
            Mark against the rubric.
          </h1>
          <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted-foreground">
            Read the criteria, then award each one. This mark is yours, not an estimate. You can
            change it later, and the change is recorded.
          </p>
        </div>
        <div className="rounded-xl border border-border/70 bg-card/40 px-4 py-3 text-right">
          <p className="text-2xs tracking-eyebrow text-muted-foreground uppercase">Running total</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">
            {awarded}
            <span className="text-sm font-normal text-muted-foreground"> / {total}</span>
          </p>
        </div>
      </div>

      {error ? (
        <p
          className="mt-5 rounded-lg border border-warning/35 bg-warning/[0.07] px-3 py-2.5 text-xs leading-5 text-foreground/90"
          role="status"
        >
          {error}
        </p>
      ) : null}

      <ol className="mt-6 space-y-4">
        {questions.map((question, index) => {
          const answer = answerByQuestion.get(question.id);
          return (
            <li key={question.id}>
              <Panel className="overflow-hidden">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border/60 px-4 py-3">
                  <div className="flex min-w-0 items-start gap-2.5">
                    <span className="font-mono text-2xs tabular-nums text-muted-foreground">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <p className="text-sm leading-6 font-medium">{question.prompt}</p>
                  </div>
                  <span className="font-mono text-2xs tabular-nums text-muted-foreground">
                    {question.marks} marks
                  </span>
                </div>

                <div className="grid gap-4 px-4 py-4 sm:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
                  <div>
                    <p className="text-2xs tracking-eyebrow text-muted-foreground uppercase">
                      Your answer
                    </p>
                    {answer && answer.text.trim() ? (
                      <p className="mt-1.5 max-h-48 overflow-y-auto text-xs leading-6 whitespace-pre-wrap text-foreground/85">
                        {answer.text}
                      </p>
                    ) : (
                      <p className="mt-1.5 text-xs text-muted-foreground">
                        This question was left unanswered.
                      </p>
                    )}
                    {question.modelAnswer ? (
                      <details className="mt-3 rounded-lg border border-border/70 bg-muted/30 px-3 py-2">
                        <summary className="cursor-pointer text-2xs font-medium text-muted-foreground hover:text-foreground">
                          Model answer
                        </summary>
                        <p className="mt-1.5 text-xs leading-5 text-foreground/85">
                          {question.modelAnswer}
                        </p>
                      </details>
                    ) : null}
                  </div>

                  <div className="space-y-2">
                    <p className="text-2xs tracking-eyebrow text-muted-foreground uppercase">
                      Rubric
                    </p>
                    {question.criteria.map((criterion) => {
                      const value = marks[question.id]?.[criterion.id] ?? "0";
                      const rowTotal = question.criteria.reduce((sum, entry) => {
                        const next = Number(marks[question.id]?.[entry.id] ?? 0);
                        return sum + (Number.isFinite(next) ? next : 0);
                      }, 0);
                      return (
                        <div
                          className="rounded-lg border border-border/70 px-3 py-2"
                          key={criterion.id}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <p className="text-xs leading-5 text-foreground/90">{criterion.text}</p>
                            <span className="shrink-0 font-mono text-2xs tabular-nums text-muted-foreground">
                              {Math.round(rowTotal * 10) / 10} / {question.marks}
                            </span>
                          </div>
                          <div className="mt-2 flex items-center gap-2">
                            <label
                              className="text-2xs text-muted-foreground"
                              htmlFor={`self-${question.id}-${criterion.id}`}
                            >
                              Awarded
                            </label>
                            <Input
                              className="h-7 w-20 font-mono text-xs tabular-nums"
                              id={`self-${question.id}-${criterion.id}`}
                              max={criterion.marks}
                              min={0}
                              onChange={(event) =>
                                setMarks((current) => ({
                                  ...current,
                                  [question.id]: {
                                    ...current[question.id],
                                    [criterion.id]: event.target.value,
                                  },
                                }))
                              }
                              step={0.5}
                              type="number"
                              value={value}
                            />
                            <span className="text-2xs text-muted-foreground">
                              of {criterion.marks}
                            </span>
                          </div>
                        </div>
                      );
                    })}
                    <p
                      className={cn(
                        "text-right font-mono text-xs tabular-nums",
                        (rowFor(question)?.markAwarded ?? 0) > question.marks
                          ? "text-destructive"
                          : "text-foreground",
                      )}
                    >
                      {rowFor(question)?.markAwarded ?? 0} / {question.marks}
                    </p>
                  </div>
                </div>
              </Panel>
            </li>
          );
        })}
      </ol>

      <div className="sticky bottom-4 mt-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border/70 bg-popover/95 px-4 py-3 shadow-sm backdrop-blur">
        <p className="text-xs text-muted-foreground">
          {rows.length} answers · {total} marks available
        </p>
        <Button loading={saving} onClick={() => onSave(rows)}>
          {saving ? <Loader2 aria-hidden="true" className="animate-spin" /> : <PenLine aria-hidden="true" />}
          Save marks and finish
        </Button>
      </div>
    </div>
  );
}
