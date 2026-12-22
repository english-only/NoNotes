"use client";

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
import { useToast } from "@/components/ui/toast";
import { addCourse } from "@/lib/database/manan/repositories";
import { getCourse } from "@/features/courses/services/curriculum/catalogue";
import { CoursePicker } from "./course-picker";
import { courseToAddInput } from "./course-data";

export function AddCoursesDialog({
  open,
  onOpenChange,
  cohortYear,
  existingCodes,
  onAdded,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  cohortYear: number;
  existingCodes: Set<string>;
  onAdded?: () => void;
}) {
  const { push } = useToast();
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [saving, setSaving] = useState(false);
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  const selectedSlugs = useMemo(() => [...selected], [selected]);

  function toggle(slug: string) {
    setSelected((current) => {
      const next = new Set(current);
      if (next.has(slug)) next.delete(slug);
      else next.add(slug);
      return next;
    });
  }

  async function handleAdd() {
    if (!selectedSlugs.length || saving) return;
    setSaving(true);
    setError(null);
    setProgress({ done: 0, total: selectedSlugs.length });
    let added = 0;
    try {
      for (const slug of selectedSlugs) {
        const course = getCourse(slug);
        if (!course) continue;
        const input = courseToAddInput(course, cohortYear);
        if (!input) continue;
        if (existingCodes.has(input.code)) continue;
        await addCourse(input);
        added += 1;
        setProgress({ done: added, total: selectedSlugs.length });
      }
      onAdded?.();
      push({
        title: added === 1 ? "Course added" : `${added} courses added`,
        description: "Each one starts at 0% coverage, with its syllabus topics ready.",
        tone: "success",
      });
      onOpenChange(false);
    } catch (cause) {
      setError(
        cause instanceof Error
          ? cause.message
          : "Could not add the courses. Nothing else was changed.",
      );
    } finally {
      setSaving(false);
      setProgress(null);
    }
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="flex max-h-[min(88dvh,780px)] flex-col sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Add courses</DialogTitle>
          <DialogDescription>
            Pick from the 23 HSC courses Manan carries. Each one brings its own
            syllabus structure and topic list.
          </DialogDescription>
        </DialogHeader>

        <div className="flex min-h-0 flex-1 flex-col">
          <CoursePicker
            cohortYear={cohortYear}
            existingCodes={existingCodes}
            onToggle={toggle}
            selected={selected}
          />
        </div>

        {error ? (
          <p
            className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-sm text-destructive"
            role="alert"
          >
            {error}
          </p>
        ) : null}

        <DialogFooter>
          {progress ? (
            <p aria-live="polite" className="mr-auto text-xs text-muted-foreground">
              Adding {progress.done} of {progress.total}…
            </p>
          ) : null}
          <Button
            disabled={saving}
            onClick={() => onOpenChange(false)}
            type="button"
            variant="outline"
          >
            Cancel
          </Button>
          <Button
            disabled={saving || selectedSlugs.length === 0}
            loading={saving}
            onClick={() => void handleAdd()}
            type="button"
          >
            {selectedSlugs.length === 0
              ? "Add courses"
              : `Add ${selectedSlugs.length} ${selectedSlugs.length === 1 ? "course" : "courses"}`}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
