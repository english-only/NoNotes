"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  BookOpen,
  CornerUpLeft,
  Loader2,
  NotebookPen,
  RotateCcw,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import {
  EmptyPanel,
  PageFrame,
  PageHeader,
} from "@/app/(workspace)/_components/page-frame";
import { useToast } from "@/components/manan/toast";
import { Button, buttonVariants } from "@/components/ui/button";
import type { Card, Course, ReviewRating } from "@/lib/db/manan/schema";
import {
  deleteCard,
  deleteMeta,
  getMeta,
  listCards,
  listCourses,
  listDueCards,
  listTopics,
  previewIntervals,
  setMeta,
  suspendCard,
} from "@/lib/db/manan/repositories";
import { dateKey, formatMinutes, formatShortDate, formatTime } from "@/lib/dates";
import { SHORT, motionForPreference } from "@/lib/motion";
import { buildReviewQueue, nextDueAt } from "@/lib/review/queue";
import {
  REVIEW_SESSION_META_KEY,
  applyGrade,
  createReviewSession,
  currentCardId,
  finishSession,
  isFinished,
  isLeech,
  normalizeOrigin,
  parseReviewSession,
  progressOf,
  pruneQueue,
  revealCard,
  summarizeSession,
  undoLastGrade,
  type ReviewSessionState,
} from "@/lib/review/session";
import { resolveCardSource, type CardSource } from "@/lib/review/sources";
import { undoReviewGrade } from "@/lib/review/undo";
import { useStudyTimer } from "@/lib/study/use-study-timer";
import { cn } from "@/lib/utils";

import { RatingRow } from "./rating-row";
import { ReviewSummaryPanel } from "./review-summary";
import { ReviewSkeleton } from "./review-skeleton";

type Phase = "loading" | "reviewing" | "summary" | "empty";
type EmptyKind = "no-courses" | "no-cards" | "none-due" | "filtered-empty" | "error";

type Leeched = { card: Card; consecutive: number };

const HINT_CLASS =
  "rounded border border-border/80 bg-muted/50 px-1 py-0.5 font-mono text-2xs tabular-nums text-muted-foreground";

function buildReviewHref(
  courseId: string | null,
  topicId: string | null,
  origin: string,
): string {
  const params = new URLSearchParams();
  if (courseId) params.set("courseId", courseId);
  if (topicId) params.set("topicId", topicId);
  if (origin !== "/today") params.set("from", origin);
  const query = params.toString();
  return query ? `/review?${query}` : "/review";
}

function nextDueLabel(value: number | null): string {
  if (value === null) return "no card is scheduled";
  const date = new Date(value);
  if (dateKey(date) === dateKey()) return `today at ${formatTime(date)}`;
  return `${formatShortDate(date)} at ${formatTime(date)}`;
}

