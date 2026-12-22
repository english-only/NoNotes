"use client";

import { Loader2, Plus, Trash2 } from "lucide-react";
import { useEffect, useState } from "react";

import { useToast } from "@/components/ui/toast";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
  addQuestions,
  deleteQuestion,
  updateQuestion,
} from "@/lib/database/manan/repositories";
import type { Paper, Question, QuestionType } from "@/lib/database/manan/schema";
import {
  criteriaForQuestion,
  emptyStructure,
  normalizeStructure,
  type PaperStructure,
} from "@/features/exams/services/paper";
import { savePaperStructure } from "@/features/exams/services/store";
import { Field, Panel } from "./exam-ui";

type Draft = { prompt: string; marks: number; type: QuestionType };

const TYPES: Array<{ value: QuestionType; label: string }> = [
  { value: "mc", label: "Multiple choice" },
  { value: "short", label: "Short answer" },
  { value: "extended", label: "Extended response" },
];

/**
 * The paper as stored: edit a prompt, marks or type, change the duration, add
 * a question, remove one. Every change is written through the question
 * repository, so the practice screens see the same data.
 */
export function PaperStructureDialog({
  open,
  onOpenChange,
  paper,
  questions,
  structure,
  onChanged,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  paper: Paper | null;
  questions: Question[];
  structure: PaperStructure | null;
  onChanged: () => void;
}) {
  const { push } = useToast();
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [duration, setDuration] = useState(120);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [newPrompt, setNewPrompt] = useState("");
  const [newMarks, setNewMarks] = useState(3);
  const [newType, setNewType] = useState<QuestionType>("short");
  const [adding, setAdding] = useState(false);

  // Drafts mirror the current questions when the dialog opens.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!open) return;
    setDrafts(
      Object.fromEntries(
        questions.map((question) => [
          question.id,
          { prompt: question.prompt, marks: question.marks, type: question.type },
        ]),
      ),
    );
    setDuration(structure?.durationMinutes ?? 120);
    setError(null);
    setSaving(false);
    setConfirmDelete(null);
    setNewPrompt("");
    setNewMarks(3);
    setNewType("short");
  }, [open, questions, structure]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const totalMarks = questions.reduce(
    (sum, question) => sum + (drafts[question.id]?.marks ?? question.marks),
    0,
  );

  async function save() {
    if (!paper) return;
    setSaving(true);
    setError(null);
    try {
      const changed = questions.filter((question) => {
        const draft = drafts[question.id];
        return (
          draft &&
          (draft.prompt !== question.prompt ||
            draft.marks !== question.marks ||
            draft.type !== question.type)
        );
      });
      await Promise.all(
        changed.map((question) =>
          updateQuestion(question.id, {
            prompt: drafts[question.id].prompt.trim() || question.prompt,
            marks: Math.min(50, Math.max(1, Math.round(drafts[question.id].marks) || 1)),
            type: drafts[question.id].type,
          }),
        ),
      );

      const fallback = emptyStructure(paper.title);
      const base: PaperStructure = structure ?? {
        ...fallback,
        sections: [
          {
            ...fallback.sections[0],
            questions: questions.map((question, index) => ({
              id: question.id,
              number: String(index + 1),
              prompt: question.prompt,
              marks: question.marks,
              type: question.type,
              sectionTitle: fallback.sections[0].title,
              modelAnswer: question.modelAnswer,
            })),
          },
        ],
      };
      await savePaperStructure(
        paper.id,
        normalizeStructure({ ...base, durationMinutes: duration }),
      );
      push({
        title: "Paper updated",
        description: `${questions.length} questions, ${totalMarks} marks.`,
        tone: "success",
      });
      onChanged();
      onOpenChange(false);
    } catch {
      setError("The changes could not be saved. Your edits are still on screen.");
    } finally {
      setSaving(false);
    }
  }

  async function remove(questionId: string) {
    if (!paper) return;
    try {
      await deleteQuestion(questionId);
      setDrafts((current) => {
        const next = { ...current };
        delete next[questionId];
        return next;
      });
      setConfirmDelete(null);
      push({
        title: "Question removed",
        description: "It is hidden from the paper. Existing answers stay in the record.",
      });
      onChanged();
    } catch {
      setError("The question could not be removed.");
    }
  }

  async function add() {
    if (!paper || newPrompt.trim().length < 4) {
      setError("Write the question prompt first.");
      return;
    }
    setAdding(true);
    setError(null);
    try {
      await addQuestions([
        {
          courseId: paper.courseId,
          paperId: paper.id,
          prompt: newPrompt.trim(),
          type: newType,
          marks: Math.min(50, Math.max(1, Math.round(newMarks) || 1)),
          criteria: criteriaForQuestion(newMarks, newPrompt),
          origin: "imported",
        },
      ]);
      setNewPrompt("");
      setNewMarks(3);
      push({ title: "Question added", tone: "success" });
      onChanged();
    } catch {
      setError("The question could not be added.");
    } finally {
      setAdding(false);
    }
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="max-h-[88dvh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>Paper structure</DialogTitle>
          <DialogDescription>
            {paper?.title ?? "Paper"} · {questions.length} questions · {totalMarks} marks
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <Field
            hint="Changing the duration does not change an attempt already in progress."
            htmlFor="structure-duration"
            label="Time allowed"
          >
            <div className="relative max-w-40">
              <Input
                className="font-mono tabular-nums"
                id="structure-duration"
                max={360}
                min={5}
                onChange={(event) => setDuration(Number(event.target.value))}
                step={5}
                type="number"
                value={duration}
              />
              <span className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 text-2xs text-muted-foreground">
                minutes
              </span>
            </div>
          </Field>

          <div className="space-y-3">
            {questions.length === 0 ? (
              <p className="rounded-lg border border-warning/30 bg-warning/[0.06] px-3 py-2.5 text-xs text-foreground/90">
                No questions yet. Add the first one below, or import the paper again.
              </p>
            ) : null}

            {questions.map((question, index) => {
              const draft = drafts[question.id] ?? {
                prompt: question.prompt,
                marks: question.marks,
                type: question.type,
              };
              return (
                <Panel className="p-3" key={question.id}>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-2xs tabular-nums text-muted-foreground">
                      {String(index + 1).padStart(2, "0")}
                    </span>
                    <span className="text-2xs text-muted-foreground">
                      {TYPES.find((type) => type.value === draft.type)?.label}
                    </span>
                    <div className="ml-auto flex items-center gap-1.5">
                      <label className="sr-only" htmlFor={`structure-marks-${question.id}`}>
                        Marks for question {index + 1}
                      </label>
                      <Input
                        className="h-7 w-16 font-mono text-xs tabular-nums"
                        id={`structure-marks-${question.id}`}
                        max={50}
                        min={1}
                        onChange={(event) =>
                          setDrafts((current) => ({
                            ...current,
                            [question.id]: { ...draft, marks: Number(event.target.value) },
                          }))
                        }
                        type="number"
                        value={draft.marks}
                      />
                      <label className="sr-only" htmlFor={`structure-type-${question.id}`}>
                        Type for question {index + 1}
                      </label>
                      <select
                        className="h-7 rounded-md border border-input bg-transparent px-1.5 text-2xs"
                        id={`structure-type-${question.id}`}
                        onChange={(event) =>
                          setDrafts((current) => ({
                            ...current,
                            [question.id]: {
                              ...draft,
                              type: event.target.value as QuestionType,
                            },
                          }))
                        }
                        value={draft.type}
                      >
                        {TYPES.map((type) => (
                          <option key={type.value} value={type.value}>
                            {type.label}
                          </option>
                        ))}
                      </select>
                      {confirmDelete === question.id ? (
                        <div className="flex items-center gap-1">
                          <Button onClick={() => remove(question.id)} size="xs" variant="destructive">
                            Remove
                          </Button>
                          <Button onClick={() => setConfirmDelete(null)} size="xs" variant="ghost">
                            Keep
                          </Button>
                        </div>
                      ) : (
                        <Button
                          aria-label={`Remove question ${index + 1}`}
                          onClick={() => setConfirmDelete(question.id)}
                          size="icon-xs"
                          variant="ghost"
                        >
                          <Trash2 aria-hidden="true" />
                        </Button>
                      )}
                    </div>
                  </div>
                  <Textarea
                    aria-label={`Prompt for question ${index + 1}`}
                    className="mt-2 min-h-16 text-sm leading-6"
                    onChange={(event) =>
                      setDrafts((current) => ({
                        ...current,
                        [question.id]: { ...draft, prompt: event.target.value },
                      }))
                    }
                    value={draft.prompt}
                  />
                  {question.modelAnswer ? (
                    <details className="mt-2">
                      <summary className="cursor-pointer text-2xs text-muted-foreground hover:text-foreground">
                        Model answer
                      </summary>
                      <p className="mt-1 text-xs leading-5 text-foreground/80">{question.modelAnswer}</p>
                    </details>
                  ) : null}
                </Panel>
              );
            })}
          </div>

          <Panel className="p-3">
            <p className="text-xs font-medium">Add a question</p>
            <Textarea
              aria-label="New question prompt"
              className="mt-2 min-h-16 text-sm"
              onChange={(event) => setNewPrompt(event.target.value)}
              placeholder="Explain how … (4 marks)"
              value={newPrompt}
            />
            <div className="mt-2 flex flex-wrap items-end gap-2">
              <label className="text-2xs text-muted-foreground" htmlFor="new-question-marks">
                Marks
              </label>
              <Input
                className="h-7 w-16 font-mono text-xs"
                id="new-question-marks"
                max={50}
                min={1}
                onChange={(event) => setNewMarks(Number(event.target.value))}
                type="number"
                value={newMarks}
              />
              <label className="sr-only" htmlFor="new-question-type">
                New question type
              </label>
              <select
                className="h-7 rounded-md border border-input bg-transparent px-1.5 text-2xs"
                id="new-question-type"
                onChange={(event) => setNewType(event.target.value as QuestionType)}
                value={newType}
              >
                {TYPES.map((type) => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
              <Button loading={adding} onClick={add} size="sm" variant="outline">
                {adding ? <Loader2 aria-hidden="true" className="animate-spin" /> : <Plus aria-hidden="true" />}
                Add
              </Button>
            </div>
          </Panel>

          {error ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/[0.06] px-3 py-2 text-xs text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter showCloseButton={false}>
          <Button loading={saving} onClick={save}>
            {saving ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
            Save changes
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
