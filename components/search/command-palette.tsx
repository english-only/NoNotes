"use client";

import { Search, FileText, BookOpen, Layers, PenLine, Loader2, X, PencilLine } from "lucide-react";
import { useRouter } from "next/navigation";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  startTransition,
} from "react";

import { Button } from "@/components/ui/button";
import { navigationItems } from "@/components/layout/navigation";
import {
  listCourses,
  listNotes,
  listQuestions,
  listSources,
  listTopics,
} from "@/lib/db/manan/repositories";

/**
 * The command palette (ADR-12, SPEC [6.3]).
 *
 * It is a jump surface, not a search engine: it reads the nine areas plus the
 * learner's own courses, topics, notes, sources and questions once per open,
 * then filters them in memory. Opening it twice does not re-read a table.
 */

type PaletteItem = {
  id: string;
  type: "area" | "course" | "topic" | "note" | "source" | "question";
  title: string;
  excerpt?: string;
  parent?: string;
  href: string;
  haystack: string;
};

const TYPE_LABELS: Record<PaletteItem["type"], string> = {
  area: "Area",
  course: "Course",
  topic: "Topic",
  note: "Note",
  source: "Source",
  question: "Question",
};

const TYPE_ICONS = {
  area: BookOpen,
  course: BookOpen,
  topic: Layers,
  note: PenLine,
  source: FileText,
  question: PencilLine,
} as const;

async function loadPaletteItems(): Promise<PaletteItem[]> {
  const [courses, notes, sources, questions] = await Promise.all([
    listCourses(),
    listNotes(),
    listSources(),
    listQuestions(),
  ]);
  const topicsByCourse = await Promise.all(
    courses.map(async (course) => ({
      course,
      topics: await listTopics(course.id),
    })),
  );

  return [
    ...navigationItems.map((item) => ({
      id: `area:${item.href}`,
      type: "area" as const,
      title: item.label,
      href: item.href,
      haystack: `${item.label} area go`.toLowerCase(),
    })),
    ...courses.map((course) => ({
      id: `course:${course.id}`,
      type: "course" as const,
      title: course.title,
      href: `/courses/${course.id}`,
      haystack: `${course.title} ${course.code} course`.toLowerCase(),
    })),
    ...topicsByCourse.flatMap(({ course, topics }) =>
      topics.map((topic) => ({
        id: `topic:${topic.id}`,
        type: "topic" as const,
        title: topic.title,
        parent: course.title,
        href: `/courses/${course.id}`,
        haystack: `${topic.title} ${topic.summary} ${course.title} topic`.toLowerCase(),
      })),
    ),
    ...notes.map((note) => ({
      id: `note:${note.id}`,
      type: "note" as const,
      title: note.title,
      excerpt: note.plainText.slice(0, 120),
      href: `/library/note/${note.id}`,
      haystack: `${note.title} ${note.plainText}`.toLowerCase(),
    })),
    ...sources.map((source) => ({
      id: `source:${source.id}`,
      type: "source" as const,
      title: source.title,
      excerpt: source.text.slice(0, 120),
      href: `/library/${source.id}`,
      haystack: `${source.title} ${source.text.slice(0, 2000)}`.toLowerCase(),
    })),
    ...questions.map((question) => ({
      id: `question:${question.id}`,
      type: "question" as const,
      title: question.prompt,
      href: "/practice",
      haystack: `${question.prompt} question`.toLowerCase(),
    })),
  ];
}

function normalize(value: string): string {
  return value.normalize("NFKC").toLowerCase();
}

function filterItems(items: PaletteItem[], query: string): PaletteItem[] {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  if (!terms.length) return items.filter((item) => item.type === "area");
  return items
    .map((item) => {
      const title = normalize(item.title);
      let score = 0;
      for (const term of terms) {
        if (!item.haystack.includes(term)) return { item, score: -1 };
        if (title.startsWith(term)) score += 4;
        else if (title.includes(term)) score += 3;
        else score += 1;
      }
      if (item.type === "area") score += 2;
      return { item, score };
    })
    .filter((entry) => entry.score >= 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 14)
    .map((entry) => entry.item);
}

