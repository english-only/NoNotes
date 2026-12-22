"use client";

import { FileText, Globe, Loader2, Type } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef, useState, type FormEvent } from "react";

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
import { addSource, listCourses, listSources, listTopics } from "@/lib/database/manan/repositories";
import type { PageAnchor, SourceKind, Topic } from "@/lib/database/manan/schema";
import {
  formatBytes,
  suggestTitle,
  TEXT_SOURCE_LIMIT,
  uniqueTitle,
  validatePdfFileName,
  validateTextSource,
} from "@/features/library/services/import";
import { importFromUrl, URL_DISCLOSURE } from "@/features/library/services/url-import";
import { cn } from "@/utils/cn";
import { useMananQuery } from "@/lib/database/manan/client";

type Format = "text" | "markdown" | "pdf" | "url";

const FORMATS: Array<{ value: Format; label: string; icon: typeof Type }> = [
  { value: "text", label: "Text", icon: Type },
  { value: "markdown", label: "Markdown", icon: FileText },
  { value: "pdf", label: "PDF", icon: FileText },
  { value: "url", label: "URL", icon: Globe },
];

export function AddSourceDialog({
  open,
  onOpenChange,
  defaultCourseId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultCourseId?: string;
}) {
  const router = useRouter();
  const { push } = useToast();
  const { data: courses } = useMananQuery(listCourses, [], []);
  const [format, setFormat] = useState<Format>("text");
  const [title, setTitle] = useState("");
  const [text, setText] = useState("");
  const [url, setUrl] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [courseId, setCourseId] = useState(defaultCourseId ?? "");
  const [topicId, setTopicId] = useState("");
  const [stage, setStage] = useState<"idle" | "working">("idle");
  const [message, setMessage] = useState("");
  const [progress, setProgress] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const cancelRef = useRef<AbortController | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const [wasOpen, setWasOpen] = useState(false);

  const { data: topics } = useMananQuery(
    () => (courseId ? listTopics(courseId) : Promise.resolve([] as Topic[])),
    [courseId],
    [] as Topic[],
  );

  // Reset on open during render, so no effect has to cascade a second render.
  if (open !== wasOpen) {
    setWasOpen(open);
    if (open) {
      setFormat("text");
      setTitle("");
      setText("");
      setUrl("");
      setFile(null);
      setCourseId(defaultCourseId ?? (courses.length === 1 ? courses[0].id : ""));
      setTopicId("");
      setStage("idle");
      setMessage("");
      setProgress(null);
      setError(null);
    }
  }

  const busy = stage === "working";

  const close = (next: boolean) => {
    if (!next && busy) {
      cancelRef.current?.abort();
    }
    if (!next) {
      setStage("idle");
      setProgress(null);
    }
    onOpenChange(next);
  };

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    if (!courseId) {
      setError("Pick the course this source belongs to.");
      return;
    }

    const controller = new AbortController();
    cancelRef.current = controller;
    setStage("working");
    setMessage("Preparing…");
    setProgress(null);

    try {
      let content = text;
      let sourceTitle = title.trim();
      let kind: SourceKind = format === "markdown" ? "markdown" : "text";
      let pageAnchors: PageAnchor[] | undefined;
      let pageCount = 0;
      let originalName: string | null = null;

      if (format === "text" || format === "markdown") {
        const failure = validateTextSource(content);
        if (failure) throw new Error(failure.message);
        if (!sourceTitle) sourceTitle = suggestTitle({ text: content });
        setMessage("Chunking the text…");
      }

      if (format === "pdf") {
        if (!file) throw new Error("Choose a PDF file first.");
        const nameError = validatePdfFileName(file.name);
        if (nameError) throw new Error(nameError.message);
        kind = "pdf";
        originalName = file.name;
        setMessage("Reading the PDF…");
        setProgress(0);
        const { readPdf } = await import("@/features/library/services/pdf");
        const result = await readPdf(file, {
          signal: controller.signal,
          onProgress: (done, total) => {
            setProgress(Math.round((done / total) * 100));
            setMessage(`Reading page ${done} of ${total}…`);
          },
        });
        content = result.text;
        pageAnchors = result.anchors;
        pageCount = result.pageCount;
        if (!sourceTitle) sourceTitle = result.title || suggestTitle({ fileName: file.name });
        setProgress(null);
        setMessage("Chunking the pages…");
      }

      if (format === "url") {
        if (!url.trim()) throw new Error("Paste a URL first.");
        kind = "url";
        setMessage("Fetching the page through the Manan server…");
        setProgress(null);
        const result = await importFromUrl(url, { signal: controller.signal });
        content = result.text;
        if (!sourceTitle) sourceTitle = result.title;
        setMessage("Chunking the page…");
      }

      if (controller.signal.aborted) throw new Error("The import was cancelled.");

      const existingTitles = (await listSources(courseId)).map((source) => source.title);
      const finalTitle = uniqueTitle(sourceTitle || "Untitled source", existingTitles);

      setMessage("Saving to this device…");
      const saved = await addSource({
        courseId,
        topicId: topicId || null,
        title: finalTitle,
        kind,
        text: content,
        originalName,
        pageAnchors,
        pageCount,
      });

      if (controller.signal.aborted) return;

      push({
        title: saved.duplicate ? "Already in your library" : "Source added",
        description: saved.duplicate
          ? "The same text was already saved, so Manan opened the existing copy. Nothing was duplicated."
          : `${finalTitle} · ${saved.chunks.length} chunk${saved.chunks.length === 1 ? "" : "s"}`,
        tone: "success",
      });
      setStage("idle");
      setProgress(null);
      onOpenChange(false);
      router.push(`/library/${saved.source.id}`);
    } catch (cause) {
      if (controller.signal.aborted) {
        setError("The import was cancelled. Nothing was saved.");
      } else if (
        cause instanceof DOMException &&
        (cause.name === "QuotaExceededError" || cause.code === 22)
      ) {
        setError(
          "This browser is out of storage for this site. Export your data from Settings, delete a large source, then try again. The file is still selected.",
        );
      } else if (cause instanceof Error && cause.name === "QuotaExceededError") {
        setError(
          "This browser is out of storage for this site. Export your data from Settings, delete a large source, then try again. The file is still selected.",
        );
      } else {
        setError(cause instanceof Error ? cause.message : "The source could not be imported.");
      }
      setStage("idle");
      setProgress(null);
    } finally {
      cancelRef.current = null;
    }
  }

  const canSubmit =
    !busy &&
    Boolean(courseId) &&
    ((format === "text" || format === "markdown") ? Boolean(text.trim()) : true) &&
    (format !== "pdf" || Boolean(file)) &&
    (format !== "url" || Boolean(url.trim()));

  return (
    <Dialog onOpenChange={close} open={open}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Add a source</DialogTitle>
          <DialogDescription>
            Everything stays on this device. PDFs are read here, not uploaded.
          </DialogDescription>
        </DialogHeader>

        <form className="flex flex-col gap-4" onSubmit={(event) => void submit(event)}>
          <div aria-label="Source format" className="flex flex-wrap gap-1.5" role="group">
            {FORMATS.map(({ value, label, icon: Icon }) => (
              <button
                aria-pressed={format === value}
                className={cn(
                  "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-medium transition-[color,background-color,border-color] duration-(--motion-micro)",
                  format === value
                    ? "border-primary/40 bg-primary/10 text-primary"
                    : "border-border/70 text-muted-foreground hover:border-foreground/25 hover:text-foreground",
                )}
                key={value}
                onClick={() => {
                  setFormat(value);
                  setError(null);
                }}
                type="button"
              >
                <Icon aria-hidden="true" className="size-3.5" />
                {label}
              </button>
            ))}
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium" htmlFor="source-course">
                Course
              </label>
              <select
                className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none transition-colors duration-(--motion-micro) focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                id="source-course"
                onChange={(event) => {
                  setCourseId(event.target.value);
                  setTopicId("");
                }}
                required
                value={courseId}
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
              <label className="text-sm font-medium" htmlFor="source-topic">
                Topic <span className="font-normal text-muted-foreground">(optional)</span>
              </label>
              <select
                className="h-9 w-full rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none transition-colors duration-(--motion-micro) focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:opacity-50"
                disabled={!courseId || topics.length === 0}
                id="source-topic"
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
            <p className="rounded-lg border border-saffron/40 bg-saffron/10 px-3 py-2 text-sm text-foreground">
              Add a course first. Sources belong to a course so they can feed practice and the
              tutor.
            </p>
          ) : null}

          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="source-title">
              Title <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Input
              id="source-title"
              onChange={(event) => setTitle(event.target.value)}
              placeholder="Manan suggests one from the file or page"
              value={title}
            />
          </div>

          {format === "text" || format === "markdown" ? (
            <div className="flex flex-col gap-1.5">
              <label className="text-sm font-medium" htmlFor="source-text">
                {format === "markdown" ? "Markdown" : "Text"}
              </label>
              <Textarea
                className="min-h-44 font-mono text-[13px] leading-6"
                id="source-text"
                onChange={(event) => setText(event.target.value)}
                placeholder={
                  format === "markdown"
                    ? "## Series and sequences\n\nAn arithmetic sequence adds a constant difference."
                    : "Paste the material you want to study."
                }
                value={text}
              />
              <p className="text-xs text-muted-foreground">
                {formatBytes(new TextEncoder().encode(text).length)} of{" "}
                {formatBytes(TEXT_SOURCE_LIMIT)} · Markdown is stored as text, so search still finds
                every word.
              </p>
            </div>
          ) : null}

          {format === "pdf" ? (
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium" htmlFor="source-file">
                PDF file
              </label>
              <input
                accept="application/pdf,.pdf"
                className="sr-only"
                id="source-file"
                onChange={(event) => {
                  const next = event.target.files?.[0] ?? null;
                  setFile(next);
                  if (next && !title.trim()) setTitle(suggestTitle({ fileName: next.name }));
                }}
                ref={fileRef}
                type="file"
              />
              <div className="flex items-center gap-2 rounded-lg border border-dashed border-border/80 px-3 py-3">
                <FileText aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm">{file ? file.name : "No file chosen"}</p>
                  <p className="text-xs text-muted-foreground">
                    {file ? formatBytes(file.size) : "Up to 70 MB. Read on this device."}
                  </p>
                </div>
                <Button onClick={() => fileRef.current?.click()} size="sm" type="button" variant="outline">
                  {file ? "Change" : "Choose"}
                </Button>
              </div>
            </div>
          ) : null}

          {format === "url" ? (
            <div className="flex flex-col gap-2">
              <label className="text-sm font-medium" htmlFor="source-url">
                Page URL
              </label>
              <Input
                id="source-url"
                onChange={(event) => setUrl(event.target.value)}
                onBlur={() => {
                  if (!title.trim() && url.trim()) setTitle(suggestTitle({ url }));
                }}
                placeholder="https://example.com/article"
                type="url"
                value={url}
              />
              <p className="rounded-lg border border-border/70 bg-surface-2 px-3 py-2 text-xs leading-5 text-muted-foreground">
                {URL_DISCLOSURE}
              </p>
            </div>
          ) : null}

          {busy ? (
            <div className="flex flex-col gap-2" role="status">
              <div className="flex items-center justify-between gap-3">
                <p className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
                  {message}
                </p>
                <Button
                  onClick={() => cancelRef.current?.abort()}
                  size="xs"
                  type="button"
                  variant="outline"
                >
                  Cancel
                </Button>
              </div>
              {progress !== null ? (
                <div
                  aria-label="PDF reading progress"
                  aria-valuemax={100}
                  aria-valuemin={0}
                  aria-valuenow={progress}
                  className="h-1.5 w-full overflow-hidden rounded-full bg-muted"
                  role="progressbar"
                >
                  <div
                    className="h-full rounded-full bg-primary transition-[width] duration-(--motion-micro)"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              ) : null}
            </div>
          ) : null}

          {error ? (
            <p
              className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive"
              role="alert"
            >
              {error}
            </p>
          ) : null}

          <DialogFooter>
            <Button onClick={() => close(false)} type="button" variant="outline">
              Cancel
            </Button>
            <Button disabled={!canSubmit} loading={busy} type="submit">
              {busy ? "Importing…" : "Add source"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
