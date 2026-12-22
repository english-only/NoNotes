"use client";

import {
  ArrowLeft,
  Check,
  Copy,
  FileText,
  Globe,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { cn } from "@/utils/cn";
import { useMananQuery } from "@/lib/database/manan/client";
import {
  deleteSource,
  getCourse,
  getSource,
  listChunks,
} from "@/lib/database/manan/repositories";
import type { Chunk, Source } from "@/lib/database/manan/schema";

const KIND_LABEL: Record<Source["kind"], string> = {
  text: "Pasted text",
  markdown: "Markdown",
  pdf: "PDF",
  url: "Web page",
};

export function SourceWorkspace({ sourceId }: { sourceId: string }) {
  const router = useRouter();
  const { push } = useToast();
  const params = useSearchParams();
  const chunkParam = params.get("chunk");
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [pageJump, setPageJump] = useState<string>("");

  const { data, loading } = useMananQuery(
    async () => {
      const source = await getSource(sourceId);
      if (!source) return null;
      const [chunks, course] = await Promise.all([listChunks(source.id), getCourse(source.courseId)]);
      return { source, chunks, courseTitle: course?.title ?? "Course" };
    },
    [sourceId],
    null,
  );

  useEffect(() => {
    if (!chunkParam) return;
    const target = document.getElementById(`chunk-${chunkParam}`);
    if (target) {
      target.scrollIntoView({ block: "center", behavior: "smooth" });
      target.focus({ preventScroll: true });
    }
  }, [chunkParam, data]);

  const pages = useMemo(() => {
    if (!data) return [];
    const seen = new Set<number>();
    for (const chunk of data.chunks) {
      if (chunk.page !== null) seen.add(chunk.page);
    }
    return [...seen].sort((a, b) => a - b);
  }, [data]);

  async function copy(text: string, id: string) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      window.setTimeout(() => setCopied(null), 1600);
    } catch {
      push({ title: "Could not copy", description: "Select the text instead.", tone: "warning" });
    }
  }

  async function remove() {
    if (!data) return;
    setDeleting(true);
    try {
      await deleteSource(data.source.id);
      push({ title: "Source deleted", description: data.source.title, tone: "success" });
      router.push("/library?type=sources");
    } finally {
      setDeleting(false);
    }
  }

  function jumpToPage(page: number) {
    setPageJump(String(page));
    const target = data?.chunks.find((chunk) => chunk.page === page);
    if (target) {
      document.getElementById(`chunk-${target.id}`)?.scrollIntoView({
        block: "start",
        behavior: "smooth",
      });
    }
  }

  if (loading) {
    return (
      <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6" role="status">
        <span className="sr-only">Loading the source</span>
        <Skeleton className="h-9 w-72" />
        <Skeleton className="mt-3 h-4 w-40" />
        <div className="mt-8 space-y-3">
          <Skeleton className="h-28 w-full" />
          <Skeleton className="h-28 w-full" />
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-16 text-center sm:px-6">
        <TriangleAlert aria-hidden="true" className="mx-auto size-6 text-warning" />
        <h1 className="mt-3 font-heading text-2xl font-semibold">This source is not here</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          It may have been deleted. Your notes are not affected.
        </p>
        <Link className="mt-6 inline-flex text-sm font-medium text-primary hover:underline" href="/library">
          Back to the Library
        </Link>
      </div>
    );
  }

  const { source, chunks, courseTitle } = data;

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 pb-24 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center gap-2">
        <Link
          className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors duration-(--motion-micro) hover:text-foreground"
          href="/library?type=sources"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Library
        </Link>
        <span aria-hidden="true" className="text-border">/</span>
        <p className="truncate text-sm text-muted-foreground">{courseTitle}</p>
        <Button
          className="ml-auto"
          onClick={() => setConfirming(true)}
          size="sm"
          variant="ghost"
        >
          <Trash2 aria-hidden="true" />
          Delete
        </Button>
      </div>

      <header className="border-b border-border/70 pb-5">
        <div className="flex items-start gap-3">
          <span className="mt-1 flex size-10 shrink-0 items-center justify-center rounded-xl border border-border/70 bg-surface-2 text-muted-foreground">
            {source.kind === "url" ? (
              <Globe aria-hidden="true" className="size-5" />
            ) : (
              <FileText aria-hidden="true" className="size-5" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="font-heading text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
              {source.title}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
              <span className="rounded-full border border-border/70 px-2 py-0.5">
                {KIND_LABEL[source.kind]}
              </span>
              {source.originalName ? <span className="truncate">{source.originalName}</span> : null}
              {source.pageCount > 0 ? (
                <span className="font-mono tabular-nums">{source.pageCount} pages</span>
              ) : null}
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{chunks.length} chunks</span>
              <span aria-hidden="true">·</span>
              <span>
                Added{" "}
                {new Intl.DateTimeFormat("en-AU", {
                  day: "numeric",
                  month: "short",
                  year: "numeric",
                }).format(new Date(source.createdAt))}
              </span>
            </p>
          </div>
        </div>
      </header>

      {pages.length > 1 ? (
        <div className="flex flex-wrap items-center gap-1.5" aria-label="Pages">
          <span className="mr-1 text-2xs tracking-eyebrow text-muted-foreground uppercase">Pages</span>
          {pages.map((page) => (
            <button
              aria-pressed={pageJump === String(page)}
              className={cn(
                "h-6 min-w-7 rounded-md border px-1.5 font-mono text-2xs tabular-nums transition-[color,background-color,border-color] duration-(--motion-micro)",
                pageJump === String(page)
                  ? "border-primary/40 bg-primary/10 text-primary"
                  : "border-border/70 text-muted-foreground hover:border-foreground/25 hover:text-foreground",
              )}
              key={page}
              onClick={() => jumpToPage(page)}
              type="button"
            >
              {page}
            </button>
          ))}
        </div>
      ) : null}

      {chunks.length === 0 ? (
        <p className="rounded-xl border border-dashed border-border/80 px-4 py-6 text-sm text-muted-foreground">
          This source has no chunks. Its text is below.
        </p>
      ) : (
        <ol className="flex flex-col gap-3">
          {chunks.map((chunk) => (
            <ChunkCard
              chunk={chunk}
              copied={copied === chunk.id}
              highlighted={chunk.id === chunkParam}
              key={chunk.id}
              onCopy={() => void copy(chunk.text, chunk.id)}
            />
          ))}
        </ol>
      )}

      <details className="rounded-xl border border-border/70 bg-card/40 px-4 py-3">
        <summary className="cursor-pointer text-sm font-medium">Full text</summary>
        <div className="mt-3 max-h-96 overflow-y-auto border-t border-border/60 pt-3 text-sm leading-7 whitespace-pre-wrap text-foreground/85">
          {source.text}
        </div>
      </details>

      <Dialog onOpenChange={setConfirming} open={confirming}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this source?</DialogTitle>
            <DialogDescription>
              “{source.title}” and its {chunks.length} chunks are removed from this device. Notes
              and cards made from it stay. This cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setConfirming(false)} variant="outline">
              Keep it
            </Button>
            <Button loading={deleting} onClick={() => void remove()} variant="destructive">
              Delete source
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}

