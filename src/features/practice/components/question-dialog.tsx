"use client";

import { Plus, Trash2 } from "lucide-react";
import { useMemo, useState } from "react";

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
import { useToast } from "@/components/ui/toast";
import { newId } from "@/utils/ids";
import type {
  Course,
  Criterion,
  Paper,
  QuestionType,
  Topic,
} from "@/lib/database/manan/schema";
import { addQuestions } from "@/lib/database/manan/repositories";
import { cn } from "@/utils/cn";
import { FieldLabel, Select } from "./ui";

const TYPE_LABELS: Record<QuestionType, string> = {
  mc: "Multiple choice",
  short: "Short answer",
  extended: "Extended response",
};

type Row = { id: string; text: string; marks: string };

type QuestionDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultCourseId?: string | null;
  defaultTopicId?: string | null;
  defaultPaperId?: string | null;
  onCreated?: (id: string) => void;
  courses: Course[];
  topicsByCourse: Record<string, Topic[]>;
  papers: Paper[];
};

/**
 * The form is keyed on `open`, so every opening starts clean without a reset
 * effect. The Dialog owns focus, Escape and the backdrop.
 */
export function QuestionDialog(props: QuestionDialogProps) {
  return (
    <Dialog onOpenChange={props.onOpenChange} open={props.open}>
      {props.open ? <QuestionForm {...props} /> : null}
    </Dialog>
  );
}

