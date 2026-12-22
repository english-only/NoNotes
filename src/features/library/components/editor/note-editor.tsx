"use client";

/**
 * The Manan note editor. A block editor with the frozen block set
 * (SPEC [10.5]): heading, paragraph, list, quote, callout, code, maths, table,
 * divider. Autosaves 600 ms after the last keystroke and on blur; keeps the
 * save state visible. Images are out of scope for 1.0.
 */

import {
  ArrowLeft,
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  Loader2,
  Plus,
  Trash2,
  TriangleAlert,
  Wand2,
} from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { ImageBlock } from "@/features/library/components/editor/image-block";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/toast";
import {
  BLOCK_LABELS,
  blocksToMarkdown,
  createBlock,
  normaliseBlocks,
  type BlockType,
} from "@/features/library/services/blocks";
import {
  addBlob,
  addCards,
  blocksToPlainText,
  countWords,
  getCourse,
  getNote,
  listTopics,
  saveNote,
} from "@/lib/database/manan/repositories";
import { resizeImageFile } from "@/features/library/services/images";
import { useStudyTimer } from "@/hooks/use-study-timer";
import type { Note, NoteBlock } from "@/lib/database/manan/schema";

type SaveState = "idle" | "dirty" | "saving" | "saved" | "error";

const AUTOSAVE_MS = 600;

const TYPE_ORDER: BlockType[] = [
  "paragraph",
  "heading",
  "list",
  "quote",
  "callout",
  "code",
  "maths",
  "table",
  "image",
  "divider",
];

