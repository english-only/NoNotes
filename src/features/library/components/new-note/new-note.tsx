"use client";

/**
 * A direct entry point for a note from Today or a topic. It creates one blank
 * note once, then replaces the URL with its editor. Cancel by leaving: a blank
 * note is the only record, and it is easy to delete.
 */

import { Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { createNote, getCourse } from "@/lib/database/manan/repositories";

export function NewNote() {
  const router = useRouter();
  const params = useSearchParams();
  const started = useRef(false);
  const [error, setError] = useState<string | null>(null);

  const courseId = params.get("courseId") ?? "";
  const topicId = params.get("topicId") ?? null;

  useEffect(() => {
    if (started.current) return;
    started.current = true;

    (async () => {
      if (!courseId) {
        router.replace("/library");
        return;
      }
      const course = await getCourse(courseId);
      if (!course) {
        router.replace("/library");
        return;
      }
      const note = await createNote({ courseId, topicId, title: "Untitled note" });
      router.replace(`/library/note/${note.id}`);
    })().catch(() => {
      setError("The note could not be created. Return to the Library and try again.");
    });
  }, [courseId, router, topicId]);

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col items-start gap-3 px-4 py-12 sm:px-6">
      {error ? (
        <>
          <h1 className="font-heading text-2xl font-semibold">A new page would not open.</h1>
          <p className="text-sm text-muted-foreground" role="alert">
            {error}
          </p>
        </>
      ) : (
        <>
          <p className="inline-flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 aria-hidden="true" className="size-4 animate-spin" />
            Opening a blank page…
          </p>
          <div className="mt-2 h-64 w-full animate-pulse rounded-xl bg-muted/60" />
        </>
      )}
    </div>
  );
}