function QuestionForm({
  onOpenChange,
  defaultCourseId,
  defaultTopicId,
  defaultPaperId,
  onCreated,
  courses,
  topicsByCourse,
  papers,
}: QuestionDialogProps) {
  const toast = useToast();
  const [courseId, setCourseId] = useState(defaultCourseId ?? "");
  const [topicId, setTopicId] = useState(defaultTopicId ?? "");
  const [paperId, setPaperId] = useState(defaultPaperId ?? "");
  const [prompt, setPrompt] = useState("");
  const [type, setType] = useState<QuestionType>("short");
  const [marks, setMarks] = useState("4");
  const [modelAnswer, setModelAnswer] = useState("");
  const [rows, setRows] = useState<Row[]>([
    { id: newId(), text: "Answers the question", marks: "4" },
  ]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const topics = useMemo(
    () => (courseId ? (topicsByCourse[courseId] ?? []) : []),
    [courseId, topicsByCourse],
  );
  const coursePapers = useMemo(
    () => papers.filter((paper) => paper.courseId === courseId),
    [papers, courseId],
  );

  const totalMarks = Number(marks) || 0;
  const criteriaTotal = rows.reduce((sum, row) => sum + (Number(row.marks) || 0), 0);

  async function save() {
    if (!courseId) return setError("Choose a course.");
    if (!prompt.trim()) return setError("Write the question.");
    if (!Number.isFinite(totalMarks) || totalMarks < 1 || totalMarks > 25) {
      return setError("Marks must be between 1 and 25.");
    }
    if (rows.some((row) => !row.text.trim())) return setError("Every criterion needs a name.");
    if (criteriaTotal !== totalMarks) {
      return setError(
        `The criteria add to ${criteriaTotal} marks, but the question is ${totalMarks}.`,
      );
    }

    setSaving(true);
    const criteria: Criterion[] = rows.map((row) => ({
      id: newId(),
      text: row.text.trim(),
      marks: Number(row.marks),
    }));
    try {
      const [created] = await addQuestions([
        {
          courseId,
          topicId: topicId || null,
          paperId: paperId || null,
          prompt: prompt.trim(),
          type,
          marks: totalMarks,
          criteria,
          modelAnswer: modelAnswer.trim() || null,
          origin: "imported",
        },
      ]);
      toast.push({
        title: "Question added",
        description: "It is in the practice list.",
        tone: "success",
      });
      onCreated?.(created.id);
      onOpenChange(false);
    } catch {
      setError("The question could not be saved. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <DialogContent className="max-h-[min(90dvh,52rem)] overflow-y-auto sm:max-w-2xl">
      <DialogHeader>
        <p className="text-2xs font-medium tracking-eyebrow text-primary uppercase">Practice</p>
        <DialogTitle>Write a question</DialogTitle>
        <DialogDescription>
          Manan ships no question bank. A question you write is yours, and it can carry a model
          answer and a rubric.
        </DialogDescription>
      </DialogHeader>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <FieldLabel htmlFor="question-course">Course</FieldLabel>
          <Select
            id="question-course"
            onChange={(event) => {
              setCourseId(event.target.value);
              setTopicId("");
              setPaperId("");
            }}
            value={courseId}
          >
            <option value="">Choose a course</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <FieldLabel htmlFor="question-topic" hint="Optional">
            Topic
          </FieldLabel>
          <Select
            disabled={!courseId}
            id="question-topic"
            onChange={(event) => setTopicId(event.target.value)}
            value={topicId}
          >
            <option value="">No topic</option>
            {topics.map((topic) => (
              <option key={topic.id} value={topic.id}>
                {topic.title}
              </option>
            ))}
          </Select>
        </div>
      </div>

      <div className="space-y-1.5">
        <FieldLabel htmlFor="question-prompt">Question</FieldLabel>
        <Textarea
          id="question-prompt"
          onChange={(event) => setPrompt(event.target.value)}
          placeholder="Explain how the composer uses setting to shape the reader's response."
          rows={4}
          value={prompt}
        />
      </div>

      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1.5">
          <FieldLabel htmlFor="question-type">Type</FieldLabel>
          <Select
            id="question-type"
            onChange={(event) => setType(event.target.value as QuestionType)}
            value={type}
          >
            {Object.entries(TYPE_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </Select>
        </div>
        <div className="space-y-1.5">
          <FieldLabel htmlFor="question-marks" hint="1–25">
            Marks
          </FieldLabel>
          <Input
            id="question-marks"
            inputMode="numeric"
            max={25}
            min={1}
            onChange={(event) => {
              const next = event.target.value;
              setMarks(next);
              if (rows.length === 1) {
                setRows((current) => [{ ...current[0], marks: next }]);
              }
            }}
            type="number"
            value={marks}
          />
        </div>
      </div>

      <div className="space-y-1.5">
        <FieldLabel htmlFor="question-paper" hint="Optional">
          Paper
        </FieldLabel>
        <Select
          disabled={!courseId}
          id="question-paper"
          onChange={(event) => setPaperId(event.target.value)}
          value={paperId}
        >
          <option value="">No paper</option>
          {coursePapers.map((paper) => (
            <option key={paper.id} value={paper.id}>
              {paper.title}
            </option>
          ))}
        </Select>
      </div>

      <fieldset className="space-y-2 rounded-lg border border-border/70 px-3 py-3">
        <div className="flex items-center justify-between gap-3">
          <legend className="text-xs font-medium">Rubric</legend>
          <span
            className={cn(
              "font-mono text-2xs tabular-nums",
              criteriaTotal === totalMarks ? "text-success" : "text-warning",
            )}
          >
            {criteriaTotal} / {totalMarks} marks
          </span>
        </div>
        {rows.map((row, index) => (
          <div className="flex items-center gap-2" key={row.id}>
            <Input
              aria-label={`Criterion ${index + 1}`}
              onChange={(event) =>
                setRows((current) =>
                  current.map((entry) =>
                    entry.id === row.id ? { ...entry, text: event.target.value } : entry,
                  ),
                )
              }
              placeholder="What earns this mark"
              value={row.text}
            />
            <Input
              aria-label={`Criterion ${index + 1} marks`}
              className="w-20 shrink-0"
              min={0}
              onChange={(event) =>
                setRows((current) =>
                  current.map((entry) =>
                    entry.id === row.id ? { ...entry, marks: event.target.value } : entry,
                  ),
                )
              }
              step={0.5}
              type="number"
              value={row.marks}
            />
            <Button
              aria-label={`Remove criterion ${index + 1}`}
              disabled={rows.length === 1}
              onClick={() => setRows((current) => current.filter((entry) => entry.id !== row.id))}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <Trash2 aria-hidden="true" className="size-3.5" />
            </Button>
          </div>
        ))}
        <Button
          onClick={() => setRows((current) => [...current, { id: newId(), text: "", marks: "0" }])}
          size="xs"
          type="button"
          variant="ghost"
        >
          <Plus aria-hidden="true" />
          Add a criterion
        </Button>
      </fieldset>

      <div className="space-y-1.5">
        <FieldLabel htmlFor="question-model" hint="Optional">
          Model answer
        </FieldLabel>
        <Textarea
          id="question-model"
          onChange={(event) => setModelAnswer(event.target.value)}
          placeholder="The answer a strong response would give."
          rows={3}
          value={modelAnswer}
        />
      </div>

      {error ? (
        <p className="text-xs text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <DialogFooter>
        <Button onClick={() => onOpenChange(false)} type="button" variant="outline">
          Cancel
        </Button>
        <Button loading={saving} onClick={save} type="button">
          Save question
        </Button>
      </DialogFooter>
    </DialogContent>
  );
}
