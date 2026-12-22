"use client";

import { Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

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
import { useToast } from "@/components/ui/toast";
import { addExam } from "@/lib/domain/exams";
import { addDays, dateKey } from "@/utils/dates";
import type { Course, Paper } from "@/lib/database/manan/schema";
import { Field } from "./exam-ui";

function defaultDate(): string {
  return dateKey(addDays(new Date(), 30));
}

/** Adds one exam date. The countdown on Today and Plan reads the same record. */
export function AddExamDialog({
  open,
  onOpenChange,
  courses,
  papers,
  defaultCourseId,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courses: Course[];
  papers: Paper[];
  defaultCourseId?: string;
  onSaved: () => void;
}) {
  const { push } = useToast();
  const [courseId, setCourseId] = useState(defaultCourseId ?? courses[0]?.id ?? "");
  const [paperId, setPaperId] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState(defaultDate());
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // The dialog is kept mounted; a fresh open starts from the current course
  // and an empty form. Syncing form state to an external open event is the
  // intended use of this effect.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!open) return;
    setCourseId(defaultCourseId ?? courses[0]?.id ?? "");
    setPaperId("");
    setTitle("");
    setDate(defaultDate());
    setError(null);
    setSaving(false);
  }, [open, defaultCourseId, courses]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const coursePapers = papers.filter((paper) => paper.courseId === courseId);

  async function save() {
    if (!courseId) {
      setError("Choose the course this exam is for.");
      return;
    }
    const finalTitle = title.trim() || coursePapers.find((paper) => paper.id === paperId)?.title || "";
    if (!finalTitle) {
      setError("Give the exam a name, for example “Trial HSC paper”.");
      return;
    }
    if (!date) {
      setError("Choose the exam date.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await addExam({ courseId, title: finalTitle, date });
      push({
        title: "Exam added",
        description: "It now counts down on Today and Plan.",
        tone: "success",
      });
      onSaved();
      onOpenChange(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The exam could not be saved.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Add an exam</DialogTitle>
          <DialogDescription>
            The date drives the countdown. Under 14 days it becomes the first item on Today.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4">
          <Field htmlFor="exam-course" label="Course">
            <select
              className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              id="exam-course"
              onChange={(event) => {
                setCourseId(event.target.value);
                setPaperId("");
              }}
              value={courseId}
            >
              {courses.map((course) => (
                <option key={course.id} value={course.id}>
                  {course.title}
                </option>
              ))}
            </select>
          </Field>

          <Field
            hint="A paper is optional. Linking one lets you start a timed attempt from the countdown."
            htmlFor="exam-paper"
            label="Paper (optional)"
          >
            <select
              className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
              id="exam-paper"
              onChange={(event) => {
                setPaperId(event.target.value);
                const paper = coursePapers.find((row) => row.id === event.target.value);
                if (paper && !title.trim()) setTitle(paper.title);
              }}
              value={paperId}
            >
              <option value="">No paper yet</option>
              {coursePapers.map((paper) => (
                <option key={paper.id} value={paper.id}>
                  {paper.title}
                </option>
              ))}
            </select>
          </Field>

          <Field htmlFor="exam-title" label="Exam name">
            <Input
              id="exam-title"
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Trial HSC paper"
              value={title}
            />
          </Field>

          <Field htmlFor="exam-date" label="Date">
            <Input
              id="exam-date"
              min={dateKey()}
              onChange={(event) => setDate(event.target.value)}
              type="date"
              value={date}
            />
          </Field>

          {error ? (
            <p className="rounded-lg border border-destructive/30 bg-destructive/[0.06] px-3 py-2 text-xs text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>

        <DialogFooter showCloseButton={false}>
          <Button loading={saving} onClick={save}>
            {saving ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
            Add exam
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