export function CommandPalette() {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [items, setItems] = useState<PaletteItem[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const wasOpen = useRef(false);
  const router = useRouter();

  const areaItems = useMemo<PaletteItem[]>(() =>
    navigationItems.map((item) => ({
      id: `area:${item.href}`,
      type: "area",
      title: item.label,
      href: item.href,
      haystack: `${item.label} area go`.toLowerCase(),
    })),
  [],
  );

  // The nine areas are always available, even before the stored data loads.
  const results = useMemo(
    () => (query.trim() ? filterItems(items, query) : areaItems),
    [areaItems, items, query],
  );

  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setOpen((value) => !value);
      } else if (event.key === "Escape") {
        // Escape closes from anywhere, including the first frame before the
        // input has received focus.
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, []);

  useEffect(() => {
    if (!open) {
      // Restore focus only after a close, never on first mount.
      if (wasOpen.current) triggerRef.current?.focus();
      wasOpen.current = false;
      return;
    }
    wasOpen.current = true;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const timer = window.setTimeout(() => inputRef.current?.focus(), 30);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.clearTimeout(timer);
    };
  }, [open]);

  useEffect(() => {
    if (!open || loaded) return;
    let cancelled = false;
    void loadPaletteItems().then((value) => {
      if (cancelled) return;
      startTransition(() => {
        setItems(value);
        setLoaded(true);
      });
    });
    return () => {
      cancelled = true;
    };
  }, [open, loaded]);

  useEffect(() => {
    const list = listRef.current;
    if (!list) return;
    const item = list.querySelector<HTMLElement>(`[data-index="${selectedIndex}"]`);
    item?.scrollIntoView({ block: "nearest" });
  }, [selectedIndex]);

  const close = useCallback(() => {
    setOpen(false);
    setQuery("");
  }, []);

  const navigate = useCallback(
    (item: PaletteItem) => {
      close();
      router.push(item.href);
    },
    [close, router],
  );

  const handleKeyDown = useCallback(
    (event: React.KeyboardEvent) => {
      if (event.key === "ArrowDown") {
        event.preventDefault();
        setSelectedIndex((index) => Math.min(index + 1, results.length - 1));
      } else if (event.key === "ArrowUp") {
        event.preventDefault();
        setSelectedIndex((index) => Math.max(index - 1, 0));
      } else if (event.key === "Enter" && results[selectedIndex]) {
        event.preventDefault();
        navigate(results[selectedIndex]);
      } else if (event.key === "Escape") {
        event.preventDefault();
        close();
      }
    },
    [close, navigate, results, selectedIndex],
  );

  if (!open) {
    return (
      <Button
        aria-haspopup="dialog"
        aria-label="Open search"
        className="flex items-center gap-2 rounded-lg border border-border/40 bg-muted/20 px-2.5 py-1.5 text-sm text-muted-foreground transition-colors duration-(--motion-micro) hover:bg-muted/40 hover:text-foreground"
        onClick={() => setOpen(true)}
        ref={triggerRef}
        variant="ghost"
      >
        <Search aria-hidden="true" className="size-3.5" />
        <span className="hidden sm:inline">Search</span>
        <kbd className="hidden rounded-md border border-border/40 bg-muted/30 px-1.5 py-0.5 font-mono text-2xs text-muted-foreground sm:inline">
          ⌘&nbsp;K
        </kbd>
      </Button>
    );
  }

  return (
    <>
      <div
        aria-hidden="true"
        className="fixed inset-0 z-50 bg-black/55 backdrop-blur-(--scrim-blur)"
        onClick={close}
      />
      <div
        aria-label="Search Manan"
        aria-modal="true"
        className="glass-overlay fixed top-[10%] left-1/2 z-50 flex max-h-[80dvh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 flex-col overflow-hidden rounded-xl"
        onKeyDown={handleKeyDown}
        role="dialog"
      >
        <div className="flex items-center gap-3 border-b border-border/50 px-4">
          <Search aria-hidden="true" className="size-4 shrink-0 text-muted-foreground" />
          <input
            aria-activedescendant={
              results[selectedIndex] ? `palette-${results[selectedIndex].id}` : undefined
            }
            aria-autocomplete="list"
            aria-controls="palette-results"
            aria-expanded={results.length > 0}
            aria-label="Search courses, notes, sources and areas"
            className="h-12 flex-1 bg-transparent text-sm text-foreground outline-none placeholder:text-muted-foreground"
            onChange={(event) => {
              setQuery(event.target.value);
              setSelectedIndex(0);
            }}
            placeholder="Search, or jump to an area…"
            ref={inputRef}
            role="combobox"
            type="text"
            value={query}
          />
          {!loaded ? (
            <Loader2 aria-hidden="true" className="size-4 animate-spin text-muted-foreground" />
          ) : null}
          <Button aria-label="Close search" onClick={close} size="icon-sm" variant="ghost">
            <X aria-hidden="true" />
          </Button>
        </div>

        <div
          aria-label="Results"
          className="flex-1 overflow-y-auto py-1"
          id="palette-results"
          ref={listRef}
          role="listbox"
        >
          {!query.trim() ? (
            <p className="px-4 py-2 text-micro font-medium tracking-caps text-muted-foreground uppercase">
              Go to
            </p>
          ) : null}

          {query.trim() && loaded && results.length === 0 ? (
            <div className="px-4 py-10 text-center">
              <p className="text-sm text-muted-foreground">No match for “{query}”.</p>
              <p className="mt-1 text-xs text-muted-foreground">
                Search a course, a topic, a note or a source.
              </p>
            </div>
          ) : null}

          {results.map((item, index) => {
            const Icon = TYPE_ICONS[item.type];
            return (
              <button
                aria-selected={index === selectedIndex}
                className={`flex w-full items-start gap-3 px-4 py-2.5 text-left text-sm transition-colors duration-(--motion-micro) ${
                  index === selectedIndex ? "bg-accent/40" : "hover:bg-muted/30"
                }`}
                data-index={index}
                id={`palette-${item.id}`}
                key={item.id}
                onClick={() => navigate(item)}
                onMouseEnter={() => setSelectedIndex(index)}
                role="option"
                type="button"
              >
                <Icon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-2">
                    <span className="truncate font-medium text-foreground">{item.title}</span>
                    <span className="shrink-0 rounded-md bg-muted/50 px-1.5 py-0.5 text-2xs text-muted-foreground">
                      {TYPE_LABELS[item.type]}
                    </span>
                  </span>
                  {item.excerpt ? (
                    <span className="mt-0.5 line-clamp-1 block text-xs text-muted-foreground">
                      {item.excerpt}
                    </span>
                  ) : null}
                  {item.parent ? (
                    <span className="mt-0.5 block text-2xs text-muted-foreground/80">
                      in {item.parent}
                    </span>
                  ) : null}
                </span>
              </button>
            );
          })}
        </div>

        <div className="border-t border-border/50 px-4 py-2 text-2xs text-muted-foreground">
          ↑↓ move · ↵ open · esc close
        </div>
      </div>
    </>
  );
}
