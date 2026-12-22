"use client";

import {
  ArrowUpRight,
  FileText,
  Library as LibraryIcon,
  NotebookPen,
  Plus,
  Search,
  Timer,
  X,
} from "lucide-react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { lazy, Suspense, useDeferredValue, useEffect, useMemo, useState, type ReactNode } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/utils/cn";
import { useMananQuery } from "@/lib/database/manan/client";
import {
  listCourses,
  listNotes,
  listPapers,
  listSources,
  listTopics,
} from "@/lib/database/manan/repositories";
import type { Course, Note, Paper, Source, Topic } from "@/lib/database/manan/schema";
import { excerptAround, searchLibrary, type LibraryDoc } from "@/features/library/services/search";

const AddNoteDialog = lazy(() =>
  import("./add-note-dialog").then((module) => ({ default: module.AddNoteDialog })),
);
const AddSourceDialog = lazy(() =>
  import("./add-source-dialog").then((module) => ({ default: module.AddSourceDialog })),
);

type Tab = "all" | "notes" | "sources" | "papers";

const TABS: Array<{ value: Tab; label: string }> = [
  { value: "all", label: "All" },
  { value: "notes", label: "Notes" },
  { value: "sources", label: "Sources" },
  { value: "papers", label: "Papers" },
];

const KIND_LABEL: Record<Source["kind"], string> = {
  text: "Text",
  markdown: "Markdown",
  pdf: "PDF",
  url: "URL",
};

function formatWhen(timestamp: number): string {
  const date = new Date(timestamp);
  const today = new Date();
  const sameYear = date.getFullYear() === today.getFullYear();
  return new Intl.DateTimeFormat("en-AU", {
    day: "numeric",
    month: "short",
    ...(sameYear ? {} : { year: "numeric" }),
  }).format(date);
}

