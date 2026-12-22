"use client";

import Link from "next/link";
import { lazy, Suspense, useMemo, useState } from "react";
import {
  Archive,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronRight,
  FileText,
  ListChecks,
  NotebookPen,
  Pencil,
  Plus,
  RotateCcw,
  Trash2,
  RefreshCw,
} from "lucide-react";

import { PageFrame } from "@/components/layout/page-frame";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useToast } from "@/components/ui/toast";
import { useMananQuery } from "@/lib/database/manan/client";
import {
  archiveTopic,
  restoreTopic,
  setTopicState,
  updateTopic,
} from "@/lib/database/manan/repositories";
import type { TopicState } from "@/lib/database/manan/schema";
import { TOPIC_STATE_LABEL } from "@/lib/domain/topic-state";
import { formatShortDate } from "@/utils/dates";
import { cn } from "@/utils/cn";
import {
  examDate,
  examLabel,
  loadCourseDetail,
  type CourseDetail,
  type TopicDetail,
} from "./course-data";
import { CourseStripe } from "./course-tint";
import { MeterRow } from "./course-meter";
import { SyllabusView } from "./syllabus-view";

const TopicDialog = lazy(() =>
  import("./topic-dialog").then((module) => ({ default: module.TopicDialog })),
);
const RemoveCourseDialog = lazy(() =>
  import("./remove-course-dialog").then((module) => ({ default: module.RemoveCourseDialog })),
);

type Tab = "topics" | "syllabus";

const STATE_STYLE: Record<TopicState, string> = {
  untouched: "border-border/80 bg-background text-muted-foreground",
  studied: "border-primary/30 bg-primary/10 text-primary-ink",
  revised: "border-success/40 bg-success/10 text-success",
};

function StatePill({ state, reading }: { state: TopicState; reading: boolean }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-2xs font-medium",
        reading ? "border-saffron/40 bg-accent text-accent-foreground" : STATE_STYLE[state],
      )}
    >
      <span
        aria-hidden="true"
        className={cn(
          "size-1.5 rounded-full",
          state === "untouched" && !reading ? "bg-muted-foreground" : "bg-current",
        )}
      />
      {reading ? "Reading" : TOPIC_STATE_LABEL[state]}
    </span>
  );
}

