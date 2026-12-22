"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUp,
  BookOpen,
  BookOpenCheck,
  Compass,
  FileText,
  KeyRound,
  Library,
  Loader2,
  MessageCircle,
  Square,
  Trash2,
  TriangleAlert,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import { PageFrame } from "@/components/layout/page-frame";
import { useToast } from "@/components/ui/toast";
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
import { Textarea } from "@/components/ui/textarea";
import { describeAiError, AiError, chatStream, getAiKey } from "@/lib/ai/manan-ai";
import { useMananQuery } from "@/lib/database/manan/client";
import {
  addTutorMessage,
  deleteTutorThread,
  getCourse,
  getTutorThread,
  listNotesForCourse,
  listSources,
  listTopics,
  listTutorMessages,
  updateTutorThread,
} from "@/lib/database/manan/repositories";
import type {
  Course,
  Topic,
  TutorMessage,
  TutorMode,
  TutorThread,
} from "@/lib/database/manan/schema";
import { useStudyTimer } from "@/hooks/use-study-timer";
import { cn } from "@/utils/cn";
import { buildContext, previewMaterials, type TutorMaterial } from "@/features/tutor/services/context";
import { MODE_COPY, systemPromptFor } from "@/features/tutor/services/prompts";
import {
  citationsForAnswer,
  extractSourcesLine,
  fallbackQuestion,
  groupMessagesByDay,
  lastLearnerQuestion,
  messageTime,
  suggestTitle,
} from "@/features/tutor/services/thread";

type ThreadData = {
  thread: TutorThread | null;
  messages: TutorMessage[];
  course: Course | null;
  topics: Topic[];
  materials: TutorMaterial[];
  fellBackToCourse: boolean;
};

const EMPTY: ThreadData = {
  thread: null,
  messages: [],
  course: null,
  topics: [],
  materials: [],
  fellBackToCourse: false,
};

function ModeBadge({ mode }: { mode: TutorMode }) {
  const Icon = mode === "grounded" ? BookOpen : Compass;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-2xs font-medium",
        mode === "grounded"
          ? "border-primary/25 bg-primary/[0.06] text-primary"
          : "border-saffron/35 bg-saffron/10 text-saffron-ink",
      )}
    >
      <Icon aria-hidden="true" className="size-3" />
      {MODE_COPY[mode].label}
    </span>
  );
}

function MessageBubble({ message }: { message: TutorMessage }) {
  const learner = message.role === "learner";
  return (
    <article className={cn("flex flex-col", learner ? "items-end" : "items-start")}>
      <div
        className={cn(
          "max-w-[min(44rem,100%)]",
          learner
            ? "rounded-xl border border-primary/20 bg-primary/[0.06] px-4 py-3"
            : "rounded-xl border border-border/70 bg-card/60 px-4 py-3",
        )}
      >
        <p className="mb-1.5 flex flex-wrap items-center gap-1.5 text-2xs text-muted-foreground">
          <span className="font-medium tracking-caps uppercase">
            {learner ? "You" : "Tutor"}
          </span>
          <span aria-hidden="true">·</span>
          <span>{MODE_COPY[message.mode].label}</span>
          <span aria-hidden="true">·</span>
          <time className="font-mono tabular-nums">{messageTime(message.createdAt)}</time>
        </p>
        <p className="whitespace-pre-wrap text-sm leading-7 text-foreground">
          {message.text}
        </p>
        {message.citations.length > 0 ? (
          <ul className="mt-2.5 flex flex-wrap gap-1.5">
            {message.citations.map((citation, index) => {
              const href = citation.noteId
                ? `/library/note/${citation.noteId}`
                : citation.sourceId
                  ? `/library/${citation.sourceId}`
                  : null;
              const label = (
                <>
                  <FileText aria-hidden="true" className="size-3" />
                  <span className="max-w-52 truncate">{citation.title}</span>
                </>
              );
              return (
                <li key={`${citation.title}-${index}`}>
                  {href ? (
                    <Link
                      className="inline-flex items-center gap-1 rounded-full border border-border/70 bg-card px-2.5 py-1 text-2xs text-foreground transition-colors duration-(--motion-micro) hover:border-primary/40 hover:text-primary"
                      href={href}
                    >
                      {label}
                    </Link>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full border border-border/70 px-2.5 py-1 text-2xs text-muted-foreground">
                      {label}
                    </span>
                  )}
                </li>
              );
            })}
          </ul>
        ) : null}
      </div>
    </article>
  );
}