export function NoteEditor({ noteId }: { noteId: string }) {
  const { push } = useToast();
  const [note, setNote] = useState<Note | null>(null);
  const [courseTitle, setCourseTitle] = useState("");
  const [topicTitle, setTopicTitle] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [blocks, setBlocks] = useState<NoteBlock[]>([]);
  const [status, setStatus] = useState<"loading" | "ready" | "missing" | "error">("loading");
  const [saveState, setSaveState] = useState<SaveState>("idle");
  const [savedAt, setSavedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const lastSaved = useRef<string>("");
  const timer = useRef<number | null>(null);
  const saveSeq = useRef(0);
  const mounted = useRef(true);
  const [cardFor, setCardFor] = useState<NoteBlock | null>(null);
  const imageInput = useRef<HTMLInputElement | null>(null);
  const [imageBusy, setImageBusy] = useState(false);

  useStudyTimer({
    courseId: note?.courseId ?? null,
    kind: "note",
    enabled: status === "ready" && Boolean(note),
  });

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const row = await getNote(noteId);
        if (cancelled) return;
        if (!row) {
          setStatus("missing");
          return;
        }
        const [course, topicRows] = await Promise.all([
          getCourse(row.courseId),
          listTopics(row.courseId),
        ]);
        if (cancelled) return;
        const normalised = normaliseBlocks(row.blocks);
        setNote(row);
        setCourseTitle(course?.title ?? "Course");
        setTopicTitle(topicRows.find((topic) => topic.id === row.topicId)?.title ?? null);
        setTitle(row.title);
        setBlocks(normalised);
        lastSaved.current = JSON.stringify({ title: row.title, blocks: normalised });
        setStatus("ready");
      } catch {
        if (!cancelled) setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [noteId]);

  const persist = useCallback(
    async (nextTitle: string, nextBlocks: NoteBlock[], visible = true) => {
      if (!note) return;
      const snapshot = JSON.stringify({ title: nextTitle, blocks: nextBlocks });
      if (snapshot === lastSaved.current) {
        if (visible) setSaveState("saved");
        return;
      }
      const seq = ++saveSeq.current;
      if (visible) setSaveState("saving");
      try {
        const saved = await saveNote({ id: note.id, title: nextTitle, blocks: nextBlocks });
        if (!mounted.current || seq !== saveSeq.current) return;
        if (saved) {
          lastSaved.current = snapshot;
          setNote(saved);
          setSavedAt(saved.updatedAt);
          setSaveState("saved");
          setError(null);
        }
      } catch {
        if (!mounted.current) return;
        setSaveState("error");
        setError("Manan could not save this note. Your text is still here; try again.");
      }
    },
    [note],
  );

  // Autosave on a 600 ms idle debounce.
  useEffect(() => {
    if (status !== "ready" || !note) return;
    if (JSON.stringify({ title, blocks }) === lastSaved.current) return;
    setSaveState("dirty");
    if (timer.current) window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      void persist(title, blocks, false);
    }, AUTOSAVE_MS);
    return () => {
      if (timer.current) window.clearTimeout(timer.current);
    };
  }, [title, blocks, status, note, persist]);

  // Save on blur and before the tab closes.
  useEffect(() => {
    if (status !== "ready") return;
    const flush = () => {
      if (JSON.stringify({ title, blocks }) !== lastSaved.current) {
        void persist(title, blocks, false);
      }
    };
    const onVisibility = () => {
      if (document.visibilityState === "hidden") flush();
    };
    window.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("beforeunload", flush);
    return () => {
      window.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("beforeunload", flush);
    };
  }, [title, blocks, status, persist]);

  const wordCount = useMemo(() => countWords(blocksToPlainText(blocks)), [blocks]);

  const updateBlock = (index: number, patch: Partial<NoteBlock>) => {
    setBlocks((current) =>
      current.map((block, position) => (position === index ? { ...block, ...patch } : block)),
    );
  };

  const moveBlock = (index: number, direction: -1 | 1) => {
    setBlocks((current) => {
      const next = [...current];
      const target = index + direction;
      if (target < 0 || target >= next.length) return current;
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const removeBlock = (index: number) => {
    setBlocks((current) => (current.length === 1 ? current : current.filter((_, i) => i !== index)));
  };

  const addBlock = (type: BlockType) => {
    if (type === "image") {
      imageInput.current?.click();
      return;
    }
    setBlocks((current) => [...current, createBlock(type)]);
  };

  const onImageFile = async (file: File) => {
    setImageBusy(true);
    try {
      const resized = await resizeImageFile(file);
      const row = await addBlob({
        blob: resized.blob,
        mime: resized.mime,
        width: resized.width,
        height: resized.height,
      });
      setBlocks((current) => [
        ...current,
        { ...createBlock("image"), blobId: row.id, alt: file.name.replace(/\.[^.]+$/, "") },
      ]);
      push({ title: "Image added", description: "Resized to fit the page and saved in this browser.", tone: "success" });
    } catch (cause) {
      push({
        title: "The image could not be added",
        description: cause instanceof Error ? cause.message : "Choose another file and try again.",
        tone: "warning",
      });
    } finally {
      setImageBusy(false);
    }
  };

  const exportMarkdown = () => {
    const blob = new Blob([blocksToMarkdown(title || "Untitled note", blocks)], {
      type: "text/markdown;charset=utf-8",
    });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${(title || "note").replace(/[^\w\- ]+/g, "").trim() || "note"}.md`;
    anchor.click();
    URL.revokeObjectURL(url);
    push({ title: "Markdown exported", tone: "success" });
  };

  if (status === "loading") {
    return (
      <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6" role="status">
        <span className="sr-only">Loading the note</span>
        <div className="h-8 w-52 animate-pulse rounded-lg bg-muted/60" />
        <div className="mt-6 space-y-3">
          {[0, 1, 2, 3].map((row) => (
            <div className="h-24 animate-pulse rounded-xl bg-muted/40" key={row} />
          ))}
        </div>
      </div>
    );
  }

  if (status === "missing") {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-16 text-center sm:px-6">
        <h1 className="font-heading text-2xl font-semibold">This note is not here</h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          It may have been deleted, or the link is from an older export.
        </p>
        <Link className="mt-6 inline-flex text-sm font-medium text-primary hover:underline" href="/library">
          Back to the Library
        </Link>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-16 text-center sm:px-6" role="alert">
        <TriangleAlert aria-hidden="true" className="mx-auto size-6 text-warning" />
        <h1 className="mt-3 font-heading text-2xl font-semibold">The note could not be opened</h1>
        <p className="mt-2 text-sm text-muted-foreground">Reload the page to try again.</p>
      </div>
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-6 pb-24 sm:px-6 lg:px-8">
      <div className="flex flex-wrap items-center gap-3">
        <Link
          className="inline-flex min-h-11 items-center gap-1.5 text-sm text-muted-foreground transition-colors duration-(--motion-micro) hover:text-foreground"
          href="/library?type=notes"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Library
        </Link>
        <span aria-hidden="true" className="text-border">/</span>
        <p className="truncate text-sm text-muted-foreground">{courseTitle}</p>
        {topicTitle ? (
          <>
            <span aria-hidden="true" className="text-border">/</span>
            <p className="truncate text-sm text-muted-foreground">{topicTitle}</p>
          </>
        ) : null}
        <div className="ml-auto flex items-center gap-2">
          <Button className="min-h-11" onClick={exportMarkdown} size="sm" variant="outline">
            <Download aria-hidden="true" />
            Markdown
          </Button>
          <SaveIndicator onRetry={() => void persist(title, blocks)} state={saveState} savedAt={savedAt} />
        </div>
      </div>

      <header className="border-b border-border/70 pb-5">
        <Input
          aria-label="Note title"
          className="h-auto border-none bg-transparent px-0 font-heading text-3xl font-semibold tracking-[-0.03em] shadow-none focus-visible:ring-0 sm:text-4xl"
          onBlur={() => void persist(title, blocks)}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Untitled note"
          value={title}
        />
        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
          <span className="font-mono tabular-nums">{wordCount} words</span>
          <span>{blocks.length} blocks</span>
          {note?.updatedAt ? (
            <span>
              Last saved{" "}
              {new Intl.DateTimeFormat("en-AU", { hour: "numeric", minute: "2-digit" }).format(
                new Date(savedAt ?? note.updatedAt),
              )}
            </span>
          ) : null}
        </div>
      </header>

      {error ? (
        <p className="rounded-lg border border-destructive/40 bg-destructive/10 px-3 py-2 text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}

      <div className="flex flex-col gap-3" onBlur={() => void persist(title, blocks)}>
        {blocks.map((block, index) => (
          <BlockRow
            index={index}
            key={block.id}
            makeCard={block.type === "paragraph" || block.type === "quote" || block.type === "callout"}
            block={block}
            onChange={(patch) => updateBlock(index, patch)}
            onMakeCard={() => setCardFor(block)}
            onMove={(direction) => moveBlock(index, direction)}
            onRemove={() => removeBlock(index)}
            topicTitle={topicTitle}
          />
        ))}
      </div>

      <section aria-labelledby="add-block" className="rounded-xl border border-dashed border-border/80 px-3 py-3">
        <h2 className="sr-only" id="add-block">
          Add a block
        </h2>
        <input
          accept="image/png,image/jpeg,image/webp"
          aria-label="Choose an image for the note"
          className="sr-only"
          onChange={(event) => {
            const file = event.target.files?.[0];
            event.target.value = "";
            if (file) void onImageFile(file);
          }}
          ref={imageInput}
          tabIndex={-1}
          type="file"
        />
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-1 text-2xs tracking-eyebrow text-muted-foreground uppercase">Add</span>
          {imageBusy ? (
            <span className="mr-2 inline-flex items-center gap-1 text-xs text-muted-foreground" role="status">
              <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
              Preparing image…
            </span>
          ) : null}
          {TYPE_ORDER.map((type) => (
            <Button
              className="min-h-11"
              key={type}
              onClick={() => addBlock(type)}
              size="sm"
              type="button"
              variant="ghost"
            >
              <Plus aria-hidden="true" />
              {BLOCK_LABELS[type]}
            </Button>
          ))}
        </div>
      </section>

      <MakeCardDialog
        block={cardFor}
        courseTitle={courseTitle}
        onClose={() => setCardFor(null)}
        onCreated={(front) => {
          setCardFor(null);
          push({
            title: "Card added to Review",
            description: front.length > 72 ? `${front.slice(0, 72)}…` : front,
            tone: "success",
          });
        }}
        courseId={note?.courseId ?? ""}
        topicId={note?.topicId ?? null}
        topicTitle={topicTitle}
      />
    </div>
  );
}

function SaveIndicator({
  state,
  savedAt,
  onRetry,
}: {
  state: SaveState;
  savedAt: number | null;
  onRetry: () => void;
}) {
  if (state === "saving") {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground" role="status">
        <Loader2 aria-hidden="true" className="size-3.5 animate-spin" />
        Saving…
      </span>
    );
  }
  if (state === "error") {
    return (
      <Button className="min-h-11" onClick={onRetry} size="sm" variant="destructive">
        <TriangleAlert aria-hidden="true" />
        Retry save
      </Button>
    );
  }
  if (state === "saved" || (state === "idle" && savedAt)) {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs text-success" role="status">
        <Check aria-hidden="true" className="size-3.5" />
        Saved
      </span>
    );
  }
  return <span className="text-xs text-muted-foreground">Autosaves as you type</span>;
}

function BlockRow({
  block,
  index,
  onChange,
  onMove,
  onRemove,
  onMakeCard,
  makeCard,
  topicTitle,
}: {
  block: NoteBlock;
  index: number;
  onChange: (patch: Partial<NoteBlock>) => void;
  onMove: (direction: -1 | 1) => void;
  onRemove: () => void;
  onMakeCard?: () => void;
  makeCard: boolean;
  topicTitle: string | null;
}) {
  const label = BLOCK_LABELS[(block.type as BlockType) ?? "paragraph"] ?? "Block";
  return (
    <article
      className="group/block relative rounded-xl border border-transparent px-2 py-1.5 transition-[border-color,background-color] duration-(--motion-micro) hover:border-border/60 hover:bg-card/30 focus-within:border-border focus-within:bg-card/40"
      data-block-id={block.id}
    >
      <div className="mb-1 flex items-center gap-1.5 opacity-0 transition-opacity duration-(--motion-micro) group-hover/block:opacity-100 group-focus-within/block:opacity-100">
        <span className="mr-auto text-2xs tracking-eyebrow text-muted-foreground uppercase">{label}</span>
        <IconAction label="Move block up" onClick={() => onMove(-1)}>
          <ArrowUp aria-hidden="true" />
        </IconAction>
        <IconAction label="Move block down" onClick={() => onMove(1)}>
          <ArrowDown aria-hidden="true" />
        </IconAction>
        <IconAction label="Delete block" onClick={onRemove} tone="danger">
          <Trash2 aria-hidden="true" />
        </IconAction>
        {makeCard && onMakeCard ? (
          <Button
            className="min-h-11"
            onClick={onMakeCard}
            size="xs"
            type="button"
            variant="outline"
          >
            <Wand2 aria-hidden="true" />
            Make a card
          </Button>
        ) : null}
      </div>

      {block.type === "heading" ? (
        <input
          aria-label={`Heading block ${index + 1}`}
          className="w-full border-none bg-transparent font-heading text-xl font-semibold tracking-[-0.02em] outline-none placeholder:text-muted-foreground/60"
          onChange={(event) => onChange({ text: event.target.value })}
          placeholder="Heading"
          value={typeof block.text === "string" ? block.text : ""}
        />
      ) : block.type === "quote" ? (
        <Textarea
          aria-label={`Quote block ${index + 1}`}
          className="min-h-16 rounded-lg border border-border/60 bg-surface-2/50 pl-3 text-sm leading-7 italic shadow-none"
          onChange={(event) => onChange({ text: event.target.value })}
          placeholder="A quotation worth keeping"
          value={typeof block.text === "string" ? block.text : ""}
        />
      ) : block.type === "callout" ? (
        <Textarea
          aria-label={`Callout block ${index + 1}`}
          className="min-h-16 border border-saffron/30 bg-saffron/5 text-sm leading-7 shadow-none"
          onChange={(event) => onChange({ text: event.target.value })}
          placeholder="A reminder for revision"
          value={typeof block.text === "string" ? block.text : ""}
        />
      ) : block.type === "code" ? (
        <Textarea
          aria-label={`Code block ${index + 1}`}
          className="min-h-24 rounded-lg border border-border/70 bg-surface-2 font-mono text-[13px] leading-6"
          onChange={(event) => onChange({ text: event.target.value })}
          placeholder="Code"
          spellCheck={false}
          value={typeof block.text === "string" ? block.text : ""}
        />
      ) : block.type === "maths" ? (
        <div className="rounded-lg border border-border/70 bg-surface-2 px-4 py-3">
          <p className="text-3xs tracking-eyebrow text-muted-foreground uppercase">LaTeX</p>
          <Textarea
            aria-label={`Maths block ${index + 1}`}
            className="mt-1 min-h-12 border-none bg-transparent p-0 font-mono text-sm shadow-none"
            onChange={(event) => onChange({ text: event.target.value })}
            placeholder="f(x) = ax^2 + bx + c"
            spellCheck={false}
            value={typeof block.text === "string" ? block.text : ""}
          />
          <p className="mt-2 border-t border-border/60 pt-2 font-heading text-lg text-foreground italic">
            {typeof block.text === "string" && block.text.trim()
              ? block.text
              : "Rendered maths appears here"}
          </p>
        </div>
      ) : block.type === "list" ? (
        <ListBlock block={block} index={index} onChange={onChange} />
      ) : block.type === "table" ? (
        <TableBlock block={block} index={index} onChange={onChange} />
      ) : block.type === "image" ? (
        <ImageBlock block={block} index={index} onChange={onChange} />
      ) : block.type === "divider" ? (
        <hr className="my-3 border-border" />
      ) : (
        <Textarea
          aria-label={`Paragraph block ${index + 1}`}
          className="min-h-16 border-none bg-transparent p-0 text-[15px] leading-7 shadow-none"
          onChange={(event) => onChange({ text: event.target.value })}
          placeholder={topicTitle ? `Write about ${topicTitle}…` : "Write something…"}
          value={typeof block.text === "string" ? block.text : ""}
        />
      )}
    </article>
  );
}

function ListBlock({
  block,
  index,
  onChange,
}: {
  block: NoteBlock;
  index: number;
  onChange: (patch: Partial<NoteBlock>) => void;
}) {
  const items = Array.isArray(block.items) ? (block.items as string[]) : [""];
  const setItems = (next: string[]) => onChange({ items: next });
  return (
    <ul className="flex flex-col gap-1">
      {items.map((item, itemIndex) => (
        <li className="flex items-start gap-2" key={itemIndex}>
          <span aria-hidden="true" className="mt-2 size-1.5 shrink-0 rounded-full bg-saffron" />
          <input
            aria-label={`List item ${itemIndex + 1} of block ${index + 1}`}
            className="w-full border-none bg-transparent py-0.5 text-[15px] leading-7 outline-none placeholder:text-muted-foreground/60"
            onChange={(event) =>
              setItems(items.map((value, position) => (position === itemIndex ? event.target.value : value)))
            }
            onKeyDown={(event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                setItems([...items.slice(0, itemIndex + 1), "", ...items.slice(itemIndex + 1)]);
              }
            }}
            value={item}
          />
        </li>
      ))}
      <li>
        <Button
          className="min-h-11"
          onClick={() => setItems([...items, ""])}
          size="xs"
          type="button"
          variant="ghost"
        >
          <Plus aria-hidden="true" />
          Item
        </Button>
      </li>
    </ul>
  );
}

function TableBlock({
  block,
  index,
  onChange,
}: {
  block: NoteBlock;
  index: number;
  onChange: (patch: Partial<NoteBlock>) => void;
}) {
  const rows = Array.isArray(block.rows) ? (block.rows as string[][]) : [["", ""]];
  const setCell = (row: number, column: number, value: string) => {
    onChange({
      rows: rows.map((cells, rowIndex) =>
        rowIndex === row
          ? cells.map((cell, columnIndex) => (columnIndex === column ? value : cell))
          : cells,
      ),
    });
  };
  return (
    <div className="overflow-x-auto rounded-lg border border-border/70">
      <table className="w-full border-collapse text-sm">
        <tbody>
          {rows.map((cells, rowIndex) => (
            <tr className="border-b border-border/60 last:border-0" key={rowIndex}>
              {cells.map((cell, columnIndex) => (
                <td className="p-0" key={columnIndex}>
                  <input
                    aria-label={`Table cell row ${rowIndex + 1} column ${columnIndex + 1} in block ${index + 1}`}
                    className="w-full border-0 bg-transparent px-3 py-2 outline-none focus:bg-surface-2"
                    onChange={(event) => setCell(rowIndex, columnIndex, event.target.value)}
                    value={cell}
                  />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="flex gap-1 border-t border-border/60 px-1 py-1">
        <Button
          className="min-h-11"
          onClick={() => onChange({ rows: [...rows, rows[0]?.map(() => "") ?? [""]] })}
          size="xs"
          type="button"
          variant="ghost"
        >
          <Plus aria-hidden="true" />
          Row
        </Button>
        <Button
          className="min-h-11"
          onClick={() => onChange({ rows: rows.map((cells) => [...cells, ""]) })}
          size="xs"
          type="button"
          variant="ghost"
        >
          <Plus aria-hidden="true" />
          Column
        </Button>
      </div>
    </div>
  );
}

function IconAction({
  label,
  onClick,
  children,
  tone = "default",
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
  tone?: "default" | "danger";
}) {
  return (
    <button
      aria-label={label}
      className={
        tone === "danger"
          ? "inline-flex min-h-11 min-w-11 items-center justify-center rounded text-muted-foreground transition-colors duration-(--motion-micro) hover:text-destructive"
          : "inline-flex min-h-11 min-w-11 items-center justify-center rounded text-muted-foreground transition-colors duration-(--motion-micro) hover:text-foreground"
      }
      onClick={onClick}
      type="button"
    >
      <span className="block size-3.5 [&_svg]:size-3.5">{children}</span>
    </button>
  );
}

function MakeCardDialog({
  block,
  courseId,
  topicId,
  courseTitle,
  topicTitle,
  onClose,
  onCreated,
}: {
  block: NoteBlock | null;
  courseId: string;
  topicId: string | null;
  courseTitle: string;
  topicTitle: string | null;
  onClose: () => void;
  onCreated: (front: string) => void;
}) {
  const front = typeof block?.text === "string" ? block.text.trim() : "";
  const suggested = useMemo(() => {
    if (!front) return "";
    const first = front.split(/(?<=[.!?])\s/)[0] ?? front;
    return first.length > 140 ? `${first.slice(0, 140)}…` : first;
  }, [front]);
  const [back, setBack] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [openFor, setOpenFor] = useState<string | null>(null);

  // Reset when a different block opens, during render rather than in an effect.
  if ((block?.id ?? null) !== openFor) {
    setOpenFor(block?.id ?? null);
    setBack("");
    setError(null);
    setSaving(false);
  }

  const create = async () => {
    if (!front) return;
    setSaving(true);
    setError(null);
    try {
      await addCards([
        {
          courseId,
          topicId,
          front,
          back: back.trim() || "Recall this from the note.",
        },
      ]);
      onCreated(suggested || front);
    } catch {
      setError("The card could not be saved. Try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog onOpenChange={(open) => (!open ? onClose() : undefined)} open={Boolean(block)}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Make a card</DialogTitle>
          <DialogDescription>
            {courseTitle}
            {topicTitle ? ` · ${topicTitle}` : ""}. The card enters Review with a first due date of
            today.
          </DialogDescription>
        </DialogHeader>
        <div className="flex flex-col gap-3">
          <div>
            <p className="text-2xs tracking-eyebrow text-muted-foreground uppercase">Front</p>
            <p className="mt-1 max-h-32 overflow-y-auto rounded-lg border border-border/70 bg-surface-2 px-3 py-2 text-sm leading-6">
              {suggested || "Select a paragraph with some text."}
            </p>
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-sm font-medium" htmlFor="card-back">
              Back <span className="font-normal text-muted-foreground">(optional)</span>
            </label>
            <Textarea
              id="card-back"
              onChange={(event) => setBack(event.target.value)}
              placeholder="The answer you want to recall. Leave empty to recall the note itself."
              value={back}
            />
          </div>
          {error ? (
            <p className="text-sm text-destructive" role="alert">
              {error}
            </p>
          ) : null}
        </div>
        <DialogFooter>
          <Button onClick={onClose} type="button" variant="outline">
            Cancel
          </Button>
          <Button disabled={!front || saving} loading={saving} onClick={() => void create()} type="button">
            Add card
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