function TopicRow({
  detail,
  index,
  canMoveUp,
  canMoveDown,
  onEdit,
  onMove,
  onRestore,
  onArchive,
  onState,
  readOnly = false,
}: {
  detail: TopicDetail;
  index: number;
  canMoveUp: boolean;
  canMoveDown: boolean;
  onEdit: (detail: TopicDetail) => void;
  onMove: (detail: TopicDetail, direction: -1 | 1) => void;
  onRestore: (detail: TopicDetail) => void;
  onArchive: (detail: TopicDetail) => void;
  onState: (detail: TopicDetail, state: TopicState) => void;
  readOnly?: boolean;
}) {
  const { topic, derived } = detail;
  return (
    <li className="flex flex-col gap-3 border-b border-border/50 px-4 py-4 transition-colors duration-(--motion-micro) last:border-b-0 hover:bg-muted/20 sm:flex-row sm:items-start">
      <span className="w-7 shrink-0 pt-1 font-mono text-2xs tabular-nums text-muted-foreground">
        {String(index + 1).padStart(2, "0")}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <h2 className="font-heading text-base leading-snug font-medium tracking-[-0.01em]">
            {topic.title}
          </h2>
          {derived.reading || readOnly ? (
            <StatePill reading={derived.reading} state={topic.state} />
          ) : null}
          {readOnly ? (
            <span className="rounded-full border border-border px-2 py-0.5 text-2xs text-muted-foreground">
              Archived
            </span>
          ) : null}
        </div>
        <p className="mt-1 line-clamp-2 max-w-2xl text-xs leading-5 text-muted-foreground">
          {topic.summary || "No description yet."}
        </p>
        <dl className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-2xs text-muted-foreground">
          <div className="flex items-center gap-1">
            <dt className="sr-only">Notes</dt>
            <NotebookPen aria-hidden="true" className="size-3" />
            <dd className="font-mono tabular-nums">{detail.noteCount}</dd>
          </div>
          <div className="flex items-center gap-1">
            <dt className="sr-only">Sources</dt>
            <FileText aria-hidden="true" className="size-3" />
            <dd className="font-mono tabular-nums">{detail.sourceCount}</dd>
          </div>
          <div className="flex items-center gap-1">
            <dt className="sr-only">Questions</dt>
            <ListChecks aria-hidden="true" className="size-3" />
            <dd className="font-mono tabular-nums">{detail.questionCount}</dd>
          </div>
          <div className="flex items-center gap-1">
            <dt>Cards</dt>
            <dd className="font-mono tabular-nums">{detail.cardCount}</dd>
          </div>
          {detail.dueCount > 0 ? (
            <div className="rounded-full bg-primary/10 px-1.5 py-0.5 text-primary-ink">
              <dt className="sr-only">Cards due</dt>
              <dd className="font-mono tabular-nums">{detail.dueCount} due</dd>
            </div>
          ) : null}
        </dl>
      </div>

      {readOnly ? (
        <Button
          className="min-h-11"
          onClick={() => onRestore(detail)}
          size="sm"
          type="button"
          variant="outline"
        >
          <RotateCcw aria-hidden="true" />
          Restore
        </Button>
      ) : (
        <div className="flex w-full flex-wrap items-center gap-1.5 sm:w-auto sm:justify-end">
          <label className="sr-only" htmlFor={`state-${topic.id}`}>
            Study state for {topic.title}
          </label>
          <select
            className="min-h-11 rounded-lg border border-input bg-background px-1.5 text-xs text-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
            id={`state-${topic.id}`}
            onChange={(event) => onState(detail, event.target.value as TopicState)}
            value={topic.state}
          >
            {(Object.keys(TOPIC_STATE_LABEL) as TopicState[]).map((state) => (
              <option key={state} value={state}>
                {TOPIC_STATE_LABEL[state]}
              </option>
            ))}
          </select>
          <Link
            className={cn(buttonVariants({ size: "sm", variant: "outline" }), "min-h-11 gap-1")}
            href={`/review?courseId=${encodeURIComponent(topic.courseId)}&topicId=${encodeURIComponent(topic.id)}`}
          >
            Review
            {detail.dueCount > 0 ? (
              <span className="font-mono text-2xs tabular-nums text-primary-ink">
                {detail.dueCount}
              </span>
            ) : null}
          </Link>
          <Link
            aria-label={`Write a note for ${topic.title}`}
            className={cn(buttonVariants({ size: "icon-sm", variant: "ghost" }), "min-h-11 min-w-11")}
            href={`/library/note/new?courseId=${encodeURIComponent(topic.courseId)}&topicId=${encodeURIComponent(topic.id)}`}
          >
            <NotebookPen aria-hidden="true" />
          </Link>
          <Button
            aria-label={`Rename ${topic.title}`}
            className="min-h-11 min-w-11"
            onClick={() => onEdit(detail)}
            size="icon-sm"
            type="button"
            variant="ghost"
          >
            <Pencil aria-hidden="true" />
          </Button>
          <div className="ml-auto flex items-center gap-0.5 sm:ml-0">
            <Button
              aria-label={`Move ${topic.title} up`}
              className="min-h-11 min-w-11"
              disabled={!canMoveUp}
              onClick={() => onMove(detail, -1)}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <ArrowUp aria-hidden="true" />
            </Button>
            <Button
              aria-label={`Move ${topic.title} down`}
              className="min-h-11 min-w-11"
              disabled={!canMoveDown}
              onClick={() => onMove(detail, 1)}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <ArrowDown aria-hidden="true" />
            </Button>
            <Button
              aria-label={`Archive ${topic.title}`}
              className="min-h-11 min-w-11"
              onClick={() => onArchive(detail)}
              size="icon-sm"
              type="button"
              variant="ghost"
            >
              <Archive aria-hidden="true" />
            </Button>
          </div>
        </div>
      )}
    </li>
  );
}