export function TutorThreadView({ threadId }: { threadId: string }) {
  const router = useRouter();
  const toast = useToast();

  const { data, loading, reload } = useMananQuery<ThreadData>(
    async () => {
      const thread = await getTutorThread(threadId);
      if (!thread) return EMPTY;
      const [messages, course, topics, notes, sources] = await Promise.all([
        listTutorMessages(threadId),
        getCourse(thread.courseId),
        listTopics(thread.courseId),
        listNotesForCourse(thread.courseId),
        listSources(thread.courseId),
      ]);

      const all: TutorMaterial[] = [
        ...notes.map((note) => ({
          id: note.id,
          kind: "note" as const,
          title: note.title,
          text: note.plainText,
          href: `/library/note/${note.id}`,
          courseId: note.courseId,
          topicId: note.topicId,
          updatedAt: note.updatedAt,
        })),
        ...sources.map((source) => ({
          id: source.id,
          kind: "source" as const,
          title: source.title,
          text: source.text,
          href: `/library/${source.id}`,
          courseId: source.courseId,
          topicId: source.topicId,
          updatedAt: source.updatedAt,
        })),
      ];

      const scoped = thread.topicId
        ? all.filter((material) => material.topicId === thread.topicId)
        : all;
      const materials = scoped.length > 0 ? scoped : all;

      return {
        thread,
        messages,
        course,
        topics,
        materials,
        fellBackToCourse: Boolean(thread.topicId) && scoped.length === 0 && all.length > 0,
      };
    },
    [threadId],
    EMPTY,
  );

  useStudyTimer({ courseId: data.thread?.courseId ?? null, kind: "tutor" });

  const [hasKey, setHasKey] = useState(false);
  const [keyReady, setKeyReady] = useState(false);
  const [mode, setMode] = useState<TutorMode | null>(null);
  const [draft, setDraft] = useState("");
  const [sending, setSending] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [stopped, setStopped] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);

  const abortRef = useRef<AbortController | null>(null);
  const sendingRef = useRef(false);
  const bottomRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    let active = true;
    const check = () => {
      void getAiKey().then((key) => {
        if (!active) return;
        setHasKey(Boolean(key));
        setKeyReady(true);
      });
    };
    check();
    window.addEventListener("manan:ai-key-changed", check);
    window.addEventListener("focus", check);
    return () => {
      active = false;
      window.removeEventListener("manan:ai-key-changed", check);
      window.removeEventListener("focus", check);
    };
  }, []);

  useEffect(() => {
    const reduce =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    bottomRef.current?.scrollIntoView({
      block: "end",
      behavior: reduce ? "auto" : "smooth",
    });
  }, [data.messages.length, streamText, sending]);

  const effectiveMode = mode ?? data.thread?.mode ?? "grounded";
  const topic = data.topics.find((row) => row.id === data.thread?.topicId) ?? null;
  const courseTitle = data.course?.title ?? "this course";
  const topicTitle = topic?.title ?? null;
  const focus = topicTitle ?? courseTitle;
  const previewQuestion =
    lastLearnerQuestion(data.messages) ||
    draft ||
    `What should I know about ${focus}?`;
  const preview = useMemo(
    () => previewMaterials(data.materials, previewQuestion, 4),
    [data.materials, previewQuestion],
  );
  const groups = useMemo(() => groupMessagesByDay(data.messages), [data.messages]);

  const changeMode = useCallback(
    async (next: TutorMode) => {
      setMode(next);
      if (!data.thread) return;
      try {
        await updateTutorThread(data.thread.id, { mode: next });
      } catch {
        setError("The mode could not be saved. Try again.");
      }
    },
    [data.thread],
  );

  const send = useCallback(
    async (override?: string, options: { persistLearner?: boolean } = {}) => {
      const thread = data.thread;
      if (!thread || sendingRef.current) return;
      const question = (override ?? draft).trim();
      if (!question) return;
      if (!hasKey) {
        setError(
          "Add a provider key in Settings to send a message. The preview above shows exactly what the tutor would read.",
        );
        return;
      }
      // Grounded mode has nothing to stand on without material; refuse rather
      // than let the model answer from its own knowledge.
      if (effectiveMode === "grounded" && data.materials.length === 0) {
        setError(
          "There is no note or source for this course yet. Add one in the Library, then ask again. Socratic mode can still ask you a question.",
        );
        return;
      }

      const persistLearner = options.persistLearner ?? true;
      setError(null);
      setStopped(false);
      if (override === undefined) setDraft("");
      sendingRef.current = true;
      setSending(true);
      setStreamText("");

      const controller = new AbortController();
      abortRef.current = controller;
      let answer = "";
      let context: ReturnType<typeof buildContext> | null = null;

      try {
        if (persistLearner) {
          await addTutorMessage({
            threadId: thread.id,
            role: "learner",
            mode: effectiveMode,
            text: question,
          });
          if (!thread.title.trim() || thread.title === "New thread") {
            await updateTutorThread(thread.id, { title: suggestTitle(question) });
          }
        }

        context = buildContext({ materials: data.materials, query: question });
        const history = (persistLearner
          ? [
              ...data.messages.map((message) => ({
                role: message.role === "learner" ? ("user" as const) : ("assistant" as const),
                text: message.text,
              })),
              { role: "user" as const, text: question },
            ]
          : data.messages.map((message) => ({
              role: message.role === "learner" ? ("user" as const) : ("assistant" as const),
              text: message.text,
            }))
        ).slice(-8);

        const system = systemPromptFor(effectiveMode, {
          courseTitle,
          topicTitle,
          context,
        });

        for await (const delta of chatStream({
          feature: "basic_chat",
          system,
          messages: history,
          signal: controller.signal,
          maxOutputTokens: 900,
        })) {
          answer += delta;
          setStreamText(answer);
        }

        const citations = context ? citationsForAnswer(answer, context.materials) : [];
        const visible = extractSourcesLine(answer).text || answer.trim();
        await addTutorMessage({
          threadId: thread.id,
          role: "tutor",
          mode: effectiveMode,
          text: visible,
          citations,
        });
        setStreamText("");
        reload();
      } catch (cause) {
        const aborted = cause instanceof AiError && cause.code === "aborted";
        if (aborted) {
          setStopped(true);
          if (answer.trim() && context) {
            await addTutorMessage({
              threadId: thread.id,
              role: "tutor",
              mode: effectiveMode,
              text: extractSourcesLine(answer).text || answer.trim(),
              citations: citationsForAnswer(answer, context.materials),
            }).catch(() => {});
            setStreamText("");
            reload();
          }
        } else {
          setError(describeAiError(cause));
          if (answer.trim() && context) {
            await addTutorMessage({
              threadId: thread.id,
              role: "tutor",
              mode: effectiveMode,
              text: extractSourcesLine(answer).text || answer.trim(),
              citations: citationsForAnswer(answer, context.materials),
            }).catch(() => {});
            setStreamText("");
            reload();
          }
        }
      } finally {
        sendingRef.current = false;
        setSending(false);
        abortRef.current = null;
      }
    },
    [courseTitle, data.materials, data.messages, data.thread, draft, effectiveMode, hasKey, reload, topicTitle],
  );

  function cancel() {
    abortRef.current?.abort();
  }

  async function removeThread() {
    if (!data.thread) return;
    try {
      await deleteTutorThread(data.thread.id);
      toast.push({ title: "Thread deleted", tone: "success" });
      router.push("/tutor");
    } catch {
      setError("The thread could not be deleted. Try again.");
      setDeleteOpen(false);
    }
  }

  if (loading && !data.thread) {
    return (
      <PageFrame>
        <Skeleton className="h-8 w-28" />
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-40 w-full" />
      </PageFrame>
    );
  }

  if (!data.thread) {
    return (
      <PageFrame>
        <div className="mx-auto max-w-lg rounded-xl border border-border/70 bg-card/40 px-6 py-12 text-center">
          <MessageCircle aria-hidden="true" className="mx-auto size-8 text-muted-foreground" />
          <h1 className="mt-4 font-heading text-xl font-semibold">This thread is gone</h1>
          <p className="mt-2 text-sm leading-6 text-muted-foreground">
            It was deleted, or the link is old. Your other threads are still in
            Tutor.
          </p>
          <Button className="mt-5" nativeButton={false} render={<Link href="/tutor" />}>
            <ArrowLeft aria-hidden="true" />
            Back to Tutor
          </Button>
        </div>
      </PageFrame>
    );
  }

  const thread = data.thread;
  const suggestions = [
    `Explain ${focus} in plain English.`,
    `What does my material say about ${focus}?`,
    `Where is ${focus} used in a real example?`,
  ];

  return (
    <PageFrame wide>
      <div className="flex flex-col gap-4">
        <Link
          className="inline-flex w-fit items-center gap-1.5 text-xs font-medium text-muted-foreground transition-colors duration-(--motion-micro) hover:text-foreground"
          href="/tutor"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          All threads
        </Link>

        <header className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div className="min-w-0">
            <p className="text-2xs font-medium tracking-eyebrow text-primary uppercase">
              Tutor
            </p>
            <h1 className="mt-1.5 font-heading text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
              {thread.title}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
              {data.course ? (
                <Link
                  className="underline-offset-4 hover:text-foreground hover:underline"
                  href={`/courses/${data.course.id}`}
                >
                  {data.course.title}
                </Link>
              ) : (
                "Course"
              )}
              {topic ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span>{topic.title}</span>
                </>
              ) : null}
            </p>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <div
              aria-label="Tutor mode"
              className="inline-flex rounded-lg border border-border/70 bg-card/60 p-0.5"
              role="group"
            >
              {(["grounded", "socratic"] as const).map((value) => (
                <button
                  aria-pressed={effectiveMode === value}
                  className={cn(
                    "min-h-11 rounded-md px-3 py-1 text-xs font-medium transition-colors duration-(--motion-micro) sm:min-h-0 sm:px-2.5",
                    effectiveMode === value
                      ? "bg-primary text-primary-foreground"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                  key={value}
                  onClick={() => void changeMode(value)}
                  type="button"
                >
                  {MODE_COPY[value].label}
                </button>
              ))}
            </div>
            <Button
              aria-label="Delete thread"
              onClick={() => setDeleteOpen(true)}
              size="icon"
              variant="ghost"
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        </header>
      </div>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_290px] lg:items-start">
        <section className="min-w-0" aria-labelledby="conversation-heading">
          <h2 className="sr-only" id="conversation-heading">
            Conversation
          </h2>

          <div
            aria-label="Tutor conversation"
            aria-live="polite"
            className="flex min-h-[10rem] flex-col gap-5 sm:min-h-[18rem]"
            role="log"
          >
            {data.messages.length === 0 ? (
              <div className="rounded-xl border border-border/70 bg-card/40 px-5 py-6 sm:px-7 sm:py-8">
                <div className="flex items-center gap-2 text-primary">
                  {effectiveMode === "grounded" ? (
                    <BookOpenCheck aria-hidden="true" className="size-4" />
                  ) : (
                    <Compass aria-hidden="true" className="size-4" />
                  )}
                  <p className="text-2xs font-medium tracking-eyebrow uppercase">
                    {MODE_COPY[effectiveMode].label} mode
                  </p>
                </div>
                <p className="mt-3 max-w-prose text-sm leading-7 text-foreground">
                  {MODE_COPY[effectiveMode].description}
                </p>
                <p className="mt-2 text-xs leading-5 text-muted-foreground">
                  {data.materials.length} item{data.materials.length === 1 ? "" : "s"}{" "}
                  in this thread&rsquo;s material
                  {data.fellBackToCourse
                    ? " — no material in this topic yet, so it reads the whole course."
                    : "."}
                </p>

                {hasKey ? (
                  <div className="mt-4 flex flex-wrap gap-2">
                    {suggestions.map((suggestion) => (
                      <button
                        className="min-h-11 rounded-full border border-border/70 bg-background px-3 py-1.5 text-xs text-foreground transition-[border-color,background-color] duration-(--motion-micro) hover:border-primary/40 hover:bg-primary/[0.04] sm:min-h-0"
                        key={suggestion}
                        onClick={() => void send(suggestion)}
                        type="button"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                ) : null}
              </div>
            ) : (
              groups.map((group) => (
                <div className="flex flex-col gap-4" key={group.key}>
                  <p className="text-center text-2xs text-muted-foreground">
                    <span className="rounded-full border border-border/60 bg-background px-2.5 py-0.5">
                      {group.label}
                    </span>
                  </p>
                  {group.messages.map((message) => (
                    <MessageBubble key={message.id} message={message} />
                  ))}
                </div>
              ))
            )}

            {sending ? (
              <div className="rounded-xl border border-border/70 bg-card/60 px-4 py-3">
                <p className="mb-1.5 flex items-center gap-1.5 text-2xs text-muted-foreground">
                  <Loader2 aria-hidden="true" className="size-3 animate-spin" />
                  <span className="font-medium tracking-caps uppercase">Tutor</span>
                  <span aria-hidden="true">·</span>
                  <span>{MODE_COPY[effectiveMode].label}</span>
                  <span aria-hidden="true">·</span>
                  <span>writing</span>
                </p>
                <p className="whitespace-pre-wrap text-sm leading-7 text-foreground">
                  {streamText || "Reading your material…"}
                  <span
                    aria-hidden="true"
                    className="ml-0.5 inline-block h-4 w-1 animate-pulse bg-primary align-text-bottom"
                  />
                </p>
              </div>
            ) : null}
          </div>

          <div ref={bottomRef} />

          {stopped ? (
            <p className="mt-4 text-xs text-muted-foreground" role="status">
              Stopped. Everything that arrived is kept; retry to finish the
              answer.
            </p>
          ) : null}

          {error ? (
            <div
              className="mt-4 flex flex-col gap-2 rounded-xl border border-destructive/30 bg-destructive/[0.06] px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
              role="alert"
            >
              <p className="flex items-start gap-2 text-sm text-foreground">
                <TriangleAlert
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-destructive"
                />
                {error}
              </p>
              <Button
                onClick={() => void send(lastLearnerQuestion(data.messages), { persistLearner: false })}
                size="sm"
                variant="outline"
              >
                Retry
              </Button>
            </div>
          ) : null}

          <div className="mt-5">
            {!keyReady ? (
              <div className="rounded-xl border border-border/70 bg-card/80 p-4">
                <Skeleton className="h-8 w-40" />
              </div>
            ) : hasKey ? (
              <div className="glass-veiled rounded-xl p-3">
                <label className="sr-only" htmlFor="tutor-message">
                  Your message to the tutor
                </label>
                <Textarea
                  className="min-h-20 resize-none border-0 bg-transparent px-1 shadow-none focus-visible:ring-0 dark:bg-transparent"
                  id="tutor-message"
                  onChange={(event) => setDraft(event.target.value)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                      event.preventDefault();
                      void send();
                    }
                  }}
                  placeholder={`Ask about ${focus}…`}
                  value={draft}
                />
                <div className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-border/60 px-1 pt-2">
                  <p className="text-2xs text-muted-foreground">
                    Enter to send · Shift + Enter for a new line ·{" "}
                    {data.materials.length} item
                    {data.materials.length === 1 ? "" : "s"} in scope · BYO key: up to 20 chats a day
                  </p>
                  <div className="flex items-center gap-2">
                    {sending ? (
                      <Button onClick={cancel} size="sm" variant="outline">
                        <Square aria-hidden="true" />
                        Stop
                      </Button>
                    ) : (
                      <Button
                        disabled={!draft.trim()}
                        onClick={() => void send()}
                        size="sm"
                      >
                        <ArrowUp aria-hidden="true" />
                        Send
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            ) : null}

            {keyReady && !hasKey ? (
              <div className="rounded-xl border border-border/70 bg-card/40 p-5">
                <h2 className="flex items-center gap-2 font-heading text-base font-medium">
                  <KeyRound aria-hidden="true" className="size-4 text-primary" />
                  A key unlocks the answer
                </h2>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">
                  Manan does not ship an answer without a key. BYO keys cover
                  basic chat and explain (up to 20 messages a day); hosted
                  credits unlock the full tutor. This is the material the
                  assistant would read, and the question it would ask you.
                </p>

                {preview.length > 0 ? (
                  <ul className="mt-4 flex flex-col gap-2">
                    {preview.map((material) => (
                      <li
                        className="rounded-lg border border-border/60 bg-background/70 px-3 py-2"
                        key={`${material.kind}-${material.id}`}
                      >
                        <Link
                          className="flex items-center gap-1.5 text-xs font-medium text-foreground underline-offset-4 hover:underline"
                          href={material.href}
                        >
                          <FileText aria-hidden="true" className="size-3 text-muted-foreground" />
                          {material.title}
                        </Link>
                        <p className="mt-1 line-clamp-2 text-xs leading-5 text-muted-foreground">
                          {material.excerpt}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 rounded-lg border border-dashed border-border/70 px-3 py-4 text-xs text-muted-foreground">
                    There is no note or source for this course yet. Add one in
                    the Library and the tutor will read it.
                  </p>
                )}

                <p className="mt-4 rounded-lg border border-border/70 bg-muted/30 px-3 py-2 text-sm leading-6 text-foreground">
                  {fallbackQuestion({
                    mode: effectiveMode,
                    query: previewQuestion,
                    topicTitle,
                    materialTitles: preview.map((material) => material.title),
                  })}
                </p>

                <div className="mt-4 flex flex-wrap gap-2">
                  <Button nativeButton={false} size="sm" render={<Link href="/settings#ai" />}>
                    <KeyRound aria-hidden="true" />
                    Add a key
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    nativeButton={false}
                    render={<Link href={`/library?course=${thread.courseId}`} />}
                  >
                    <Library aria-hidden="true" />
                    Open Library
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        </section>

        <aside className="hidden flex-col gap-4 lg:flex">
          <section className="rounded-xl border border-border/70 bg-card/40 p-4">
            <h2 className="text-sm font-medium">Material in this thread</h2>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              {data.materials.length === 0
                ? "Nothing yet. Add a note or a source for this course."
                : `${data.materials.length} item${data.materials.length === 1 ? "" : "s"} from your own Library. The tutor cannot read anything else.`}
            </p>
            {data.materials.length > 0 ? (
              <ul className="mt-3 flex flex-col gap-1.5">
                {data.materials.slice(0, 6).map((material) => (
                  <li key={`${material.kind}-${material.id}`}>
                    <Link
                      className="flex items-start gap-2 rounded-md px-1.5 py-1 text-xs text-foreground transition-colors duration-(--motion-micro) hover:bg-muted/60"
                      href={material.href}
                    >
                      <FileText
                        aria-hidden="true"
                        className="mt-0.5 size-3 shrink-0 text-muted-foreground"
                      />
                      <span className="line-clamp-2">{material.title}</span>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}
            <Link
              className="mt-3 inline-flex text-xs font-medium text-primary underline-offset-4 hover:underline"
              href={`/library?course=${thread.courseId}`}
            >
              Open Library
            </Link>
          </section>

          <section className="rounded-xl border border-border/70 bg-card/40 p-4">
            <h2 className="text-sm font-medium">Mode</h2>
            <div className="mt-2">
              <ModeBadge mode={effectiveMode} />
            </div>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              {MODE_COPY[effectiveMode].description}
            </p>
            <p className="mt-2 text-2xs leading-5 text-muted-foreground">
              Every message keeps the mode it was written in. Switching applies
              to the next message.
            </p>
          </section>
        </aside>
      </div>

      <Dialog onOpenChange={setDeleteOpen} open={deleteOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete this thread?</DialogTitle>
            <DialogDescription>
              The messages in &ldquo;{thread.title}&rdquo; are removed from this
              device. Your notes and sources stay in the Library.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button onClick={() => setDeleteOpen(false)} variant="outline">
              Cancel
            </Button>
            <Button onClick={() => void removeThread()} variant="destructive">
              <Trash2 aria-hidden="true" />
              Delete thread
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageFrame>
  );
}
