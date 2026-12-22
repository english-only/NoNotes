"use client";

import Link from "next/link";
import { useMemo, useState, type FormEvent } from "react";
import {
  CalendarDays,
  Check,
  Loader2,
  RotateCcw,
  Trash2,
  Undo2,
} from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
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
import type { Course } from "@/lib/database/manan/schema";
import { addExam } from "@/lib/domain/exams";
import { formatShortDate, parseDateKey, weekdayShort } from "@/utils/dates";
import { canMoveBlock } from "@/features/plan/services/store";
import { cn } from "@/utils/cn";

import { nextDays } from "./plan-data";
import type { BlockMeta } from "./block-meta";
import { Field, KIND_LABEL, KindIcon, selectClassName } from "./plan-ui";

// ── Add an exam ──────────────────────────────────────────────────────────

export function ExamDialog({
  open,
  courses,
  today,
  onOpenChange,
  onSaved,
}: {
  open: boolean;
  courses: Course[];
  today: string;
  onOpenChange: (open: boolean) => void;
  onSaved: () => void;
}) {
  const { push } = useToast();
  const [courseId, setCourseId] = useState("");
  const [title, setTitle] = useState("");
  const [date, setDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const course = courses.find((row) => row.id === courseId);
    if (!course) {
      setError("Choose a course for the exam.");
      return;
    }
    if (!date) {
      setError("Choose the exam date.");
      return;
    }
    if (date < today) {
      setError("The exam date is in the past.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await addExam({
        courseId: course.id,
        title: title.trim() || `${course.title} exam`,
        date,
      });
      push({
        title: "Exam added",
        description: `${course.title} · ${formatShortDate(parseDateKey(date))}. The countdown starts now.`,
        tone: "success",
      });
      onSaved();
      onOpenChange(false);
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "The exam could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add an exam</DialogTitle>
          <DialogDescription>
            The date feeds the countdown on Plan and on Today. It stays on this
            device.
          </DialogDescription>
        </DialogHeader>

        {courses.length === 0 ? (
          <div className="rounded-lg border border-border/70 bg-background/50 p-4 text-sm">
            <p className="text-muted-foreground">
              An exam belongs to a course. Choose your courses first.
            </p>
            <Link className={cn(buttonVariants({ variant: "outline" }), "mt-3")} href="/welcome">
              Set up courses
            </Link>
          </div>
        ) : (
          <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
            <Field htmlFor="exam-course" label="Course">
              <select
                autoComplete="off"
                className={selectClassName}
                id="exam-course"
                name="courseId"
                onChange={(event) => setCourseId(event.target.value)}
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
              hint="For example: Trial HSC paper, or Paper 1."
              htmlFor="exam-title"
              label="Paper or exam name"
            >
              <Input
                autoComplete="off"
                id="exam-title"
                maxLength={120}
                name="title"
                onChange={(event) => setTitle(event.target.value)}
                placeholder="Trial HSC paper"
                value={title}
              />
            </Field>

            <Field hint="The day you sit the exam." htmlFor="exam-date" label="Exam date">
              <Input
                id="exam-date"
                min={today}
                name="date"
                onChange={(event) => setDate(event.target.value)}
                required
                type="date"
                value={date}
              />
            </Field>

            {error ? (
              <p
                className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive"
                role="alert"
              >
                {error}
              </p>
            ) : null}

            <DialogFooter>
              <Button
                className="min-h-11"
                onClick={() => onOpenChange(false)}
                type="button"
                variant="outline"
              >
                Cancel
              </Button>
              <Button className="min-h-11" loading={saving} type="submit">
                <CalendarDays aria-hidden="true" />
                Add exam
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}

// ── Confirm ─────────────────────────────────────────────────────────────

export function ConfirmDialog({
  open,
  title,
  description,
  confirmLabel = "Confirm",
  busy = false,
  destructive = false,
  onConfirm,
  onOpenChange,
}: {
  open: boolean;
  title: string;
  description: string;
  confirmLabel?: string;
  busy?: boolean;
  destructive?: boolean;
  onConfirm: () => void;
  onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="sm:max-w-sm">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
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
            className="min-h-11"
            loading={busy}
            onClick={onConfirm}
            type="button"
            variant={destructive ? "destructive" : "default"}
          >
            {confirmLabel}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

// ── One block ───────────────────────────────────────────────────────────

export function BlockDialog({
  meta,
  open,
  today,
  spread,
  onClose,
  onMove,
  onToggleDone,
  onBacklog,
  onDelete,
}: {
  meta: BlockMeta | null;
  open: boolean;
  today: string;
  spread: number;
  onClose: () => void;
  onMove: (blockId: string, date: string) => Promise<boolean>;
  onToggleDone: (blockId: string, done: boolean) => Promise<void>;
  onBacklog: (blockId: string) => Promise<void>;
  onDelete: (blockId: string) => Promise<void>;
}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [busyDate, setBusyDate] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const days = useMemo(() => (today ? nextDays(today, 14) : []), [today]);

  if (!meta) return null;

  const { block } = meta;
  const isDone = block.state === "done";
  const isSkipped = block.state === "skipped";
  const isOverdue = block.date < today;

  async function move(date: string) {
    if (busyDate || busyAction) return;
    setBusyDate(date);
    const ok = await onMove(block.id, date);
    setBusyDate(null);
    if (ok) onClose();
  }

  async function setState(done: boolean) {
    setBusyAction("state");
    await onToggleDone(block.id, done);
    setBusyAction(null);
    onClose();
  }

  async function sendToBacklog() {
    setBusyAction("backlog");
    await onBacklog(block.id);
    setBusyAction(null);
    onClose();
  }

  async function remove() {
    setBusyAction("delete");
    await onDelete(block.id);
    setBusyAction(null);
    onClose();
  }

  return (
    <Dialog
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
      open={open}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <div className="flex flex-wrap items-center gap-2">
            <Badge className="gap-1 border-border/70 bg-background/60 font-mono text-2xs text-foreground">
              <KindIcon kind={block.kind} />
              {KIND_LABEL[block.kind]}
            </Badge>
            <Badge
              className="font-mono text-2xs"
              variant={isDone ? "success" : isSkipped ? "outline" : "secondary"}
            >
              {isDone ? "Done" : isSkipped ? "Backlog" : isOverdue ? "Missed" : "Planned"}
            </Badge>
            <span className="font-mono text-2xs text-muted-foreground tabular-nums">
              {block.minutes} min
            </span>
          </div>
          <DialogTitle className="mt-1 text-balance">{meta.title}</DialogTitle>
          <DialogDescription>
            {formatShortDate(parseDateKey(block.date))} · {meta.detail}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4">
          <div className="rounded-lg border border-border/70 bg-surface-2/60 py-2.5 pr-3 pl-3">
            <p className="text-2xs font-medium tracking-eyebrow text-saffron-ink uppercase">
              Why this block
            </p>
            <p className="mt-1 text-xs leading-5 text-foreground/85">{meta.reason}</p>
          </div>

          <div>
            <p className="text-xs font-medium">Move to another day</p>
            <p className="mt-0.5 text-2xs leading-4 text-muted-foreground">
              Spread is {spread} {spread === 1 ? "day" : "days"}.
              {isOverdue ? " A missed block can go anywhere in the next fourteen days." : null}
            </p>
            <div className="mt-2 grid grid-cols-4 gap-1.5 sm:grid-cols-7">
              {days.map((date) => {
                const parsed = parseDateKey(date);
                const allowed =
                  isOverdue || canMoveBlock(block, date, spread);
                const current = block.date === date;
                return (
                  <button
                    aria-label={`Move to ${weekdayShort(parsed)} ${formatShortDate(parsed)}`}
                    aria-pressed={current}
                    className={cn(
                      "flex min-h-11 flex-col items-center justify-center rounded-md border px-1 py-1.5 transition-colors duration-(--motion-micro)",
                      current
                        ? "border-saffron/60 bg-saffron/10 text-saffron-ink"
                        : "border-border/70 text-foreground hover:border-primary/40 hover:bg-muted",
                      !allowed && "cursor-not-allowed opacity-40",
                    )}
                    disabled={!allowed || busyDate !== null || busyAction !== null}
                    key={date}
                    onClick={() => void move(date)}
                    type="button"
                  >
                    <span className="text-2xs tracking-caps uppercase">
                      {weekdayShort(parsed)}
                    </span>
                    <span className="font-mono text-xs tabular-nums">
                      {parsed.getDate()}
                    </span>
                    {busyDate === date ? (
                      <Loader2 aria-hidden="true" className="mt-0.5 size-3 animate-spin" />
                    ) : null}
                  </button>
                );
              })}
            </div>
            <p className="mt-2 text-2xs leading-4 text-muted-foreground">
              Moving a block never changes when a card is due.
            </p>
          </div>

          {confirmDelete ? (
            <div
              className="rounded-lg border border-destructive/30 bg-destructive/5 p-3"
              role="alert"
            >
              <p className="text-xs font-medium text-destructive">
                Drop this block?
              </p>
              <p className="mt-1 text-2xs leading-4 text-muted-foreground">
                A dropped block is removed from the plan. Use the backlog if you
                may still want it.
              </p>
              <div className="mt-2 flex gap-2">
                <Button
                  className="min-h-11"
                  loading={busyAction === "delete"}
                  onClick={() => void remove()}
                  size="sm"
                  type="button"
                  variant="destructive"
                >
                  Drop it
                </Button>
                <Button
                  className="min-h-11"
                  onClick={() => setConfirmDelete(false)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  Keep it
                </Button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2 border-t border-border/60 pt-3">
              <Button
                className="min-h-11"
                loading={busyAction === "state"}
                onClick={() => void setState(!isDone)}
                size="sm"
                type="button"
                variant={isDone ? "outline" : "default"}
              >
                {isDone ? (
                  <RotateCcw aria-hidden="true" />
                ) : (
                  <Check aria-hidden="true" />
                )}
                {isDone ? "Reopen" : "Mark done"}
              </Button>
              {!isSkipped ? (
                <Button
                  className="min-h-11"
                  loading={busyAction === "backlog"}
                  onClick={() => void sendToBacklog()}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  <Undo2 aria-hidden="true" />
                  Send to backlog
                </Button>
              ) : null}
              <Button
                className="min-h-11 text-muted-foreground"
                onClick={() => setConfirmDelete(true)}
                size="sm"
                type="button"
                variant="ghost"
              >
                <Trash2 aria-hidden="true" />
                Drop
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