export function LibraryScreen() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();

  const rawType = params.get("type");
  const type: Tab =
    rawType === "notes" || rawType === "sources" || rawType === "papers" ? rawType : "all";
  const courseFilter = params.get("course") ?? "";
  const topicFilter = params.get("topic") ?? "";
  const queryParam = params.get("q") ?? "";

  const [query, setQuery] = useState(queryParam);
  const deferredQuery = useDeferredValue(query);
  const [addSourceOpen, setAddSourceOpen] = useState(false);
  const [addNoteOpen, setAddNoteOpen] = useState(false);

  const { data: courses } = useMananQuery<Course[]>(listCourses, [], []);
  const { data: notes, loading: notesLoading } = useMananQuery<Note[]>(listNotes, [], []);
  const { data: sources, loading: sourcesLoading } = useMananQuery<Source[]>(listSources, [], []);
  const { data: papers } = useMananQuery<Paper[]>(listPapers, [], []);
  const { data: topics } = useMananQuery<Topic[]>(
    () => (courseFilter ? listTopics(courseFilter) : Promise.resolve([])),
    [courseFilter],
    [],
  );

  const courseName = useMemo(() => {
    const map = new Map(courses.map((course) => [course.id, course.title]));
    return (id: string) => map.get(id) ?? "Course";
  }, [courses]);

  function updateParams(patch: Record<string, string | null>) {
    const next = new URLSearchParams(params.toString());
    for (const [key, value] of Object.entries(patch)) {
      if (!value) next.delete(key);
      else next.set(key, value);
    }
    const queryString = next.toString();
    router.replace(queryString ? `${pathname}?${queryString}` : pathname, { scroll: false });
  }

  // Keep the URL in step with the typed query without adding history entries.
  useEffect(() => {
    if (query === queryParam) return;
    const handle = window.setTimeout(() => updateParams({ q: query.trim() || null }), 200);
    return () => window.clearTimeout(handle);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [query, queryParam]);

  const filteredNotes = useMemo(
    () =>
      notes
        .filter((note) => !courseFilter || note.courseId === courseFilter)
        .filter((note) => !topicFilter || note.topicId === topicFilter),
    [notes, courseFilter, topicFilter],
  );

  const filteredSources = useMemo(
    () =>
      sources
        .filter((source) => !courseFilter || source.courseId === courseFilter)
        .filter((source) => !topicFilter || source.topicId === topicFilter),
    [sources, courseFilter, topicFilter],
  );

  const filteredPapers = useMemo(
    () => papers.filter((paper) => !courseFilter || paper.courseId === courseFilter),
    [papers, courseFilter],
  );

  const docs = useMemo<LibraryDoc[]>(() => {
    const noteDocs = filteredNotes.map((note) => ({
      id: note.id,
      kind: "note" as const,
      title: note.title,
      text: note.plainText,
      href: `/library/note/${note.id}`,
      courseId: note.courseId,
      topicId: note.topicId,
      updatedAt: note.updatedAt,
    }));
    const sourceDocs = filteredSources.map((source) => ({
      id: source.id,
      kind: "source" as const,
      title: source.title,
      text: source.text.slice(0, 40_000),
      href: `/library/${source.id}`,
      courseId: source.courseId,
      topicId: source.topicId,
      updatedAt: source.updatedAt,
    }));
    return [...noteDocs, ...sourceDocs];
  }, [filteredNotes, filteredSources]);

  const results = useMemo(
    () => searchLibrary(docs, deferredQuery),
    [docs, deferredQuery],
  );

  const loading = notesLoading || sourcesLoading;
  const emptyLibrary = !loading && notes.length === 0 && sources.length === 0 && papers.length === 0;
  const total = notes.length + sources.length + papers.length;
  const activeTabCount =
    type === "notes"
      ? filteredNotes.length
      : type === "sources"
        ? filteredSources.length
        : type === "papers"
          ? filteredPapers.length
          : filteredNotes.length + filteredSources.length + filteredPapers.length;

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-7 px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-2xs font-medium tracking-eyebrow text-primary uppercase">Library</p>
          <h1 className="mt-2 font-heading text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
            Everything you study from.
          </h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            Your notes, the sources you import, and the papers you sit. All of it stays on this
            device.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button onClick={() => setAddNoteOpen(true)} variant="outline">
            <NotebookPen aria-hidden="true" />
            New note
          </Button>
          <Button onClick={() => setAddSourceOpen(true)}>
            <Plus aria-hidden="true" />
            Add source
          </Button>
        </div>
      </header>

      {emptyLibrary ? (
        <section className="overflow-hidden rounded-2xl border border-border/70 bg-card/40">
          <div className="grid gap-8 px-6 py-12 sm:px-10 lg:grid-cols-[1.1fr_0.9fr] lg:items-center lg:py-16">
            <div>
              <p className="inline-flex items-center gap-2 rounded-full border border-primary/25 bg-primary/5 px-3 py-1 text-2xs tracking-eyebrow text-primary uppercase">
                <LibraryIcon aria-hidden="true" className="size-3.5" />
                Start here
              </p>
              <h2 className="mt-4 font-heading text-2xl font-semibold tracking-[-0.02em]">
                Put one thing in, and the rest follows.
              </h2>
              <p className="mt-2 max-w-md text-sm leading-6 text-muted-foreground">
                A pasted paragraph is enough. Manan turns it into chunks you can search, notes you
                can write, and cards you can review. Nothing leaves this browser.
              </p>
              <div className="mt-6 flex flex-wrap gap-2">
                <Button onClick={() => setAddSourceOpen(true)}>
                  <Plus aria-hidden="true" />
                  Add your first source
                </Button>
                <Button onClick={() => setAddNoteOpen(true)} variant="outline">
                  <NotebookPen aria-hidden="true" />
                  Write a note instead
                </Button>
              </div>
              {courses.length === 0 ? (
                <p className="mt-4 text-xs leading-5 text-muted-foreground">
                  A source belongs to a course.{" "}
                  <Link className="font-medium text-primary hover:underline" href="/courses">
                    Choose your courses first
                  </Link>
                  .
                </p>
              ) : null}
            </div>
            <div aria-hidden="true" className="relative hidden min-h-72 lg:block">
              <div className="absolute inset-x-0 top-0 rounded-xl border border-border/70 bg-card px-5 py-4 shadow-[0_18px_40px_-32px_rgba(30,27,22,0.6)]">
                <p className="text-2xs tracking-eyebrow text-muted-foreground uppercase">Note</p>
                <p className="mt-1 font-heading text-base">How belonging is built</p>
                <div className="mt-2 space-y-1.5">
                  <span className="block h-1.5 w-11/12 rounded-full bg-border/70" />
                  <span className="block h-1.5 w-9/12 rounded-full bg-border/60" />
                  <span className="block h-1.5 w-10/12 rounded-full bg-border/50" />
                </div>
              </div>
              <div className="absolute inset-x-6 top-[7.5rem] rounded-xl border border-border/70 bg-surface-2 px-5 py-4">
                <p className="text-2xs tracking-eyebrow text-muted-foreground uppercase">Source</p>
                <p className="mt-1 text-sm">Module 4 · 12 pages · 31 chunks</p>
              </div>
              <div className="absolute inset-x-12 top-[13.75rem] rounded-xl border border-saffron/30 bg-saffron/10 px-5 py-4">
                <p className="text-2xs tracking-eyebrow text-saffron-ink uppercase">Review</p>
                <p className="mt-1 font-mono text-sm tabular-nums">18 cards due</p>
              </div>
            </div>
          </div>
        </section>
      ) : (
        <>
          <div className="flex flex-col gap-3">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <div className="relative min-w-0 flex-1">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
                />
                <Input
                  aria-label="Search notes and sources"
                  className="h-9 pl-8"
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search a phrase, a title, a page…"
                  value={query}
                />
                {query ? (
                  <button
                    aria-label="Clear search"
                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:text-foreground"
                    onClick={() => setQuery("")}
                    type="button"
                  >
                    <X aria-hidden="true" className="size-3.5" />
                  </button>
                ) : null}
              </div>
              <div className="flex gap-2">
                <label className="sr-only" htmlFor="library-course-filter">
                  Filter by course
                </label>
                <select
                  className="h-9 min-w-40 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                  id="library-course-filter"
                  onChange={(event) =>
                    updateParams({ course: event.target.value || null, topic: null })
                  }
                  value={courseFilter}
                >
                  <option value="">All courses</option>
                  {courses.map((course) => (
                    <option key={course.id} value={course.id}>
                      {course.title}
                    </option>
                  ))}
                </select>
                {courseFilter && topics.length > 0 ? (
                  <>
                    <label className="sr-only" htmlFor="library-topic-filter">
                      Filter by topic
                    </label>
                    <select
                      className="h-9 min-w-36 rounded-lg border border-input bg-transparent px-2.5 text-sm outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
                      id="library-topic-filter"
                      onChange={(event) => updateParams({ topic: event.target.value || null })}
                      value={topicFilter}
                    >
                      <option value="">All topics</option>
                      {topics.map((topic) => (
                        <option key={topic.id} value={topic.id}>
                          {topic.title}
                        </option>
                      ))}
                    </select>
                  </>
                ) : null}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div
                aria-label="Filter by type"
                className="flex flex-wrap items-center gap-1 rounded-lg border border-border/70 bg-card/40 p-1"
                role="group"
              >
                {TABS.map((tab) => {
                  const count =
                    tab.value === "notes"
                      ? notes.length
                      : tab.value === "sources"
                        ? sources.length
                        : tab.value === "papers"
                          ? papers.length
                          : total;
                  return (
                    <button
                      aria-pressed={type === tab.value}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium transition-[color,background-color] duration-(--motion-micro)",
                        type === tab.value
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                      key={tab.value}
                      onClick={() => updateParams({ type: tab.value === "all" ? null : tab.value })}
                      type="button"
                    >
                      {tab.label}
                      <span className="font-mono text-2xs tabular-nums opacity-70">{count}</span>
                    </button>
                  );
                })}
              </div>
              <p className="ml-auto text-xs text-muted-foreground">
                <span className="font-mono tabular-nums">{activeTabCount}</span>{" "}
                {activeTabCount === 1 ? "item" : "items"}
                {deferredQuery ? " found" : ""}
              </p>
            </div>
          </div>

          {loading ? (
            <div className="flex flex-col gap-2" role="status">
              <span className="sr-only">Loading the Library</span>
              {[0, 1, 2, 3].map((row) => (
                <Skeleton className="h-20 w-full" key={row} />
              ))}
            </div>
          ) : deferredQuery.trim() ? (
            results.length ? (
              <ul className="flex flex-col gap-2">
                {results.map((hit) => (
                  <li key={`${hit.kind}-${hit.id}`}>
                    <Link
                      className="group flex items-start gap-3 rounded-xl border border-border/70 bg-card/40 px-4 py-3 transition-[border-color,background-color] duration-(--motion-micro) hover:border-foreground/25 hover:bg-card/70"
                      href={hit.href}
                    >
                      <KindIcon kind={hit.kind} />
                      <span className="min-w-0 flex-1">
                        <span className="flex flex-wrap items-baseline gap-2">
                          <span className="truncate font-heading text-base font-medium">
                            {hit.title}
                          </span>
                          <span className="rounded-full border border-border/70 px-1.5 py-0.5 text-2xs text-muted-foreground">
                            {hit.kind === "note" ? "Note" : "Source"}
                          </span>
                        </span>
                        <span className="mt-0.5 block truncate text-xs text-muted-foreground">
                          {courseName(hit.courseId)} · {formatWhen(hit.updatedAt)}
                        </span>
                        <span className="mt-1 block text-sm leading-6 text-foreground/80">
                          {excerptAround(hit.text, deferredQuery) || "No preview"}
                        </span>
                      </span>
                      <ArrowUpRight
                        aria-hidden="true"
                        className="mt-1 size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity duration-(--motion-micro) group-hover:opacity-100"
                      />
                    </Link>
                  </li>
                ))}
              </ul>
            ) : (
              <NoMatches query={deferredQuery} onClear={() => setQuery("")} />
            )
          ) : (
                        <div className="flex flex-col gap-7">
              {filteredNotes.length + filteredSources.length + filteredPapers.length === 0 ? (
                <NoMatches
                  onClear={() => {
                    setQuery("");
                    updateParams({ course: null, topic: null, type: null });
                  }}
                  query=""
                />
              ) : null}

              {(type === "notes" || (type === "all" && filteredNotes.length > 0)) && (
                <Section
                  count={filteredNotes.length}
                  emptyAction={
                    <Button onClick={() => setAddNoteOpen(true)} size="sm" variant="outline">
                      <NotebookPen aria-hidden="true" />
                      Write a note
                    </Button>
                  }
                  emptyText="Notes you write appear here, with autosave and a revision history."
                  title="Notes"
                >
                  {filteredNotes.slice(0, type === "all" ? 5 : 50).map((note) => (
                    <NoteRow
                      courseName={courseName(note.courseId)}
                      key={note.id}
                      note={note}
                    />
                  ))}
                </Section>
              )}

              {(type === "sources" || (type === "all" && filteredSources.length > 0)) && (
                <Section
                  count={filteredSources.length}
                  emptyAction={
                    <Button onClick={() => setAddSourceOpen(true)} size="sm" variant="outline">
                      <Plus aria-hidden="true" />
                      Add a source
                    </Button>
                  }
                  emptyText="Paste text, read a PDF here, or fetch a page. One source becomes many searchable chunks."
                  title="Sources"
                >
                  {filteredSources.slice(0, type === "all" ? 5 : 50).map((source) => (
                    <SourceRow
                      courseName={courseName(source.courseId)}
                      key={source.id}
                      source={source}
                    />
                  ))}
                </Section>
              )}

              {(type === "papers" || (type === "all" && filteredPapers.length > 0)) && (
                <Section
                  count={filteredPapers.length}
                  emptyAction={
                    <Link
                      className="inline-flex h-7 items-center rounded-lg border border-border px-2.5 text-xs font-medium hover:bg-muted"
                      href="/exams"
                    >
                      Open Exams
                    </Link>
                  }
                  emptyText="Papers you add in Exams appear here, with each timed attempt."
                  title="Papers"
                >
                  {filteredPapers.slice(0, type === "all" ? 3 : 50).map((paper) => (
                    <li
                      className="flex items-center gap-3 rounded-xl border border-border/70 bg-card/40 px-4 py-3"
                      key={paper.id}
                    >
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-surface-2 text-muted-foreground">
                        <Timer aria-hidden="true" className="size-4" />
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block truncate font-heading text-sm font-medium">
                          {paper.title}
                        </span>
                        <span className="block text-xs text-muted-foreground">
                          {courseName(paper.courseId)}
                          {paper.year ? ` · ${paper.year}` : ""}
                        </span>
                      </span>
                      <Link className="text-xs font-medium text-primary hover:underline" href="/exams">
                        Open
                      </Link>
                    </li>
                  ))}
                </Section>
              )}

            </div>
          )}
        </>
      )}

      {addSourceOpen ? (
        <Suspense fallback={null}>
          <AddSourceDialog
            defaultCourseId={courseFilter || undefined}
            onOpenChange={setAddSourceOpen}
            open
          />
        </Suspense>
      ) : null}
      {addNoteOpen ? (
        <Suspense fallback={null}>
          <AddNoteDialog
            defaultCourseId={courseFilter || undefined}
            defaultTopicId={topicFilter || undefined}
            onOpenChange={setAddNoteOpen}
            open
          />
        </Suspense>
      ) : null}
    </div>
  );
}