export function ReviewFlow() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const toast = useToast();

  const courseId = searchParams.get("courseId");
  const topicId = searchParams.get("topicId");
  const origin = normalizeOrigin(searchParams.get("from"));

  const [phase, setPhase] = useState<Phase>("loading");
  const [emptyKind, setEmptyKind] = useState<EmptyKind>("none-due");
  const [courses, setCourses] = useState<Course[]>([]);
  const [cards, setCards] = useState<Record<string, Card>>({});
  const [session, setSession] = useState<ReviewSessionState | null>(null);
  const [sourceState, setSourceState] = useState<{
    cardId: string;
    source: CardSource | null;
  }>({ cardId: "", source: null });
  const [leech, setLeech] = useState<Leeched | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [grading, setGrading] = useState(false);
  const [undoing, setUndoing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [failedRating, setFailedRating] = useState<ReviewRating | null>(null);
  const [nextDue, setNextDue] = useState<number | null>(null);
  const [courseName, setCourseName] = useState<string | null>(null);
  const [topicName, setTopicName] = useState<string | null>(null);
  const [clock, setClock] = useState(0);

  const cardRef = useRef<HTMLDivElement | null>(null);
  const gradingRef = useRef(false);
  const shownAtRef = useRef(0);
  const latestRef = useRef<{ session: ReviewSessionState | null; phase: Phase }>({
    session: null,
    phase: "loading",
  });

  useEffect(() => {
    latestRef.current = { session, phase };
  }, [session, phase]);

  const addToast = toast.push;

  // ── Load the queue, or resume the saved one ───────────────────────────
  useEffect(() => {
    let cancelled = false;

    async function load() {
      setPhase("loading");
      setError(null);
      setLeech(null);
      setConfirmDelete(false);

      try {
        const topicsPromise =
          courseId && topicId ? listTopics(courseId) : Promise.resolve([]);
        const [allCourses, allCards, dueCards, savedRaw, topics] = await Promise.all([
          listCourses(),
          listCards(),
          listDueCards(),
          getMeta(REVIEW_SESSION_META_KEY),
          topicsPromise,
        ]);
        if (cancelled) return;

        const now = Date.now();
        const map: Record<string, Card> = {};
        for (const card of allCards) {
          if (card.deletedAt === null) map[card.id] = card;
        }

        setCourses(allCourses);
        setCards(map);
        setClock(now);
        setNextDue(nextDueAt(allCards, now));
        setCourseName(
          allCourses.find((course) => course.id === courseId)?.title ?? null,
        );
        setTopicName(topics.find((topic) => topic.id === topicId)?.title ?? null);

        const topicsFiltered = dueCards
          .filter((card) => !courseId || card.courseId === courseId)
          .filter((card) => !topicId || card.topicId === topicId);

        const isReviewable = (id: string) =>
          Boolean(map[id]) && map[id].suspendedAt === null;

        const saved = parseReviewSession(savedRaw);
        const matches =
          saved !== null &&
          saved.courseId === courseId &&
          saved.topicId === topicId;

        let next = matches
          ? { ...pruneQueue(saved, isReviewable), endedAt: null }
          : createReviewSession({
              queue: buildReviewQueue(topicsFiltered, now).map((card) => card.id),
              origin,
              courseId,
              topicId,
              now,
            });

        // A session that could not resume because its cards are gone starts
        // clean rather than showing a hollow summary.
        if (!matches && next.queue.length === 0) {
          next = createReviewSession({
            queue: [],
            origin,
            courseId,
            topicId,
            now,
          });
        }

        setSession(next);

        if (next.queue.length === 0 && next.graded.length === 0) {
          setEmptyKind(
            allCourses.length === 0
              ? "no-courses"
              : Object.keys(map).length === 0
                ? "no-cards"
                : courseId || topicId
                  ? "filtered-empty"
                  : "none-due",
          );
          setPhase("empty");
          return;
        }

        setPhase(next.queue.length === 0 ? "summary" : "reviewing");
        shownAtRef.current = now;
      } catch (cause) {
        if (cancelled) return;
        setError(
          cause instanceof Error
            ? cause.message
            : "The review queue could not be opened.",
        );
        setEmptyKind("error");
        setPhase("empty");
      }
    }

    void load();
    return () => {
      cancelled = true;
    };
  }, [courseId, topicId, origin]);

  // ── Persist the session ────────────────────────────────────────────────
  useEffect(() => {
    if (!session || phase === "loading" || phase === "empty") return;
    if (phase === "summary" && isFinished(session)) {
      void deleteMeta(REVIEW_SESSION_META_KEY).catch(() => {});
      return;
    }
    void setMeta(REVIEW_SESSION_META_KEY, session).catch(() => {});
  }, [session, phase]);

  useEffect(() => {
    return () => {
      const latest = latestRef.current;
      if (latest.session && latest.phase === "reviewing") {
        void setMeta(REVIEW_SESSION_META_KEY, latest.session).catch(() => {});
      }
    };
  }, []);

  /** A card that vanished while the flow was open is dropped from the queue. */
  const activeSession = useMemo(() => {
    if (!session) return null;
    const queue = session.queue.filter((id) => Boolean(cards[id]));
    if (queue.length === session.queue.length) return session;
    return {
      ...session,
      queue,
      revealed: queue[0] === session.queue[0] ? session.revealed : false,
      lastGrade:
        session.lastGrade && cards[session.lastGrade.cardId]
          ? session.lastGrade
          : null,
    };
  }, [session, cards]);

  const currentId = activeSession ? currentCardId(activeSession) : null;
  const card = currentId ? cards[currentId] : null;
  const displayCard = leech?.card ?? card ?? null;
  const revealed = leech ? true : Boolean(activeSession?.revealed);

  // Reviewing counts toward time studied (SPEC [12.7]); the summary does not.
  useStudyTimer({
    courseId: displayCard?.courseId ?? null,
    kind: "review",
    enabled: phase === "reviewing",
  });

  // Resolve the source link for the visible card.
  useEffect(() => {
    let cancelled = false;
    const cardId = card?.id ?? "";
    const chunkIds = card?.sourceChunkIds ?? [];
    Promise.resolve(chunkIds.length ? resolveCardSource(chunkIds) : null).then(
      (value) => {
        if (!cancelled) setSourceState({ cardId, source: value });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [card]);

  const source =
    sourceState.cardId === card?.id ? sourceState.source : null;

  const progress = activeSession
    ? progressOf(activeSession)
    : { done: 0, total: 0, percent: 0 };

  const intervals = useMemo(
    () => (displayCard ? previewIntervals(displayCard.fsrs) : null),
    [displayCard],
  );

  const focusCard = useCallback(() => {
    window.requestAnimationFrame(() => cardRef.current?.focus());
  }, []);

  const reveal = useCallback(() => {
    setSession((current) => (current ? revealCard(current) : current));
    shownAtRef.current = Date.now();
  }, []);

  const exitToSummary = useCallback(() => {
    if (gradingRef.current) return;
    setLeech(null);
    setConfirmDelete(false);
    setError(null);
    setSession((current) => (current ? finishSession(current, Date.now()) : current));
    setPhase((current) => (current === "empty" ? current : "summary"));
  }, []);

  const grade = useCallback(
    async (rating: ReviewRating) => {
      if (!activeSession || !card || phase !== "reviewing") return;
      if (gradingRef.current || leech) return;
      gradingRef.current = true;
      setGrading(true);
      setError(null);
      setFailedRating(null);

      const elapsedMs = Math.max(0, Date.now() - shownAtRef.current);
      try {
        const { gradeCardWithOutbox } = await import(
          "@/lib/offline/review-outbox"
        );
        const result = await gradeCardWithOutbox({
          cardId: card.id,
          rating,
          elapsedMs,
        });
        if (!result) {
          // The card was removed in another tab. Drop it and keep the session
          // moving; there is nothing left to grade.
          setCards((current) => {
            const next = { ...current };
            delete next[card.id];
            return next;
          });
          setSession((current) =>
            current
              ? {
                  ...current,
                  queue: current.queue.filter((id) => id !== card.id),
                  revealed: false,
                }
              : current,
          );
          addToast({
            title: "Card skipped",
            description: "It was removed in another tab.",
            tone: "info",
          });
          return;
        }

        const at = Date.now();
        const next = applyGrade(activeSession, {
          cardId: card.id,
          rating,
          priorCard: card,
          logId: result.log.id,
          at,
        });

        setCards((current) => ({ ...current, [card.id]: result.card }));
        setSession(next);
        setClock(at);
        shownAtRef.current = at;

        const consecutive = next.consecutiveAgain[card.id] ?? 0;
        if (isLeech(result.card, consecutive)) {
          setLeech({ card: result.card, consecutive });
          setConfirmDelete(false);
        } else if (next.queue.length === 0) {
          setPhase("summary");
        }
        focusCard();
      } catch (cause) {
        setFailedRating(rating);
        setError(
          cause instanceof Error
            ? cause.message
            : "The grade was not saved. The card is still here.",
        );
          } finally {
      gradingRef.current = false;
      setGrading(false);
    }
  },
    [activeSession, card, phase, leech, focusCard, addToast],
  );

  const undo = useCallback(async () => {
    if (!activeSession?.lastGrade || undoing || grading || leech) return;
    setUndoing(true);
    setError(null);
    try {
      const result = await undoReviewGrade({
        cardId: activeSession.lastGrade.cardId,
        logId: activeSession.lastGrade.logId,
        priorCard: activeSession.lastGrade.priorCard,
      });
      if (result === "restored") {
        const undone = undoLastGrade(activeSession);
        if (undone) {
          setCards((current) => ({
            ...current,
            [undone.lastGrade.cardId]: undone.lastGrade.priorCard,
          }));
          setSession(undone.session);
          setPhase("reviewing");
          addToast({ title: "Grade undone", tone: "success" });
          shownAtRef.current = Date.now();
          focusCard();
        }
      } else if (result === "refused") {
        setError(
          "That grade is no longer the latest for this card, so it cannot be undone.",
        );
      } else if (result === "missing") {
        setError("That review record is gone. The card is unchanged.");
      } else {
        setError("The card was deleted, so only its review record was removed.");
      }
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "The grade could not be undone.",
      );
    } finally {
      setUndoing(false);
    }
  }, [activeSession, undoing, grading, leech, addToast, focusCard]);

  // ── Keyboard map ───────────────────────────────────────────────────────
  useEffect(() => {
    if (phase !== "reviewing") return;

    const onKeyDown = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target as HTMLElement | null;
      if (
        target?.closest(
          "input, textarea, select, [contenteditable='true'], [role='combobox']",
        )
      ) {
        return;
      }

      if (event.key === "Escape") {
        event.preventDefault();
        exitToSummary();
        return;
      }

      if (leech) return;

      if (event.key === " " || event.key === "Enter") {
        if (!activeSession?.revealed) {
          event.preventDefault();
          reveal();
        }
        return;
      }

      if (event.key.toLowerCase() === "u") {
        event.preventDefault();
        void undo();
        return;
      }

      if (["1", "2", "3", "4"].includes(event.key) && activeSession?.revealed) {
        event.preventDefault();
        void grade(Number(event.key) as ReviewRating);
      }
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [phase, activeSession, leech, reveal, grade, undo, exitToSummary]);

  function changeCourse(value: string) {
    router.push(buildReviewHref(value || null, null, origin));
  }

  function resolveLeech(action: "suspend" | "keep" | "delete") {
    if (!leech) return;
    const id = leech.card.id;
    if (action === "suspend") {
      void suspendCard(id, true).then(() => {
        setCards((current) => {
          const next = { ...current };
          delete next[id];
          return next;
        });
        addToast({ title: "Card suspended", description: "It leaves the queue until you unsuspend it.", tone: "info" });
        closeLeech();
      });
      return;
    }
    if (action === "delete") {
      void deleteCard(id).then(() => {
        setCards((current) => {
          const next = { ...current };
          delete next[id];
          return next;
        });
        setSession((current) =>
          current ? { ...current, lastGrade: null } : current,
        );
        addToast({ title: "Card deleted", description: "The review record went with it.", tone: "warning" });
        closeLeech();
      });
      return;
    }
    closeLeech();
  }

  function closeLeech() {
    setLeech(null);
    setConfirmDelete(false);
    if (activeSession && activeSession.queue.length === 0) setPhase("summary");
    focusCard();
  }

  if (phase === "loading") return <ReviewSkeleton />;

  if (phase === "empty") {
    const noCourses = emptyKind === "no-courses";
    const noCards = emptyKind === "no-cards";
    const filtered = emptyKind === "filtered-empty";
    const errored = emptyKind === "error";

    return (
      <PageFrame>
        <PageHeader
          area="Review"
          title={errored ? "The queue did not open." : "Review"}
          description="Cards come back when the scheduler says they are ready. Nothing is due early."
        />

        {errored ? (
          <section
            className="rounded-xl border border-destructive/30 bg-destructive/5 p-6"
            role="alert"
          >
            <h2 className="font-heading text-lg font-medium">Nothing changed.</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {error ?? "The local database could not be read."}
            </p>
            <div className="mt-4 flex gap-2">
              <Button className="min-h-11" onClick={() => window.location.reload()}>
                Try again
              </Button>
              <Link
                className={buttonVariants({ variant: "outline", className: "min-h-11" })}
                href="/today"
              >
                Back to Today
              </Link>
            </div>
          </section>
        ) : (
          <EmptyPanel
            action={
              <Link
                className={buttonVariants({ className: "min-h-11" })}
                href={
                  noCourses
                    ? "/welcome"
                    : noCards
                      ? "/library"
                      : filtered
                        ? buildReviewHref(null, null, origin)
                        : "/courses"
                }
              >
                {noCourses
                  ? "Pick your courses"
                  : noCards
                    ? "Open the Library"
                    : filtered
                      ? "Show all courses"
                      : "Open Courses"}
              </Link>
            }
            description={
              noCourses
                ? "Review needs a course and at least one card. Pick your courses, then make a card from a note or a source."
                : noCards
                  ? "There are no cards to review yet. Make one from a highlight in a note, or from a source in the Library."
                  : filtered
                    ? `No card is due in this ${topicName ? "topic" : "course"} right now. The scheduler will bring them back when they are ready.`
                    : `Nothing is due right now. The next card is due ${nextDueLabel(nextDue)}.`
            }
            icon={noCourses ? BookOpen : noCards ? NotebookPen : RotateCcw}
            note={
              filtered
                ? "Other courses may still have cards due."
                : noCourses || noCards
                  ? "This screen is a flow, not a place: it returns you to where you started."
                  : "You can still read a note or practise a question while you wait."
            }
            title={
              noCourses
                ? "No courses yet"
                : noCards
                  ? "No cards yet"
                  : filtered
                    ? "Nothing due in this filter"
                    : "The queue is clear"
            }
          />
        )}

        <div className="flex justify-center">
          <Link
            className={buttonVariants({ variant: "ghost", className: "min-h-11" })}
            href={origin}
          >
            <ArrowLeft aria-hidden="true" />
            {origin.startsWith("/courses") ? "Back to the course" : "Back to Today"}
          </Link>
        </div>
      </PageFrame>
    );
  }

  if (phase === "summary" && activeSession) {
    return (
      <>
        <p aria-live="polite" className="sr-only">
          Review session summary
        </p>
        <ReviewSummaryPanel
          hours={nextDueLabel(
            nextDueAt(Object.values(cards), clock || activeSession.startedAt) ?? nextDue,
          )}
          onContinue={() => {
            setPhase("reviewing");
            setSession((current) => (current ? { ...current, endedAt: null } : current));
            shownAtRef.current = Date.now();
            focusCard();
          }}
          origin={origin}
          originLabel={
            origin.startsWith("/courses")
              ? "Back to the course"
              : origin.startsWith("/library")
                ? "Back to the library"
                : "Back to Today"
          }
          summary={summarizeSession(activeSession, clock || activeSession.startedAt)}
        />
      </>
    );
  }

  if (!activeSession || !displayCard) return <ReviewSkeleton />;

  const courseTitle =
    courses.find((course) => course.id === displayCard.courseId)?.title ??
    courseName ??
    "Your course";

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-5 px-4 py-6 sm:px-6 sm:py-8">
      <h1 className="sr-only">Review</h1>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
          <span className="font-medium text-foreground">Review</span>
          {courseName ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{courseName}</span>
            </>
          ) : null}
          {topicName ? (
            <>
              <span aria-hidden="true">·</span>
              <span className="truncate">{topicName}</span>
            </>
          ) : null}
        </div>

        <div className="flex items-center gap-1.5">
          <label className="sr-only" htmlFor="review-course-filter">
            Filter by course
          </label>
          <select
            className="min-h-11 max-w-44 rounded-lg border border-border bg-background px-2 text-xs text-foreground transition-colors duration-(--motion-micro) focus-visible:border-ring focus-visible:ring-2 focus-visible:ring-ring/40 focus-visible:outline-none"
            id="review-course-filter"
            onChange={(event) => changeCourse(event.target.value)}
            value={courseId ?? ""}
          >
            <option value="">All courses</option>
            {courses.map((course) => (
              <option key={course.id} value={course.id}>
                {course.title}
              </option>
            ))}
          </select>
          <Button className="min-h-11" onClick={exitToSummary} size="sm" variant="ghost">
            Exit
            <kbd className={cn(HINT_CLASS, "ml-1")}>Esc</kbd>
          </Button>
        </div>
      </div>

      <div
        aria-label={`${progress.done} of ${progress.total} cards reviewed`}
        aria-valuemax={progress.total}
        aria-valuemin={0}
        aria-valuenow={progress.done}
        className="h-1 w-full overflow-hidden rounded-full bg-muted"
        role="progressbar"
      >
        <motion.div
          animate={{ scaleX: progress.percent }}
          className="h-full origin-left rounded-full bg-saffron"
          initial={false}
          transition={motionForPreference(SHORT)}
        />
      </div>

      <div className="flex items-center justify-between gap-3">
        <p className="font-mono text-xs text-muted-foreground tabular-nums">
          <span className="text-foreground">{progress.done}</span> / {progress.total}
          <span className="sr-only"> cards reviewed</span>
        </p>
        <div className="flex items-center gap-2">
          {activeSession.lastGrade && !leech ? (
            <Button
              className="min-h-11"
              disabled={undoing || grading}
              loading={undoing}
              onClick={() => void undo()}
              size="sm"
              variant="ghost"
            >
              <CornerUpLeft aria-hidden="true" />
              Undo
              <kbd className={cn(HINT_CLASS, "ml-1")}>U</kbd>
            </Button>
          ) : null}
        </div>
      </div>

      <p aria-live="polite" className="sr-only">
        {leech
          ? "This card keeps slipping. Choose what happens to it."
          : revealed
            ? "Answer shown. Rate your recall from one to four."
            : `Card ${progress.done + 1} of ${progress.total}.`}
      </p>

      <motion.div
        animate={{ opacity: 1, y: 0 }}
        aria-labelledby="review-card-prompt"
        className="rounded-xl border border-border/70 bg-card/70 px-5 py-8 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none sm:px-8 sm:py-10"
        initial={{ opacity: 0, y: 10 }}
        key={displayCard.id}
        ref={cardRef}
        tabIndex={-1}
        transition={motionForPreference(SHORT)}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-2xs font-medium tracking-eyebrow text-primary uppercase">
            {courseTitle}
          </span>
          <span aria-hidden="true" className="text-2xs text-muted-foreground">
            ·
          </span>
          <span className="text-2xs text-muted-foreground">
            {displayCard.fsrs.reps === 0 ? "New card" : "Review"}
          </span>
        </div>

        <h2
          className="mt-3 font-heading text-2xl leading-snug font-medium tracking-[-0.02em] text-balance sm:text-3xl"
          id="review-card-prompt"
        >
          {displayCard.front}
        </h2>

        {revealed ? (
          <motion.div
            animate={{ opacity: 1, y: 0 }}
            initial={{ opacity: 0, y: 6 }}
            transition={motionForPreference(SHORT)}
          >
            <div aria-hidden="true" className="my-6 h-px w-full bg-border" />
            <p className="max-w-prose text-base leading-8 whitespace-pre-wrap text-foreground/90">
              {displayCard.back}
            </p>

            {source ? (
              <Link
                className="mt-5 inline-flex min-h-11 items-center gap-1.5 text-xs font-medium text-primary underline-offset-4 hover:underline"
                href={source.href}
              >
                <BookOpen aria-hidden="true" className="size-3.5" />
                From {source.title}
                {source.page ? `, page ${source.page}` : ""}
              </Link>
            ) : null}
          </motion.div>
        ) : (
          <div className="mt-8 flex flex-col items-start gap-3">
            <Button className="min-h-11" onClick={reveal} size="lg">
              Show answer
              <kbd
                className={cn(
                  HINT_CLASS,
                  "border-primary-foreground/25 bg-primary-foreground/10 text-primary-foreground/80",
                )}
              >
                Space
              </kbd>
            </Button>
            <p className="text-xs leading-5 text-muted-foreground">
              Say the answer out loud first. Then check it.
            </p>
          </div>
        )}

        {revealed && !leech && intervals ? (
          <motion.div
            animate={{ opacity: 1, y: 0 }}
            className="mt-8"
            initial={{ opacity: 0, y: 4 }}
            transition={motionForPreference(SHORT)}
          >
            <RatingRow
              disabled={grading}
              intervals={intervals}
              onRate={(rating) => void grade(rating)}
            />
            <p className="mt-2 text-2xs text-muted-foreground">
              The interval is when the card would return. It is a proposal from
              the scheduler, not a promise of the exam.
            </p>
          </motion.div>
        ) : null}

        {error ? (
          <div
            className="mt-5 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2.5"
            role="alert"
          >
            <p className="text-sm text-foreground">{error}</p>
            <div className="mt-2 flex gap-2">
              {failedRating ? (
                <Button
                  className="min-h-11"
                  disabled={grading}
                  onClick={() => void grade(failedRating)}
                  size="sm"
                  variant="outline"
                >
                  {grading ? <Loader2 aria-hidden="true" className="animate-spin" /> : null}
                  Try again
                </Button>
              ) : null}
              <Button
                className="min-h-11"
                onClick={() => {
                  setError(null);
                  setFailedRating(null);
                }}
                size="sm"
                variant="ghost"
              >
                Dismiss
              </Button>
            </div>
            <p className="mt-1.5 text-2xs text-muted-foreground">
              The card is still here. No rating was recorded.
            </p>
          </div>
        ) : null}

        {leech ? (
          <div
            className="mt-8 rounded-xl border border-warning/40 bg-warning/10 p-4 sm:p-5"
            role="alert"
          >
            <h3 className="font-heading text-lg font-medium">
              This card keeps slipping.
            </h3>
            <p className="mt-1.5 text-sm leading-6 text-muted-foreground">
              {leech.consecutive >= 3
                ? "You rated it Again three times in a row."
                : `It has lapsed ${leech.card.fsrs.lapses} times.`}{" "}
              Choose what happens next. Nothing is deleted unless you say so.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Button
                className="min-h-11"
                onClick={() => resolveLeech("keep")}
                size="sm"
                variant="outline"
              >
                Keep it
              </Button>
              <Button
                className="min-h-11"
                onClick={() => resolveLeech("suspend")}
                size="sm"
                variant="secondary"
              >
                Suspend it
              </Button>
              <Button
                className="min-h-11"
                onClick={() => setConfirmDelete(true)}
                size="sm"
                variant="destructive"
              >
                Delete it
              </Button>
            </div>
            {confirmDelete ? (
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-warning/30 pt-3">
                <p className="text-xs text-foreground">
                  Delete this card permanently? Its review history goes too.
                </p>
                <Button
                  className="min-h-11"
                  onClick={() => resolveLeech("delete")}
                  size="sm"
                  variant="destructive"
                >
                  Yes, delete
                </Button>
                <Button
                  className="min-h-11"
                  onClick={() => setConfirmDelete(false)}
                  size="sm"
                  variant="ghost"
                >
                  Cancel
                </Button>
              </div>
            ) : null}
            <p className="mt-3 text-2xs text-muted-foreground">
              Suspending keeps the card and its history, and leaves it out of the
              queue until you unsuspend it.
            </p>
          </div>
        ) : null}
      </motion.div>

      <div className="flex flex-wrap items-center justify-between gap-2 text-2xs text-muted-foreground">
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
          <span>
            <kbd className={HINT_CLASS}>Space</kbd> reveal
          </span>
          <span>
            <kbd className={HINT_CLASS}>1</kbd>–<kbd className={HINT_CLASS}>4</kbd> rate
          </span>
          <span>
            <kbd className={HINT_CLASS}>U</kbd> undo
          </span>
          <span>
            <kbd className={HINT_CLASS}>Esc</kbd> end
          </span>
        </p>
        <p className="font-mono tabular-nums">
          {activeSession.graded.length > 0
            ? `${formatMinutes(summarizeSession(activeSession, clock || activeSession.startedAt).minutes)} on task`
            : "Take your time"}
        </p>
      </div>
    </div>
  );
}
