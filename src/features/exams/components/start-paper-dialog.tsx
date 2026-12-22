"use client";

import { Timer } from "lucide-react";
import { useRouter } from "next/navigation";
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
import { startExamAttempt } from "@/lib/database/manan/repositories";
import type { Paper, Question } from "@/lib/database/manan/schema";
import type { PaperStructure } from "@/features/exams/services/store";
import { paperTotals } from "./exams-data";
import { Field, Panel } from "./exam-ui";

export function StartPaperDialog({
  open,
  onOpenChange,
  paper,
  questions,
  structure,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  paper: Paper | null;
  questions: Question[];
  structure: PaperStructure | null;
}) {
  const router = useRouter();
  const { push } = useToast();
  const [duration, setDuration] = useState(120);
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // A fresh open starts from the paper's own duration, which arrives async.
  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    if (!open) return;
    setDuration(structure?.durationMinutes && structure.durationMinutes >= 5 ? structure.durationMinutes : 120);
    setError(null);
    setStarting(false);
  }, [open, structure]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const totals = paperTotals(questions);

  async function start() {
    if (!paper) return;
    const minutes = Math.min(360, Math.max(5, Math.round(duration) || 120));
    if (!totals.count) {
      setError("This paper has no questions yet. Add its structure first.");
      return;
    }
    setStarting(true);
    setError(null);
    try {
      const attempt = await startExamAttempt({
        paperId: paper.id,
        courseId: paper.courseId,
        durationMinutes: minutes,
        markTotal: totals.marks,
      });
      push({
        title: "Paper started",
        description: `${minutes} minutes. The timer survives a reload.`,
        tone: "info",
      });
      onOpenChange(false);
      router.push(`/exams/${attempt.id}`);
    } catch {
      setError("The attempt could not be started. Nothing was written.");
    } finally {
      setStarting(false);
    }
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Start the paper</DialogTitle>
          <DialogDescription>
            The clock starts now and keeps running across a reload. Submit once, at the end, like
            the real paper.
          </DialogDescription>
        </DialogHeader>

        {paper ? (
          <div className="grid gap-4">
            <Panel className="px-4 py-3">
              <p className="text-2xs tracking-eyebrow text-primary uppercase">Paper</p>
              <p className="mt-1 font-heading text-base font-medium">{paper.title}</p>
              <dl className="mt-3 grid grid-cols-3 gap-2 text-xs">
                <div>
                  <dt className="text-2xs text-muted-foreground">Questions</dt>
                  <dd className="font-mono tabular-nums">{totals.count}</dd>
                </div>
                <div>
                  <dt className="text-2xs text-muted-foreground">Marks</dt>
                  <dd className="font-mono tabular-nums">{totals.marks}</dd>
                </div>
                <div>
                  <dt className="text-2xs text-muted-foreground">Suggested</dt>
                  <dd className="font-mono tabular-nums">
                    {structure?.durationMinutes ? `${structure.durationMinutes} min` : "—"}
                  </dd>
                </div>
              </dl>
            </Panel>

            <Field
              hint="Between 5 and 360 minutes. At five minutes left the clock turns saffron."
              htmlFor="attempt-duration"
              label="Time allowed"
            >
              <div className="relative">
                <Input
                  className="font-mono tabular-nums"
                  id="attempt-duration"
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

            <p className="rounded-lg border border-border/70 bg-muted/40 px-3 py-2.5 text-2xs leading-5 text-muted-foreground">
              With a key, the paper is marked by AI after you submit and every mark is labelled an
              estimate. Without a key, you mark it against the rubric yourself. Work is never lost.
            </p>

            {error ? (
              <p className="rounded-lg border border-destructive/30 bg-destructive/[0.06] px-3 py-2 text-xs text-destructive" role="alert">
                {error}
              </p>
            ) : null}
          </div>
        ) : null}

        <DialogFooter showCloseButton={false}>
          <Button loading={starting} onClick={start}>
            <Timer aria-hidden="true" />
            Start {duration || 0}-minute attempt
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
