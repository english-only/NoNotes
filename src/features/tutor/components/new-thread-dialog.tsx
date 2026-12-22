"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { BookOpen, Compass, MessagesSquare } from "lucide-react";
import { useState, type FormEvent } from "react";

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
import { useMananQuery } from "@/lib/database/manan/client";
import { createTutorThread, listTopics } from "@/lib/database/manan/repositories";
import type { Course, Topic, TutorMode } from "@/lib/database/manan/schema";
import { MODE_COPY } from "@/features/tutor/services/prompts";

export function NewThreadDialog({
  open,
  onOpenChange,
  courses,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courses: Course[];
}) {
  const router = useRouter();
  const [courseId, setCourseId] = useState("");
  const [topicId, setTopicId] = useState("");
  const [mode, setMode] = useState<TutorMode>("grounded");
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wasOpen, setWasOpen] = useState(false);

  // Reset while opening, not in an effect: a conditional state update during
  // render is React's supported way to reset a controlled dialog.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setCourseId((current) => current || courses[0]?.id || "");
      setTopicId("");
      setMode("grounded");
      setTitle("");
      setError(null);
      setSaving(false);
    }
  }

  const { data: topics } = useMananQuery<Topic[]>(
    () => (courseId ? listTopics(courseId) : Promise.resolve([])),
    [courseId],
    [],
  );

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!courseId) {
      setError("Choose the course this thread belongs to.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      const thread = await createTutorThread({
        courseId,
        topicId: topicId || null,
        title: title.trim() || "New thread",
        mode,
      });
      onOpenChange(false);
      router.push(`/tutor/${thread.id}`);
    } catch {
      setError("The thread could not be created. Try again.");
      setSaving(false);
    }
  }

  const course = courses.find((row) => row.id === courseId);

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New tutor thread</DialogTitle>
          <DialogDescription>
            A thread reads one course&rsquo;s material. Pick a topic to narrow it
            to one part of the course.
          </DialogDescription>
        </DialogHeader>

        {courses.length === 0 ? (
          <div className="rounded-xl border border-border/70 bg-muted/40 p-4">
            <p className="text-sm text-foreground">
              The tutor needs a course before it can read anything.
            </p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Add a course in first run, then come back.
            </p>
            <Button
              className="mt-3"
              onClick={() => onOpenChange(false)}
              nativeButton={false}
              render={<Link href="/welcome" />}
            >
              Add courses
            </Button>
          </div>
        ) : (
          <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium" htmlFor="thread-course">
                  Course
                </label>
                <select
                  className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  id="thread-course"
                  onChange={(event) => {
                    setCourseId(event.target.value);
                    setTopicId("");
                  }}
                  required
                  value={courseId}
                >
                  {courses.map((row) => (
                    <option key={row.id} value={row.id}>
                      {row.title}
                    </option>
                  ))}
                </select>
              </div>
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium" htmlFor="thread-topic">
                  Topic{" "}
                  <span className="font-normal text-muted-foreground">(optional)</span>
                </label>
                <select
                  className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                  disabled={!courseId || topics.length === 0}
                  id="thread-topic"
                  onChange={(event) => setTopicId(event.target.value)}
                  value={topicId}
                >
                  <option value="">Whole course</option>
                  {topics.map((topic) => (
                    <option key={topic.id} value={topic.id}>
                      {topic.title}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <fieldset className="flex flex-col gap-2">
              <legend className="text-sm font-medium">Mode</legend>
              <div className="grid gap-2 sm:grid-cols-2">
                {(["grounded", "socratic"] as const).map((value) => {
                  const copy = MODE_COPY[value];
                  const Icon = value === "grounded" ? BookOpen : Compass;
                  const selected = mode === value;
                  return (
                    <button
                      aria-pressed={selected}
                      className={`flex flex-col gap-1 rounded-xl border p-3 text-left transition-[border-color,background-color] duration-(--motion-micro) ${
                        selected
                          ? "border-primary/50 bg-primary/[0.06]"
                          : "border-border/70 hover:border-foreground/20"
                      }`}
                      key={value}
                      onClick={() => setMode(value)}
                      type="button"
                    >
                      <span className="flex items-center gap-1.5 text-sm font-medium">
                        <Icon aria-hidden="true" className="size-4 text-primary" />
                        {copy.label}
                      </span>
                      <span className="text-xs leading-5 text-muted-foreground">
                        {copy.short}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium" htmlFor="thread-title">
                Title{" "}
                <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <Input
                id="thread-title"
                onChange={(event) => setTitle(event.target.value)}
                placeholder={`e.g. ${course ? course.title : "Course"} — explain demand`}
                value={title}
              />
              <p className="text-xs text-muted-foreground">
                If you leave it blank, the thread is named from your first
                question.
              </p>
            </div>

            {error ? (
              <p className="text-sm text-destructive" role="alert">
                {error}
              </p>
            ) : null}

            <DialogFooter>
              <Button onClick={() => onOpenChange(false)} type="button" variant="outline">
                Cancel
              </Button>
              <Button disabled={!courseId || saving} loading={saving} type="submit">
                <MessagesSquare aria-hidden="true" />
                Start thread
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
    </Dialog>
  );
}
