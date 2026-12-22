"use client";

import { useRouter } from "next/navigation";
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
import { Textarea } from "@/components/ui/textarea";
import { useMananQuery } from "@/lib/database/manan/client";
import { createNote, listCourses, listTopics } from "@/lib/database/manan/repositories";
import type { Topic } from "@/lib/database/manan/schema";

export function AddNoteDialog({
  open,
  onOpenChange,
  defaultCourseId,
  defaultTopicId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultCourseId?: string;
  defaultTopicId?: string;
}) {
  const router = useRouter();
  const { data: courses } = useMananQuery(listCourses, [], []);
  const [title, setTitle] = useState("");
  const [courseId, setCourseId] = useState(defaultCourseId ?? "");
  const [topicId, setTopicId] = useState(defaultTopicId ?? "");
  const [text, setText] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [wasOpen, setWasOpen] = useState(false);

  // With one course there is nothing to choose; default to it as soon as it
  // loads, without writing a second copy into state.
  const activeCourseId =
    courseId || (courses.length === 1 ? courses[0].id : "");

  const { data: topics } = useMananQuery(
    () => (activeCourseId ? listTopics(activeCourseId) : Promise.resolve([] as Topic[])),
    [activeCourseId],
    [] as Topic[],
  );

  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setTitle("");
      setText("");
      setError(null);
      setSaving(false);
      setCourseId(defaultCourseId ?? "");
      setTopicId(defaultTopicId ?? "");
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!activeCourseId) {
      setError("Pick the course this note belongs to.");
      return;
    }
    setSaving(true);
    try {
      const note = await createNote({
        courseId: activeCourseId,
        topicId: topicId || null,
        title: title.trim() || "Untitled note",
        text,
      });
      onOpenChange(false);
      router.push(`/library/note/${note.id}`);
    } catch {
      setError("The note could not be created. Try again.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New note</DialogTitle>
          <DialogDescription>
            A note belongs to a course and, if you like, a topic. Autosave starts as soon as you
            write.
          </DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-3" onSubmit={(event) => void submit(event)}>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="note-title">
              Title
            </label>
            <Input
              autoFocus
              id="note-title"
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Belonging — the concept of identity"
              value={title}
            />
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium" htmlFor="note-course">
                Course
              </label>
              <select
                className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                id="note-course"
                onChange={(event) => {
                  setCourseId(event.target.value);
                  setTopicId("");
                }}
                required
                value={activeCourseId}
              >
                <option value="">Choose a course</option>
                {courses.map((course) => (
                  <option key={course.id} value={course.id}>
                    {course.title}
                  </option>
                ))}
              </select>
            </div>
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium" htmlFor="note-topic">
                Topic <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <select
                className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                disabled={!activeCourseId || topics.length === 0}
                id="note-topic"
                onChange={(event) => setTopicId(event.target.value)}
                value={topicId}
              >
                <option value="">Unfiled</option>
                {topics.map((topic) => (
                  <option key={topic.id} value={topic.id}>
                    {topic.title}
                  </option>
                ))}
              </select>
            </div>
          </div>
          {courses.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Add a course first — a note lives inside one.
            </p>
          ) : null}
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="note-start">
              Start with a sentence <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Textarea
              id="note-start"
              onChange={(event) => setText(event.target.value)}
              placeholder="Write the first thing you want to remember."
              value={text}
            />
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
            <Button disabled={!activeCourseId || saving} loading={saving} type="submit">
              Create note
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
