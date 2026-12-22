"use client";

import { Check, Lightbulb, Quote } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { Answer, CriterionMark, ErrorKind, Question } from "@/lib/database/manan/schema";
import { ERROR_KIND_META } from "@/features/practice/services/errors";
import { ESTIMATE_LABEL } from "@/features/practice/services/marking";
import { cn } from "@/utils/cn";
import { EstimateNote, MarkBadge, Panel, PanelHeader } from "./ui";

/** Six toggles, one closed list. The learner can always change a tag. */
export function ErrorKindPicker({
  selected,
  onToggle,
  label = "Error kinds",
}: {
  selected: ErrorKind[];
  onToggle: (kind: ErrorKind) => void;
  label?: string;
}) {
  return (
    <fieldset>
      <legend className="text-xs font-medium">{label}</legend>
      <p className="mt-0.5 text-2xs leading-5 text-muted-foreground">
        Tag every mistake the answer makes. Tag more than one when it earns it.
      </p>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {ERROR_KIND_META.map((meta) => {
          const active = selected.includes(meta.kind);
          return (
            <button
              aria-pressed={active}
              className={cn(
                "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-2.5 py-1 text-2xs font-medium transition-[color,background-color,border-color] duration-(--motion-micro)",
                active
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border/70 text-muted-foreground hover:border-foreground/30 hover:text-foreground",
              )}
              key={meta.kind}
              onClick={() => onToggle(meta.kind)}
              title={meta.description}
              type="button"
            >
              {active ? <Check aria-hidden="true" className="size-3" /> : null}
              {meta.label}
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

/** The marked result. The estimate label sits at the top and by the number. */
export function MarkResult({
  question,
  answer,
  onToggleError,
  onEditMark,
}: {
  question: Question;
  answer: Answer;
  onToggleError: (kind: ErrorKind, on: boolean) => void;
  onEditMark: (mark: number) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [draftMark, setDraftMark] = useState(String(answer.markAwarded ?? 0));

  const criterionMarks = useMemo(() => {
    const map = new Map<string, CriterionMark>();
    answer.criterionMarks.forEach((mark) => map.set(mark.criterionId, mark));
    return map;
  }, [answer.criterionMarks]);

  return (
    <Panel className="overflow-hidden">
      {answer.isEstimate ? (
        <div className="flex items-center gap-2 border-b border-warning/30 bg-warning/[0.07] px-5 py-2.5">
          <span className="text-2xs font-medium tracking-wide text-warning uppercase">
            {ESTIMATE_LABEL}
          </span>
        </div>
      ) : null}

      <div className="flex flex-wrap items-start justify-between gap-4 px-5 py-5">
        <div>
          <div className="flex items-center gap-2">
            <p className="text-2xs font-medium tracking-eyebrow text-primary uppercase">
              {answer.markedBy === "ai" ? "Marked by AI" : "Self-marked"}
            </p>
            {answer.isEstimate ? <EstimateNote compact /> : null}
          </div>
          <div className="mt-1.5">
            <MarkBadge
              awarded={answer.markAwarded}
              estimate={answer.isEstimate}
              size="lg"
              total={question.marks}
            />
          </div>
        </div>
        <Button
          className="min-h-11"
          onClick={() => setEditing((value) => !value)}
          size="xs"
          variant="ghost"
        >
          Change mark
        </Button>
      </div>

      {editing ? (
        <div className="flex flex-wrap items-end gap-2 border-t border-border/60 px-5 py-3">
          <div className="space-y-1">
            <label className="text-2xs text-muted-foreground" htmlFor="override-mark">
              Your mark out of {question.marks}
            </label>
            <Input
              className="w-24 font-mono tabular-nums"
              id="override-mark"
              max={question.marks}
              min={0}
              onChange={(event) => setDraftMark(event.target.value)}
              step={0.5}
              type="number"
              value={draftMark}
            />
          </div>
          <Button
            className="min-h-11"
            onClick={() => {
              const value = Number(draftMark);
              if (!Number.isFinite(value)) return;
              onEditMark(Math.min(question.marks, Math.max(0, value)));
              setEditing(false);
            }}
            size="sm"
            variant="outline"
          >
            Save mark
          </Button>
          <p className="text-2xs text-muted-foreground">
            An override is kept with a timestamp. The original mark stays in the record.
          </p>
        </div>
      ) : null}

      <div className="border-t border-border/60 px-5 py-4">
        <h3 className="text-xs font-medium">Against the rubric</h3>
        <ul className="mt-2 divide-y divide-border/50">
          {question.criteria.map((criterion) => {
            const mark = criterionMarks.get(criterion.id);
            const awarded = mark?.awarded ?? 0;
            return (
              <li className="flex items-start justify-between gap-4 py-2" key={criterion.id}>
                <span className="text-sm leading-6 text-foreground/90">{criterion.text}</span>
                <span className="shrink-0 font-mono text-xs tabular-nums text-muted-foreground">
                  {awarded} / {criterion.marks}
                </span>
              </li>
            );
          })}
        </ul>
      </div>

      {answer.feedback ? (
        <div className="space-y-4 border-t border-border/60 px-5 py-4">
          <div>
            <h3 className="flex items-center gap-1.5 text-xs font-medium">
              <Quote aria-hidden="true" className="size-3.5 text-muted-foreground" />
              From your answer
            </h3>
            <blockquote className="mt-2 rounded-lg border border-border/60 bg-surface-2/60 px-3 py-2 text-sm leading-6 text-foreground/85 italic">
              “{answer.feedback.quoted}”
            </blockquote>
          </div>
          <div className="rounded-lg border border-primary/25 bg-primary/[0.04] px-3.5 py-3">
            <p className="flex items-center gap-1.5 text-xs font-medium text-primary">
              <Lightbulb aria-hidden="true" className="size-3.5" />
              Next step
            </p>
            <p className="mt-1 text-sm leading-6 text-foreground/90">{answer.feedback.nextStep}</p>
          </div>
          {answer.feedback.summary ? (
            <p className="text-sm leading-6 text-muted-foreground">{answer.feedback.summary}</p>
          ) : null}
        </div>
      ) : null}

      <div className="border-t border-border/60 px-5 py-4">
        <ErrorKindPicker
          label="Your error tags"
          onToggle={(kind) => onToggleError(kind, !answer.errorKinds.includes(kind))}
          selected={answer.errorKinds}
        />
      </div>
    </Panel>
  );
}

/** The non-AI path: the learner marks against the criteria, and keeps the record. */
export function SelfMarkForm({
  question,
  initialErrorKinds,
  onSubmit,
  onCancel,
  saving,
}: {
  question: Question;
  initialErrorKinds: ErrorKind[];
  onSubmit: (input: { criterionMarks: CriterionMark[]; errorKinds: ErrorKind[] }) => void;
  onCancel: () => void;
  saving: boolean;
}) {
  const [marks, setMarks] = useState<Record<string, string>>(() =>
    Object.fromEntries(question.criteria.map((criterion) => [criterion.id, "0"])),
  );
  const [errorKinds, setErrorKinds] = useState<ErrorKind[]>(initialErrorKinds);

  const total = question.criteria.reduce(
    (sum, criterion) => sum + (Number(marks[criterion.id]) || 0),
    0,
  );

  return (
    <Panel>
      <PanelHeader
        detail="No key needed. You are the marker, and the record says so."
        title="Mark your answer"
      />
      <div className="space-y-4 px-5 py-4">
        {question.modelAnswer ? (
          <div>
            <h3 className="text-xs font-medium">Model answer</h3>
            <p className="mt-1.5 whitespace-pre-wrap text-sm leading-7 text-foreground/85">
              {question.modelAnswer}
            </p>
          </div>
        ) : (
          <p className="rounded-lg border border-border/70 bg-muted/30 px-3 py-2 text-xs leading-5 text-muted-foreground">
            This question has no model answer. Mark against the criteria below.
          </p>
        )}

        <div>
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-xs font-medium">Criteria</h3>
            <span
              className={cn(
                "font-mono text-xs tabular-nums",
                total === question.marks ? "text-success" : "text-muted-foreground",
              )}
            >
              {total} / {question.marks}
            </span>
          </div>
          <ul className="mt-2 space-y-2">
            {question.criteria.map((criterion) => (
              <li className="flex items-center gap-3" key={criterion.id}>
                <span className="min-w-0 flex-1 text-sm leading-6">{criterion.text}</span>
                <Input
                  aria-label={`${criterion.text} mark, out of ${criterion.marks}`}
                  className="min-h-11 w-20 shrink-0 font-mono tabular-nums"
                  max={criterion.marks}
                  min={0}
                  onChange={(event) =>
                    setMarks((current) => ({ ...current, [criterion.id]: event.target.value }))
                  }
                  step={0.5}
                  type="number"
                  value={marks[criterion.id]}
                />
                <span className="w-8 shrink-0 font-mono text-2xs text-muted-foreground tabular-nums">
                  / {criterion.marks}
                </span>
              </li>
            ))}
          </ul>
          <div className="mt-2 flex gap-2">
            <Button
              className="min-h-11"
              onClick={() =>
                setMarks(
                  Object.fromEntries(
                    question.criteria.map((criterion) => [criterion.id, String(criterion.marks)]),
                  ),
                )
              }
              size="xs"
              type="button"
              variant="ghost"
            >
              Full marks
            </Button>
            <Button
              className="min-h-11"
              onClick={() =>
                setMarks(Object.fromEntries(question.criteria.map((criterion) => [criterion.id, "0"])))
              }
              size="xs"
              type="button"
              variant="ghost"
            >
              Clear
            </Button>
          </div>
        </div>

        <ErrorKindPicker
          onToggle={(kind) =>
            setErrorKinds((current) =>
              current.includes(kind)
                ? current.filter((entry) => entry !== kind)
                : [...current, kind],
            )
          }
          selected={errorKinds}
        />

        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border/60 pt-4">
          <Button
            className="min-h-11"
            onClick={onCancel}
            size="sm"
            type="button"
            variant="ghost"
          >
            Cancel
          </Button>
          <Button
            className="min-h-11"
            loading={saving}
            onClick={() =>
              onSubmit({
                criterionMarks: question.criteria.map((criterion) => ({
                  criterionId: criterion.id,
                  awarded: Math.min(
                    criterion.marks,
                    Math.max(0, Number(marks[criterion.id]) || 0),
                  ),
                })),
                errorKinds,
              })
            }
            type="button"
          >
            Save this mark
          </Button>
        </div>
      </div>
    </Panel>
  );
}
