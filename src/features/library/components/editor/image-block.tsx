"use client";

import { ImageOff, Loader2 } from "lucide-react";
import { useEffect, useState } from "react";

import { Input } from "@/components/ui/input";
import { blobFromRow, getBlob } from "@/lib/database/manan/repositories";
import type { NoteBlock } from "@/lib/database/manan/schema";

/** An image stored as bytes in the learner's own database (SPEC [10.7]). */
export function ImageBlock({
  block,
  index,
  onChange,
}: {
  block: NoteBlock;
  index: number;
  onChange: (patch: Partial<NoteBlock>) => void;
}) {
  const blobId = typeof block.blobId === "string" ? block.blobId : null;
  const [url, setUrl] = useState<string | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">(
    blobId ? "loading" : "missing",
  );
  const alt = typeof block.alt === "string" ? block.alt : "";
  const caption = typeof block.caption === "string" ? block.caption : "";

  useEffect(() => {
    let active = true;
    let created: string | null = null;
    if (!blobId) return;

    getBlob(blobId)
      .then((row) => {
        if (!active) return;
        if (!row) {
          setState("missing");
          return;
        }
        created = URL.createObjectURL(blobFromRow(row));
        setUrl(created);
        setState("ready");
      })
      .catch(() => {
        if (active) setState("missing");
      });

    return () => {
      active = false;
      if (created) URL.revokeObjectURL(created);
    };
  }, [blobId]);

  return (
    <figure className="flex flex-col gap-2">
      {state === "ready" && url ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt={alt || "Note image"}
          className="max-h-[30rem] max-w-full self-start rounded-lg border border-border/70 object-contain"
          src={url}
        />
      ) : (
        <div className="flex min-h-28 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border/80 bg-surface-2/60 px-4 py-6 text-center">
          {state === "loading" ? (
            <>
              <Loader2 aria-hidden="true" className="size-4 animate-spin text-muted-foreground" />
              <p className="text-xs text-muted-foreground" role="status">
                Loading the image…
              </p>
            </>
          ) : (
            <>
              <ImageOff aria-hidden="true" className="size-4 text-muted-foreground" />
              <p className="text-xs text-muted-foreground">
                This image is not stored yet. Add it again from the image button.
              </p>
            </>
          )}
        </div>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        <Input
          aria-label={`Image description ${index + 1}`}
          className="h-8 text-xs"
          onChange={(event) => onChange({ alt: event.target.value })}
          placeholder="Describe the image for screen readers"
          value={alt}
        />
        <Input
          aria-label={`Image caption ${index + 1}`}
          className="h-8 text-xs"
          onChange={(event) => onChange({ caption: event.target.value })}
          placeholder="Caption (optional)"
          value={caption}
        />
      </div>
    </figure>
  );
}