function KindIcon({ kind }: { kind: "note" | "source" }) {
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-surface-2 text-muted-foreground">
      {kind === "note" ? (
        <NotebookPen aria-hidden="true" className="size-4" />
      ) : (
        <FileText aria-hidden="true" className="size-4" />
      )}
    </span>
  );
}

function Section({
  title,
  count,
  emptyText,
  emptyAction,
  children,
}: {
  title: string;
  count: number;
  emptyText: string;
  emptyAction: ReactNode;
  children: ReactNode;
}) {
  return (
    <section aria-labelledby={`section-${title}`} className="flex flex-col gap-2.5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="font-heading text-lg font-medium tracking-[-0.02em]" id={`section-${title}`}>
          {title}
        </h2>
        <span className="font-mono text-2xs text-muted-foreground tabular-nums">{count}</span>
      </div>
      {count === 0 ? (
        <div className="flex flex-col items-start gap-2 rounded-xl border border-dashed border-border/80 px-4 py-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="max-w-lg text-sm leading-6 text-muted-foreground">{emptyText}</p>
          {emptyAction}
        </div>
      ) : (
        <ul className="flex flex-col gap-2">{children}</ul>
      )}
    </section>
  );
}

function NoteRow({ note, courseName }: { note: Note; courseName: string }) {
  return (
    <li>
      <Link
        className="group flex items-start gap-3 rounded-xl border border-border/70 bg-card/40 px-4 py-3 transition-[border-color,background-color] duration-(--motion-micro) hover:border-foreground/25 hover:bg-card/70"
        href={`/library/note/${note.id}`}
      >
        <KindIcon kind="note" />
        <span className="min-w-0 flex-1">
          <span className="block truncate font-heading text-base font-medium">{note.title}</span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span>{courseName}</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums">{note.wordCount} words</span>
            <span aria-hidden="true">·</span>
            <span>Edited {formatWhen(note.updatedAt)}</span>
          </span>
          {note.plainText ? (
            <span className="mt-1 line-clamp-2 block text-sm leading-6 text-foreground/75">
              {note.plainText.slice(0, 180)}
            </span>
          ) : null}
        </span>
        <ArrowUpRight
          aria-hidden="true"
          className="mt-1 size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity duration-(--motion-micro) group-hover:opacity-100"
        />
      </Link>
    </li>
  );
}