export function CourseDetailView({ courseId }: { courseId: string }) {
  const { push } = useToast();
  const { data, loading, error, reload } = useMananQuery<CourseDetail | null>(
    () => loadCourseDetail(courseId),
    [courseId],
    null,
  );

  const [tab, setTab] = useState<Tab>("topics");
  const [showArchived, setShowArchived] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [editTarget, setEditTarget] = useState<TopicDetail | null>(null);
  const [removeOpen, setRemoveOpen] = useState(false);

  const liveTopics = useMemo(
    () => (data ? data.topics.filter((item) => item.topic.archivedAt === null) : []),
    [data],
  );
  const archivedTopics = useMemo(
    () => (data ? data.topics.filter((item) => item.topic.archivedAt !== null) : []),
    [data],
  );

  async function handleState(detail: TopicDetail, state: TopicState) {
    try {
      await setTopicState(detail.topic.id, state);
      reload();
    } catch {
      push({ title: "Could not save the topic state", tone: "warning" });
    }
  }

  async function handleArchive(detail: TopicDetail) {
    try {
      await archiveTopic(detail.topic.id);
      reload();
      push({ title: `${detail.topic.title} archived`, tone: "success" });
    } catch {
      push({ title: "Could not archive the topic", tone: "warning" });
    }
  }

  async function handleRestore(detail: TopicDetail) {
    try {
      await restoreTopic(detail.topic.id);
      reload();
      push({ title: `${detail.topic.title} restored`, tone: "success" });
    } catch {
      push({ title: "Could not restore the topic", tone: "warning" });
    }
  }

  async function handleMove(detail: TopicDetail, direction: -1 | 1) {
    const index = liveTopics.findIndex((item) => item.topic.id === detail.topic.id);
    const neighbour = liveTopics[index + direction];
    if (!neighbour) return;
    try {
      await updateTopic(detail.topic.id, { order: neighbour.topic.order });
      await updateTopic(neighbour.topic.id, { order: detail.topic.order });
      reload();
    } catch {
      push({ title: "Could not reorder the topics", tone: "warning" });
    }
  }

  if (loading && !data) {
    return (
      <PageFrame wide>
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-10 w-2/3" />
        <Skeleton className="h-28 w-full" />
        <Skeleton className="h-64 w-full" />
      </PageFrame>
    );
  }

  if (error) {
    return (
      <PageFrame>
        <section className="rounded-xl border border-destructive/30 bg-destructive/5 px-6 py-14 text-center">
          <h1 className="font-heading text-xl font-semibold">This course could not load.</h1>
          <p className="mt-2 text-sm text-muted-foreground">{error.message}</p>
          <Button className="mt-5 min-h-11" onClick={reload} variant="outline">
            <RefreshCw aria-hidden="true" />
            Try again
          </Button>
        </section>
      </PageFrame>
    );
  }

  if (!data) {
    return (
      <PageFrame>
        <section className="rounded-xl border border-border/70 bg-card/40 px-6 py-16 text-center">
          <h1 className="font-heading text-2xl font-semibold">Course not found</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            It may have been removed, or the link is old.
          </p>
          <Link className={cn(buttonVariants({ variant: "outline" }), "mt-6")} href="/courses">
            Back to courses
          </Link>
        </section>
      </PageFrame>
    );
  }

  const { course, kla, syllabusYear, notes, questions, cards, revision, completion, exams } =
    data;
  const nextExam = exams[0] ?? null;

  return (
    <PageFrame wide>
      <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Link
          className="inline-flex min-h-11 items-center gap-1 rounded transition-colors duration-(--motion-micro) hover:text-foreground"
          href="/courses"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          Courses
        </Link>
        <ChevronRight aria-hidden="true" className="size-3" />
        <span aria-current="page" className="truncate text-foreground">
          {course.title}
        </span>
      </nav>

      <section className="relative overflow-hidden rounded-2xl border border-border/70 bg-card/40">
        <CourseStripe className="h-1" tint={course.color} />
        <div className="flex flex-col gap-6 p-5 pt-7 sm:p-7 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <p className="text-2xs font-medium tracking-eyebrow text-muted-foreground uppercase">
              {kla ?? "Course"}
              <span className="ml-2 font-mono tracking-normal normal-case">
                {syllabusYear ? `${syllabusYear} syllabus` : "syllabus not recorded"}
              </span>
            </p>
            <h1 className="mt-1.5 font-heading text-3xl font-semibold tracking-[-0.03em] text-balance sm:text-4xl">
              {course.title}
            </h1>
            <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
              <span className="font-mono tabular-nums">
                {liveTopics.length} topics
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{notes.length} notes</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{questions.length} questions</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono tabular-nums">{cards.length} cards</span>
              {nextExam ? (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 text-foreground">
                    <span className="size-1.5 rounded-full bg-saffron" aria-hidden="true" />
                    {nextExam.title} {formatShortDate(examDate(nextExam))} ·{" "}
                    {examLabel(nextExam)}
                  </span>
                </>
              ) : null}
            </p>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-2">
            <Link
              className={cn(buttonVariants(), "min-h-11 px-3.5")}
              href={`/review?courseId=${encodeURIComponent(course.id)}`}
            >
              {data.topics.some((item) => item.dueCount > 0)
                ? "Review due cards"
                : "Start review"}
            </Link>
            <Button className="min-h-11" onClick={() => setAddOpen(true)} variant="outline">
              <Plus aria-hidden="true" />
              Add topic
            </Button>
            <Button
              aria-label={`Remove ${course.title}`}
              className="min-h-11 min-w-11"
              onClick={() => setRemoveOpen(true)}
              size="icon-lg"
              variant="ghost"
            >
              <Trash2 aria-hidden="true" />
            </Button>
          </div>
        </div>

        <div className="grid gap-6 border-t border-border/60 px-5 py-5 sm:px-7 lg:grid-cols-[1.6fr_1fr]">
          <MeterRow completion={completion} revision={revision} />
          <dl className="grid grid-cols-3 gap-3 border-t border-border/60 pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
            {[
              ["Due now", data.topics.reduce((sum, item) => sum + item.dueCount, 0)],
              ["Notes", notes.length],
              ["Questions", questions.length],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-2xs text-muted-foreground">{label}</dt>
                <dd className="mt-1 font-mono text-xl leading-none tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <div
        aria-label="Course sections"
        className="flex items-center gap-1 border-b border-border/70"
        role="tablist"
      >
        {(
          [
            ["topics", "Topics", String(liveTopics.length)],
            ["syllabus", "Syllabus", `${completion.percent}%`],
          ] as const
        ).map(([value, label, count]) => (
          <button
            aria-controls={`panel-${value}`}
            aria-selected={tab === value}
            className={cn(
              "-mb-px inline-flex min-h-11 items-center gap-2 border-b-2 px-3 py-2.5 text-sm font-medium transition-colors duration-(--motion-micro)",
              tab === value
                ? "border-primary text-foreground"
                : "border-transparent text-muted-foreground hover:text-foreground",
            )}
            id={`tab-${value}`}
            key={value}
            onClick={() => setTab(value)}
            role="tab"
            type="button"
          >
            {label}
            <span className="font-mono text-2xs tabular-nums text-muted-foreground">
              {count}
            </span>
          </button>
        ))}
      </div>

      {tab === "topics" ? (
        <div
          aria-labelledby="tab-topics"
          className="flex flex-col gap-3"
          id="panel-topics"
          role="tabpanel"
          tabIndex={0}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-muted-foreground">
              Topics follow the order of the syllabus. Use the arrows to change it.
            </p>
            {archivedTopics.length > 0 ? (
              <Button
                aria-pressed={showArchived}
                className="min-h-11"
                onClick={() => setShowArchived((value) => !value)}
                size="sm"
                variant="ghost"
              >
                <Archive aria-hidden="true" />
                {showArchived ? "Hide archived" : `Show archived (${archivedTopics.length})`}
              </Button>
            ) : null}
          </div>

          {liveTopics.length === 0 ? (
            <div className="rounded-xl border border-dashed border-border px-6 py-12 text-center">
              <h2 className="font-heading text-lg font-semibold">No topics yet</h2>
              <p className="mx-auto mt-1 max-w-md text-sm leading-6 text-muted-foreground">
                A topic is one unit of study: a syllabus section, a text, or a
                skill. Add the first one to start collecting notes and cards.
              </p>
              <Button className="mt-5 min-h-11" onClick={() => setAddOpen(true)}>
                <Plus aria-hidden="true" />
                Add the first topic
              </Button>
            </div>
          ) : (
            <ul className="divide-y divide-border/50 overflow-hidden rounded-xl border border-border/70 bg-card/40">
              {liveTopics.map((detail, index) => (
                <TopicRow
                  canMoveDown={index < liveTopics.length - 1}
                  canMoveUp={index > 0}
                  detail={detail}
                  index={index}
                  key={detail.topic.id}
                  onArchive={(target) => void handleArchive(target)}
                  onEdit={setEditTarget}
                  onMove={(target, direction) => void handleMove(target, direction)}
                  onRestore={(target) => void handleRestore(target)}
                  onState={(target, state) => void handleState(target, state)}
                />
              ))}
            </ul>
          )}

          {showArchived && archivedTopics.length > 0 ? (
            <section aria-labelledby="archived-heading" className="mt-4">
              <h2
                className="text-2xs font-medium tracking-eyebrow text-muted-foreground uppercase"
                id="archived-heading"
              >
                Archived topics
              </h2>
              <ul className="mt-2 divide-y divide-border/50 overflow-hidden rounded-xl border border-border/70 bg-card/30">
                {archivedTopics.map((detail, index) => (
                  <TopicRow
                    canMoveDown={false}
                    canMoveUp={false}
                    detail={detail}
                    index={index}
                    key={detail.topic.id}
                    onArchive={() => {}}
                    onEdit={() => {}}
                    onMove={() => {}}
                    onRestore={(target) => void handleRestore(target)}
                    onState={() => {}}
                    readOnly
                  />
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      ) : (
        <div
          aria-labelledby="tab-syllabus"
          id="panel-syllabus"
          role="tabpanel"
          tabIndex={0}
        >
          <SyllabusView
            completion={completion}
            courseId={course.id}
            onChanged={reload}
            modules={data.syllabus.modules}
            points={data.syllabus.points}
            progress={data.syllabus.progress}
          />
        </div>
      )}

      {addOpen ? (
        <Suspense fallback={null}>
          <TopicDialog
            courseId={course.id}
            onOpenChange={setAddOpen}
            onSaved={reload}
            open
          />
        </Suspense>
      ) : null}
      {editTarget ? (
        <Suspense fallback={null}>
          <TopicDialog
            courseId={course.id}
            key={editTarget.topic.id}
            onOpenChange={(open) => {
              if (!open) setEditTarget(null);
            }}
            onSaved={reload}
            open
            topic={editTarget.topic}
          />
        </Suspense>
      ) : null}
      {removeOpen ? (
        <Suspense fallback={null}>
          <RemoveCourseDialog
            courseId={course.id}
            courseTitle={course.title}
            onOpenChange={setRemoveOpen}
            open
          />
        </Suspense>
      ) : null}
    </PageFrame>
  );
}
