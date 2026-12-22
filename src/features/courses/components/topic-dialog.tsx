"use client";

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
import { useToast } from "@/components/ui/toast";
import type { Topic } from "@/lib/database/manan/schema";
import { createTopic, updateTopic } from "@/lib/database/manan/repositories";

/** Adds or renames one topic. Empty titles are refused before any write. */
export function TopicDialog({
  open,
  onOpenChange,
  courseId,
  topic,
  onSaved,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  courseId: string;
  topic?: Topic;
  onSaved?: () => void;
}) {
  const { push } = useToast();
  // Mounted only while open (the parent conditional-renders it), so the
  // initial values are always the current target's values.
  const [title, setTitle] = useState(topic?.title ?? "");
  const [summary, setSummary] = useState(topic?.summary ?? "");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    const trimmed = title.trim();
    if (!trimmed) {
      setError("Give the topic a title.");
      return;
    }
    setSaving(true);
    setError(null);
    try {
      if (topic) {
        await updateTopic(topic.id, { title: trimmed, summary: summary.trim() });
      } else {
        await createTopic({ courseId, title: trimmed, summary: summary.trim() });
      }
      onSaved?.();
      push({
        title: topic ? "Topic updated" : "Topic added",
        tone: "success",
      });
      onOpenChange(false);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not save the topic.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{topic ? "Edit topic" : "Add a topic"}</DialogTitle>
          <DialogDescription>
            {topic
              ? "A title and a short note on what this topic covers."
              : "Add a topic outside the syllabus, or split one into two."}
          </DialogDescription>
        </DialogHeader>
        <form className="flex flex-col gap-4" onSubmit={handleSubmit}>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="topic-title">
              Title
            </label>
            <Input
              autoFocus
              disabled={saving}
              id="topic-title"
              maxLength={120}
              onChange={(event) => setTitle(event.target.value)}
              placeholder="e.g. Series and sequences"
              required
              value={title}
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="topic-summary">
              What it covers{" "}
              <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Textarea
              disabled={saving}
              id="topic-summary"
              onChange={(event) => setSummary(event.target.value)}
              placeholder="One sentence in your own words."
              rows={3}
              value={summary}
            />
          </div>
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
          <DialogFooter>
            <Button
              disabled={saving}
              onClick={() => onOpenChange(false)}
              type="button"
              variant="outline"
            >
              Cancel
            </Button>
            <Button loading={saving} type="submit">
              {topic ? "Save topic" : "Add topic"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