function SourceRow({ source, courseName }: { source: Source; courseName: string }) {
  return (
    <li>
      <Link
        className="group flex items-start gap-3 rounded-xl border border-border/70 bg-card/40 px-4 py-3 transition-[border-color,background-color] duration-(--motion-micro) hover:border-foreground/25 hover:bg-card/70"
        href={`/library/${source.id}`}
      >
        <span className="flex size-9 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-surface-2 text-muted-foreground">
          {source.kind === "url" ? (
            <Search aria-hidden="true" className="size-4" />
          ) : (
            <FileText aria-hidden="true" className="size-4" />
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline gap-2">
            <span className="truncate font-heading text-base font-medium">{source.title}</span>
            <span className="rounded-full border border-border/70 px-1.5 py-0.5 text-2xs text-muted-foreground">
              {KIND_LABEL[source.kind]}
            </span>
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-muted-foreground">
            <span>{courseName}</span>
            {source.pageCount > 0 ? (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{source.pageCount} pages</span>
              </>
            ) : null}
            <span aria-hidden="true">·</span>
            <span>Added {formatWhen(source.createdAt)}</span>
          </span>
          {source.text ? (
            <span className="mt-1 line-clamp-2 block text-sm leading-6 text-foreground/75">
              {source.text.replace(/\s+/g, " ").slice(0, 180)}
            </span>
          ) : null}
        </span>
        <ArrowUpRight
          aria-hidden="true"
          className="mt-1 size-4 shrink-0 text-muted-foreground opacity-0 transition-opacity duration-(--motion-micro) group-hover:opacity-100"
        />
      </Link>
    </li>
  );
}

function NoMatches({ query, onClear }: { query: string; onClear: () => void }) {
  return (
    <div className="rounded-xl border border-dashed border-border/80 px-6 py-10 text-center">
      <p className="font-heading text-lg font-medium">
        {query ? `Nothing matches “${query}”` : "No items match these filters"}
      </p>
      <p className="mx-auto mt-1 max-w-sm text-sm leading-6 text-muted-foreground">
        Try a shorter phrase, another course, or clear the filters. Search covers every note and
        every word of every source.
      </p>
      <Button className="mt-4" onClick={onClear} size="sm" variant="outline">
        Clear filters
      </Button>
    </div>
  );
}
