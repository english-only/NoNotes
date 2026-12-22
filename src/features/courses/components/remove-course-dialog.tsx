"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Archive, Trash2 } from "lucide-react";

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
import { deleteCourse } from "@/lib/database/manan/repositories";
import { deleteExamsForCourse } from "@/lib/domain/exams";
import { cn } from "@/utils/cn";

export function RemoveCourseDialog({
  open,
  onOpenChange,
  courseId,
  courseTitle,
  onRemoved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courseId: string;
  courseTitle: string;
  onRemoved?: () => void;
}) {
  const { push } = useToast();
  const router = useRouter();
  const [keepLibrary, setKeepLibrary] = useState(true);
  const [removing, setRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleRemove() {
    if (removing) return;
    setRemoving(true);
    setError(null);
    try {
      await deleteCourse(courseId, { keepLibrary });
      await deleteExamsForCourse(courseId);
      push({
        title: `${courseTitle} removed`,
        description: keepLibrary
          ? "Its notes and papers stay in Library, unfiled."
          : "Its topics, notes and papers were deleted.",
        tone: "success",
      });
      onOpenChange(false);
      onRemoved?.();
      router.push("/courses");
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not remove the course.",
      );
    } finally {
      setRemoving(false);
    }
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Remove {courseTitle}?</DialogTitle>
          <DialogDescription>
            Choose what happens to the topics, notes, papers and questions in
            this course. The choice cannot be undone.
          </DialogDescription>
        </DialogHeader>

        <fieldset className="flex flex-col gap-2">
          <legend className="sr-only">What to do with the course material</legend>
          {[
            {
              value: true,
              icon: Archive,
              title: "Keep the material in Library",
              body: "Notes and papers stay, unfiled. Topics and cards are archived.",
            },
            {
              value: false,
              icon: Trash2,
              title: "Delete everything",
              body: "Topics, notes, cards, papers, questions and answers are removed.",
            },
          ].map((option) => (
            <label
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors duration-(--motion-micro)",
                keepLibrary === option.value
                  ? "border-primary/40 bg-primary/[0.05]"
                  : "border-border/70 hover:bg-muted/40",
              )}
              key={String(option.value)}
            >
              <input
                checked={keepLibrary === option.value}
                className="mt-1 accent-[var(--primary)]"
                name="remove-mode"
                onChange={() => setKeepLibrary(option.value)}
                type="radio"
                value={String(option.value)}
              />
              <option.icon
                aria-hidden="true"
                className="mt-0.5 size-4 shrink-0 text-muted-foreground"
              />
              <span>
                <span className="block text-sm font-medium">{option.title}</span>
                <span className="mt-0.5 block text-xs leading-5 text-muted-foreground">
                  {option.body}
                </span>
              </span>
            </label>
          ))}
        </fieldset>

        {error ? (
          <p className="text-sm text-destructive" role="alert">
            {error}
          </p>
        ) : null}

        <DialogFooter>
          <Button
            disabled={removing}
            onClick={() => onOpenChange(false)}
            type="button"
            variant="outline"
          >
            Cancel
          </Button>
          <Button
            loading={removing}
            onClick={() => void handleRemove()}
            type="button"
            variant="destructive"
          >
            Remove course
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
