"use client";

import { FilePlus2, Square } from "lucide-react";
import Link from "next/link";
import { useMemo, useRef, useState } from "react";

import { Button, buttonVariants } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { useToast } from "@/components/ui/toast";
import { addQuestions } from "@/lib/database/manan/repositories";
import type { Course, Source, Topic } from "@/lib/database/manan/schema";
import {
  generateQuestions,
  type GenerationProgress,
} from "@/features/practice/services/generate";
import type { GeneratedQuestionDraft } from "@/features/practice/services/prompts";
import { cn } from "@/utils/cn";
import { FieldLabel, Select, StageProgress, StatusLine } from "./ui";

type Phase = "setup" | "running" | "preview" | "failed";

export function GenerateDialog({
  open,
  onOpenChange,
  courses,
  sources,
  topicsByCourse,
  defaultCourseId,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courses: Course[];
  sources: Source[];
  topicsByCourse: Record<string, Topic[]>;
  defaultCourseId?: string | null;
  onAdded?: (count: number) => void;
}) {
  const toast = useToast();
  const [courseId, setCourseId] = useState(defaultCourseId ?? "");
  const [sourceId, setSourceId] = useState("");
  const [count, setCount] = useState(5);
  const [phase, setPhase] = useState<Phase>("setup");
  const [progress, setProgress] = useState<GenerationProgress | null>(null);
  const [drafts, setDrafts] = useState<GeneratedQuestionDraft[]>([]);
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const [saving, setSaving] = useState(false);

  const courseSources = useMemo(
    () => sources.filter((source) => !courseId || source.courseId === courseId),
    [sources, courseId],
  );
  const source = courseSources.find((entry) => entry.id === sourceId) ?? null;
  const course = courses.find((entry) => entry.id === courseId) ?? null;
  const topic = source?.topicId
    ? (topicsByCourse[source.courseId] ?? []).find((entry) => entry.id === source.topicId)
    : null;

  function reset() {
    abortRef.current?.abort();
    abortRef.current = null;
    setPhase("setup");
    setProgress(null);
    setDrafts([]);
    setError(null);
    setSourceId("");
    setSaving(false);
  }

  async function start() {
    if (!source || !course) {
      setError("Choose a course and a source first.");
      return;
    }
    setError(null);
    setDrafts([]);
    setPhase("running");
    const controller = new AbortController();
    abortRef.current = controller;
    const result = await generateQuestions({
      courseTitle: course.title,
      topicTitle: topic?.title ?? null,
      source,
      count,
      signal: controller.signal,
      onProgress: setProgress,
    });
    if (result.ok) {
      setDrafts(result.drafts);
      setPhase("preview");
    } else {
      setError(result.reason);
      setPhase(result.cancelled ? "setup" : "failed");
    }
    abortRef.current = null;
  }

  async function addAll() {
    if (!source || drafts.length === 0) return;
    setSaving(true);
    try {
      await addQuestions(
        drafts.map((draft) => ({
          courseId: source.courseId,
          topicId: source.topicId,
          paperId: null,
          prompt: draft.prompt,
          type: draft.type,
          marks: draft.marks,
          criteria: draft.criteria,
          modelAnswer: draft.modelAnswer,
          origin: "generated",
        })),
      );
      toast.push({
        title: `${drafts.length} questions added`,
        description: "They are in the practice list, ready for a session.",
        tone: "success",
      });
      onAdded?.(drafts.length);
      onOpenChange(false);
      reset();
    } catch {
      setError("The questions could not be saved. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog
      onOpenChange={(next) => {
        if (!next) abortRef.current?.abort();
        onOpenChange(next);
      }}
      open={open}
    >
      <DialogContent className="max-h-[min(90dvh,48rem)] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <p className="text-2xs font-medium tracking-eyebrow text-primary uppercase">Practice</p>
          <DialogTitle>Generate questions from a source</DialogTitle>
          <DialogDescription>
            Questions come from your own material. They are labelled as generated, and you can edit
            or delete any of them.
          </DialogDescription>
        </DialogHeader>

        <div
          className="rounded-lg border border-border/70 bg-surface-2/60 px-4 py-3 text-sm leading-6"
          id="generate-locked-note"
        >
          <p className="font-medium">Generation needs hosted credits.</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            A BYO key covers only basic chat/explain and single-item marking. Bulk question
            generation is a hosted feature and does not run on your key. You can still write
            questions yourself or practise from imported papers.
          </p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Link
              className={cn(buttonVariants({ variant: "outline", size: "sm" }), "min-h-11")}
              href="/billing"
            >
              View hosted credits
            </Link>
            <Link
              className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "min-h-11")}
              href="/settings#ai"
            >
              AI settings
            </Link>
          </div>
        </div>

        {phase === "setup" || phase === "failed" ? (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <FieldLabel htmlFor="generate-course">Course</FieldLabel>
                <Select
                  id="generate-course"
                  onChange={(event) => {
                    setCourseId(event.target.value);
                    setSourceId("");
                  }}
                  value={courseId}
                >
                  <option value="">Choose a course</option>
                  {courses.map((entry) => (
                    <option key={entry.id} value={entry.id}>
                      {entry.title}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <FieldLabel htmlFor="generate-count" hint="One request">
                  Questions
                </FieldLabel>
                <Select
                  id="generate-count"
                  onChange={(event) => setCount(Number(event.target.value))}
                  value={String(count)}
                >
                  {[5, 8, 10].map((value) => (
                    <option key={value} value={value}>
                      {value}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <div className="space-y-1.5">
              <FieldLabel htmlFor="generate-source" hint={`${courseSources.length} available`}>
                Source
              </FieldLabel>
              <Select
                disabled={!courseId}
                id="generate-source"
                onChange={(event) => setSourceId(event.target.value)}
                value={sourceId}
              >
                <option value="">Choose a source</option>
                {courseSources.map((entry) => (
                  <option key={entry.id} value={entry.id}>
                    {entry.title}
                  </option>
                ))}
              </Select>
              {courseId && courseSources.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                  This course has no sources yet.{" "}
                  <Link className="underline underline-offset-2" href="/library">
                    Add a note or a PDF in Library
                  </Link>
                  .
                </p>
              ) : null}
            </div>

            {progress && progress.stage === "failed" ? (
              <StatusLine state="error">{progress.label}</StatusLine>
            ) : null}
            {error ? (
              <p className="text-xs text-destructive" role="alert">
                {error}
              </p>
            ) : null}

            <div className="rounded-lg border border-border/70 bg-muted/30 px-4 py-3 text-xs leading-5 text-muted-foreground">
              One request. The questions are checked against a schema before anything is saved, so
              a failed or cancelled run leaves no half-written rows.
            </div>

            <DialogFooter>
              <Button
                className="min-h-11"
                onClick={() => onOpenChange(false)}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button
                aria-describedby="generate-locked-note"
                className="min-h-11"
                disabled
                onClick={start}
                title="Generation needs hosted credits"
                type="button"
                variant="default"
              >
                <FilePlus2 aria-hidden="true" />
                Generate {count}
              </Button>
            </DialogFooter>
          </div>
        ) : null}

        {phase === "running" ? (
          <div className="space-y-5 py-2">
            <StageProgress
              label={progress?.label ?? "Starting"}
              percent={progress?.percent ?? 5}
            />
            <p className="text-xs leading-5 text-muted-foreground">
              You can cancel. No questions are saved until the whole set is checked.
            </p>
            <div className="flex justify-end">
              <Button
                className="min-h-11"
                onClick={() => abortRef.current?.abort()}
                type="button"
                variant="outline"
              >
                <Square aria-hidden="true" />
                Cancel
              </Button>
            </div>
          </div>
        ) : null}

        {phase === "preview" ? (
          <div className="space-y-4">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm font-medium">
                {drafts.length} questions from {source?.title}
              </p>
              <span className="font-mono text-2xs text-muted-foreground">
                {drafts.reduce((sum, draft) => sum + draft.marks, 0)} marks
              </span>
            </div>
            <ol className="max-h-80 space-y-2 overflow-y-auto pr-1">
              {drafts.map((draft, index) => (
                <li
                  className="rounded-lg border border-border/70 bg-background/60 px-3 py-2.5"
                  key={`${draft.prompt}-${index}`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <p className="text-sm leading-6">{draft.prompt}</p>
                    <span className="shrink-0 font-mono text-xs tabular-nums">
                      {draft.marks}
                    </span>
                  </div>
                  <p className="mt-1 text-2xs text-muted-foreground">
                    {draft.type === "short"
                      ? "Short answer"
                      : draft.type === "extended"
                        ? "Extended response"
                        : "Multiple choice"}{" "}
                    · {draft.criteria.length} criteria
                  </p>
                </li>
              ))}
            </ol>
            {error ? (
              <p className="text-xs text-destructive" role="alert">
                {error}
              </p>
            ) : null}
            <DialogFooter>
              <Button onClick={reset} type="button" variant="outline">
                Discard
              </Button>
              <Button loading={saving} onClick={addAll} type="button">
                Add {drafts.length} questions
              </Button>
            </DialogFooter>
          </div>
        ) : null}

        <p className="text-2xs text-muted-foreground">
          AI output can be wrong. Every generated question is editable before use.
        </p>
      </DialogContent>
    </Dialog>
  );
}