function ChunkCard({
  chunk,
  highlighted,
  copied,
  onCopy,
}: {
  chunk: Chunk;
  highlighted: boolean;
  copied: boolean;
  onCopy: () => void;
}) {
  return (
    <li
      className={cn(
        "group rounded-xl border bg-card/40 px-4 py-3.5 transition-[border-color,background-color] duration-(--motion-micro)",
        highlighted
          ? "border-saffron/60 bg-saffron/10"
          : "border-border/70 hover:border-foreground/20",
      )}
      id={`chunk-${chunk.id}`}
      tabIndex={-1}
    >
      <div className="mb-1.5 flex items-center gap-2">
        <span className="font-mono text-2xs text-muted-foreground tabular-nums">
          {String(chunk.ordinal + 1).padStart(2, "0")}
        </span>
        {chunk.page !== null ? (
          <span className="rounded-full border border-border/70 px-1.5 py-0.5 text-2xs text-muted-foreground">
            Page {chunk.page}
          </span>
        ) : null}
        <button
          aria-label="Copy this chunk"
          className="ml-auto inline-flex items-center gap-1 rounded p-1 text-2xs text-muted-foreground opacity-0 transition-opacity duration-(--motion-micro) group-hover:opacity-100 focus-visible:opacity-100 hover:text-foreground"
          onClick={onCopy}
          type="button"
        >
          {copied ? <Check aria-hidden="true" className="size-3" /> : <Copy aria-hidden="true" className="size-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <p className="text-sm leading-7 whitespace-pre-wrap text-foreground/85">{chunk.text}</p>
    </li>
  );
}
