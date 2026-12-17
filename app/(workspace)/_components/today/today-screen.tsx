"use client";

import { motion } from "framer-motion";
import {
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Clock,
  FileText,
  Flame,
  Library,
  MessageSquare,
  NotebookPen,
  PencilLine,
  Plus,
  TriangleAlert,
} from "lucide-react";
import Image from "next/image";
import Link from "next/link";
import {
  useEffect,
  useMemo,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";

import { useOptionalAgent } from "@/components/agent/agent-provider";
import { PageFrame } from "@/app/(workspace)/_components/page-frame";
import { Button, buttonVariants } from "@/components/ui/button";
import { useToast } from "@/components/manan/toast";
import { useMananQuery } from "@/lib/db/manan/client";
import { saveSettings } from "@/lib/db/manan/settings";
import type { NoteBlock } from "@/lib/db/manan/schema";
import { formatLongDate, formatMinutes, formatTime } from "@/lib/dates";
import { nextExam } from "@/lib/domain/exams";
import { fadeUp, staggerContainer } from "@/lib/motion";
import { cn } from "@/lib/utils";

import { adjustProposal } from "./next-action";
import {
  emptyTodayData,
  loadTodayData,
  saveProposalMinutes,
  type MaterialModule,
  type TodayData,
} from "./today-data";

const TABS = ["Note", "Sources", "Questions", "Syllabus"] as const;
type Tab = (typeof TABS)[number];

function tabSlug(item: Tab): string {
  return item.toLowerCase();
}

function handleTabKeyDown(
  event: ReactKeyboardEvent<HTMLButtonElement>,
  index: number,
  onSelect: (tab: Tab) => void,
) {
  let nextIndex: number | null = null;
  if (event.key === "ArrowRight") nextIndex = (index + 1) % TABS.length;
  else if (event.key === "ArrowLeft") nextIndex = (index - 1 + TABS.length) % TABS.length;
  else if (event.key === "Home") nextIndex = 0;
  else if (event.key === "End") nextIndex = TABS.length - 1;
  if (nextIndex === null) return;
  event.preventDefault();
  const nextTab = TABS[nextIndex];
  onSelect(nextTab);
  document.getElementById(`today-tab-${tabSlug(nextTab)}`)?.focus();
}

export function TodayScreen() {
  const { push } = useToast();
  const { data, loading, error, reload } = useMananQuery(
    loadTodayData,
    [],
    emptyTodayData,
  );
  const [greeting] = useState(() => {
    const hour = new Date().getHours();
    return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  });
  const [setupDismissed, setSetupDismissed] = useState(false);
  const [adjusting, setAdjusting] = useState(false);
  const [tab, setTab] = useState<Tab>("Note");

  const agent = useOptionalAgent();
  const setAgentContext = agent?.setContext;
  const contextCourse = data.current?.course.title;
  const contextModule = data.current?.topic?.title;
  useEffect(() => {
    if (!setAgentContext || !contextCourse) return;
    setAgentContext({ course: contextCourse, module: contextModule });
  }, [setAgentContext, contextCourse, contextModule]);

  const exam = useMemo(() => nextExam(data.exams), [data.exams]);

  const adjust = async (direction: "shorter" | "longer") => {
    setAdjusting(true);
    try {
      const next = adjustProposal(data.proposalMinutes, direction);
      await saveProposalMinutes(next);
      reload();
      push({ title: "The day is adjusted.", description: `${next} minutes.`, tone: "success" });
    } catch {
      push({ title: "Could not adjust the day.", description: "Try again.", tone: "warning" });
    } finally {
      setAdjusting(false);
    }
  };

  const dismissSetup = async () => {
    setSetupDismissed(true);
    await saveSettings({ onboardingDone: true }).catch(() => {});
  };

  if (loading && data.courses.length === 0) return <TodaySkeleton />;

  if (error) {
    return (
      <PageFrame wide>
        <div className="glass-veiled rounded-xl p-8 text-center">
          <TriangleAlert aria-hidden="true" className="mx-auto size-6 text-warning" />
          <h1 className="mt-3 font-heading text-xl font-semibold">Today could not load.</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Your data is still on this device. Reload the screen to try again.
          </p>
          <Button className="mt-5" onClick={reload} variant="outline">
            Try again
          </Button>
        </div>
      </PageFrame>
    );
  }

  if (data.courses.length === 0) {
    return <FirstRun />;
  }

  const nextAction = data.nextAction;
  const blocks = buildBlocks(data);

  return (
    <PageFrame wide>
      <motion.header
        animate="visible"
        className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between"
        initial="hidden"
        variants={fadeUp}
      >
        <div>
          <p className="text-xs font-medium tracking-eyebrow text-primary uppercase">Today</p>
          <h1
            className="mt-2 font-heading text-3xl font-semibold tracking-[-0.03em] sm:text-4xl"
            suppressHydrationWarning
          >
            {greeting}
            {data.settings.learnerName ? `, ${data.settings.learnerName}` : ""}.
          </h1>
          <p className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted-foreground">
            <span>{formatLongDate()}</span>
            {exam ? (
              <span className="inline-flex items-center gap-1.5 text-foreground">
                <CalendarDays aria-hidden="true" className="size-3.5 text-saffron-ink" />
                {exam.title}
                <DaysLeft date={exam.date} />
              </span>
            ) : (
              <span className="text-muted-foreground/80">No exam date yet</span>
            )}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {data.dueCount > 0 ? (
            <Link
              className={cn(buttonVariants({ variant: "default" }), "min-h-11 gap-2 px-3")}
              href="/review?from=today"
            >
              <NotebookPen aria-hidden="true" className="size-4" />
              {data.dueCount} due
              <ArrowUpRight aria-hidden="true" className="size-3.5 opacity-70" />
            </Link>
          ) : (
            <span className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border/70 bg-card/40 px-3 text-xs text-muted-foreground">
              <Clock aria-hidden="true" className="size-3.5 text-muted-foreground" />
              Nothing due
            </span>
          )}
        </div>
      </motion.header>

      {!data.settings.onboardingDone && !setupDismissed ? (
        <SetupCard onDismiss={dismissSetup} />
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)] lg:items-start">
        <motion.section
          animate="visible"
          aria-labelledby="today-day"
          className="flex min-w-0 flex-col gap-5"
          initial="hidden"
          variants={staggerContainer}
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-heading text-base font-medium" id="today-day">
              The day
            </h2>
            <span className="font-mono text-2xs text-muted-foreground tabular-nums">
              Goal {data.settings.dailyGoal} min · {data.studiedMinutes} studied
            </span>
          </div>

          <div className="rounded-xl border border-border/70 bg-card/40 p-5">
            <p className="text-sm leading-6 text-foreground/90">{data.proposalSentence}</p>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Button
                className="min-h-11"
                disabled={adjusting || data.proposalMinutes <= 15}
                onClick={() => adjust("shorter")}
                size="sm"
                variant="outline"
              >
                Shorter
              </Button>
              <Button
                className="min-h-11"
                disabled={adjusting || data.proposalMinutes >= 480}
                onClick={() => adjust("longer")}
                size="sm"
                variant="outline"
              >
                Longer
              </Button>
              <span className="font-mono text-2xs text-muted-foreground tabular-nums">
                {data.proposalMinutes} min proposed
              </span>
            </div>
          </div>

          <div className="rounded-xl border border-border/70 bg-surface-2/60 p-5">
            <p className="text-xs font-medium tracking-caps text-saffron-ink uppercase">
              Next action
            </p>
            <h3 className="mt-2 font-heading text-lg font-semibold tracking-[-0.02em]">
              {nextAction.title}
            </h3>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">{nextAction.reason}</p>
            <Link
              className={cn(buttonVariants({ variant: "default", size: "sm" }), "mt-4 min-h-11")}
              href={nextAction.href}
            >
              {nextAction.cta}
              <ArrowRight aria-hidden="true" />
            </Link>
          </div>

          <motion.div
            className="overflow-hidden rounded-xl border border-border/70 bg-card/40"
            variants={fadeUp}
          >
            <div className="flex items-baseline justify-between border-b border-border/60 px-5 py-3">
              <h3 className="text-sm font-medium">Today&rsquo;s blocks</h3>
              <span className="text-2xs text-muted-foreground">
                {formatMinutes(data.proposalMinutes)} proposed
              </span>
            </div>
            <ul className="divide-y divide-border/60">
              {blocks.map((block) => {
                const Icon = block.icon;
                return (
                  <li className="flex items-center gap-3 px-5 py-3.5" key={block.key}>
                    <span
                      className={cn(
                        "flex size-8 shrink-0 items-center justify-center rounded-lg border",
                        block.disabled
                          ? "border-border/50 bg-muted/40 text-muted-foreground/60"
                          : "border-border/60 bg-card text-primary",
                      )}
                    >
                      <Icon aria-hidden="true" className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={cn("text-sm font-medium", block.disabled && "text-muted-foreground")}>
                        {block.title}
                      </p>
                      <p className="text-xs leading-5 text-muted-foreground">{block.detail}</p>
                    </div>
                    {block.disabled ? (
                      <span className="max-w-28 text-right text-2xs leading-4 text-muted-foreground/70">
                        {block.reason}
                      </span>
                    ) : (
                      <Link
                        className="inline-flex min-h-11 min-w-11 items-center justify-center gap-1 rounded-md px-2 text-xs font-medium text-primary transition-colors duration-(--motion-micro) hover:bg-primary/5"
                        href={block.href}
                      >
                        Start
                        <ArrowRight aria-hidden="true" className="size-3" />
                      </Link>
                    )}
                  </li>
                );
              })}
            </ul>
          </motion.div>

          <motion.dl className="grid grid-cols-2 gap-3 sm:grid-cols-4" variants={fadeUp}>
            <Stat label="Minutes" value={data.studiedMinutes} />
            <Stat label="Cards" value={data.todayReviews.length} />
            <Stat label="Questions" value={data.todayAnswers.length} />
            <Stat label="Topics" value={data.topicsTouched} />
          </motion.dl>
        </motion.section>

        <motion.section
          animate="visible"
          aria-labelledby="today-material"
          className="flex min-w-0 flex-col gap-4"
          initial="hidden"
          variants={fadeUp}
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="font-heading text-base font-medium" id="today-material">
              The material
            </h2>
            {data.current?.course ? (
              <Link
                className="inline-flex min-h-11 items-center text-2xs text-muted-foreground underline-offset-3 hover:text-foreground hover:underline"
                href={`/courses/${data.current.course.id}`}
              >
                {data.current.course.title}
              </Link>
            ) : null}
          </div>

          <div className="overflow-hidden rounded-xl border border-border/70 bg-card/40">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border/60 px-5 py-3">
              <div className="min-w-0">
                <p className="text-2xs text-muted-foreground">Current topic</p>
                <h3 className="mt-0.5 truncate font-heading text-base font-medium">
                  {data.current?.topic?.title ?? data.current?.course.title ?? "Nothing open yet"}
                </h3>
              </div>
              {data.current?.note ? (
                <Link
                  className="inline-flex min-h-11 items-center text-xs font-medium text-primary underline-offset-3 hover:underline"
                  href={`/library/note/${data.current.note.id}`}
                >
                  Open note
                </Link>
              ) : data.current?.topic ? (
                <Link
                  className="inline-flex min-h-11 items-center text-xs font-medium text-primary underline-offset-3 hover:underline"
                  href={`/library/note/new?courseId=${encodeURIComponent(data.current.course.id)}&topicId=${encodeURIComponent(data.current.topic.id)}`}
                >
                  Write a note
                </Link>
              ) : null}
            </div>

            <div
              aria-label="Material tabs"
              className="flex flex-wrap gap-1 border-b border-border/60 px-3 py-2"
              role="tablist"
            >
              {TABS.map((item, index) => (
                <button
                  aria-controls={`today-panel-${tabSlug(item)}`}
                  aria-selected={tab === item}
                  className={cn(
                    "inline-flex min-h-11 items-center rounded-md px-2.5 text-xs font-medium transition-colors duration-(--motion-micro)",
                    tab === item
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
                  )}
                  id={`today-tab-${tabSlug(item)}`}
                  key={item}
                  onClick={() => setTab(item)}
                  onKeyDown={(event) => handleTabKeyDown(event, index, setTab)}
                  role="tab"
                  tabIndex={tab === item ? 0 : -1}
                  type="button"
                >
                  {item}
                  {item === "Sources" && data.current?.sources.length
                    ? ` ${data.current.sources.length}`
                    : ""}
                  {item === "Questions" && data.current?.questions.length
                    ? ` ${data.current.questions.length}`
                    : ""}
                </button>
              ))}
            </div>

            <div
              aria-labelledby={`today-tab-${tabSlug(tab)}`}
              className="min-h-[24rem] px-5 py-5 sm:px-6"
              id={`today-panel-${tabSlug(tab)}`}
              role="tabpanel"
            >
              {tab === "Note" ? <NoteTab data={data} /> : null}
              {tab === "Sources" ? <SourcesTab data={data} /> : null}
              {tab === "Questions" ? <QuestionsTab data={data} /> : null}
              {tab === "Syllabus" ? <SyllabusTab modules={data.current?.modules ?? []} /> : null}
            </div>
          </div>

          <div className="rounded-xl border border-border/70 bg-card/30 p-4">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-sm font-medium">Continue</h3>
              <Link
                className="inline-flex min-h-11 items-center text-2xs text-muted-foreground hover:text-foreground"
                href="/library"
              >
                Library
              </Link>
            </div>
            {data.notes.length === 0 && data.sources.length === 0 ? (
              <p className="mt-3 text-xs leading-5 text-muted-foreground">
                Nothing written yet. Add a source or start a note, and it will appear here.
              </p>
            ) : (
              <ul className="mt-3 space-y-1.5">
                {data.notes.slice(0, 3).map((note) => (
                  <li key={note.id}>
                    <Link
                      className="group flex min-h-11 items-center gap-2.5 rounded-lg px-2 transition-colors duration-(--motion-micro) hover:bg-muted/50"
                      href={`/library/note/${note.id}`}
                    >
                      <NotebookPen aria-hidden="true" className="size-3.5 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate text-xs">{note.title}</span>
                      <span className="shrink-0 text-2xs text-muted-foreground">
                        {courseTitle(data, note.courseId)}
                      </span>
                    </Link>
                  </li>
                ))}
                {data.sources.slice(0, 2).map((source) => (
                  <li key={source.id}>
                    <Link
                      className="group flex min-h-11 items-center gap-2.5 rounded-lg px-2 transition-colors duration-(--motion-micro) hover:bg-muted/50"
                      href={`/library/${source.id}`}
                    >
                      <FileText aria-hidden="true" className="size-3.5 text-muted-foreground" />
                      <span className="min-w-0 flex-1 truncate text-xs">{source.title}</span>
                      <span className="shrink-0 text-2xs text-muted-foreground">
                        {courseTitle(data, source.courseId)}
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </motion.section>
      </div>
    </PageFrame>
  );
}

function DaysLeft({ date }: { date: string }) {
  const days = Math.round(
    (new Date(`${date}T00:00:00`).getTime() - new Date().setHours(0, 0, 0, 0)) / 86_400_000,
  );
  if (days < 0) return null;
  return (
    <span className="font-mono text-2xs text-muted-foreground tabular-nums">
      {days === 0 ? "· today" : `· ${days} ${days === 1 ? "day" : "days"}`}
    </span>
  );
}

function courseTitle(data: TodayData, courseId: string): string {
  return data.courses.find((course) => course.id === courseId)?.title ?? "";
}

function Stat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-border/60 bg-card/30 px-3 py-2.5">
      <dt className="text-2xs text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 font-mono text-lg font-medium tabular-nums">{value}</dd>
    </div>
  );
}

function buildBlocks(data: TodayData) {
  const studyCourse = data.courses.reduce(
    (weakest, course) =>
      (data.coverage.get(course.id)?.percent ?? 0) < (data.coverage.get(weakest.id)?.percent ?? 0)
        ? course
        : weakest,
    data.courses[0],
  );
  const studyTopic = studyCourse
    ? (data.topicsByCourse.get(studyCourse.id) ?? []).find((topic) => topic.state !== "revised")
    : null;

  const reviewMinutes = Math.min(60, Math.max(10, Math.ceil(data.dueCount / 8) * 5));

  return [
    {
      key: "review",
      title: "Review",
      detail:
        data.dueCount > 0
          ? `${data.dueCount} ${data.dueCount === 1 ? "card" : "cards"} due`
          : data.nextDueAt
            ? `Next card ${formatTime(new Date(data.nextDueAt))}`
            : "No cards yet",
      icon: NotebookPen,
      href: "/review?from=today",
      disabled: data.dueCount === 0,
      reason: "No cards due",
      minutes: reviewMinutes,
    },
    {
      key: "practice",
      title: "Practice",
      detail:
        data.questions.length > 0
          ? `${data.questions.length} ${data.questions.length === 1 ? "question" : "questions"} ready`
          : "No questions yet",
      icon: PencilLine,
      href: "/practice",
      disabled: data.questions.length === 0,
      reason: "Add a question",
      minutes: 25,
    },
    {
      key: "study",
      title: "Study a topic",
      detail: studyTopic ? studyTopic.title : studyCourse ? studyCourse.title : "No topic",
      icon: BookOpen,
      href: studyCourse ? `/courses/${studyCourse.id}` : "/courses",
      disabled: !studyTopic,
      reason: "All topics revised",
      minutes: 30,
    },
    {
      key: "paper",
      title: "Paper",
      detail:
        data.papers.length > 0
          ? `${data.papers.length} ${data.papers.length === 1 ? "paper" : "papers"} imported`
          : "No papers yet",
      icon: FileText,
      href: "/exams",
      disabled: data.papers.length === 0,
      reason: "Import a paper",
      minutes: 45,
    },
  ];
}

function SetupCard({ onDismiss }: { onDismiss: () => void }) {
  return (
    <div className="flex flex-col gap-3 rounded-xl border border-saffron/35 bg-saffron-soft/25 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex items-start gap-3">
        <Flame aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-saffron-ink" />
        <div>
          <p className="text-sm font-medium">Finish setting up.</p>
          <p className="mt-0.5 text-xs leading-5 text-muted-foreground">
            Add an exam date, then import a paper or a source. Each one sharpens what Today
            proposes.
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-2">
        <Link className={cn(buttonVariants({ variant: "outline", size: "sm" }), "min-h-11")} href="/exams">
          Add an exam
        </Link>
        <Button
          aria-label="Dismiss setup card"
          className="min-h-11"
          onClick={onDismiss}
          size="sm"
          variant="ghost"
        >
          Dismiss
        </Button>
      </div>
    </div>
  );
}

function NoteTab({ data }: { data: TodayData }) {
  const note = data.current?.note;
  if (!note) {
    return (
      <>
        <Image
          alt="An open manuscript notebook with an indigo pen and a saffron ribbon on a cream desk."
          className="mb-5 h-36 w-full rounded-lg border border-border/60 object-cover object-center sm:h-40"
          height={832}
          loading="eager"
          src="/images/manuscript-study.jpg"
          width={1248}
        />
        <MaterialEmpty
          description={
            data.current?.topic
              ? "No note on this topic yet. Write one from the material you already have."
              : "Open a course or write a note. The most recent one appears here."
          }
          href={data.current?.course ? `/courses/${data.current.course.id}` : "/courses"}
          label={data.current?.course ? "Open the course" : "Open Courses"}
          title="The page is blank."
        />
      </>
    );
  }

  return (
    <article>
      <p className="text-2xs text-muted-foreground">
        {note.wordCount} {note.wordCount === 1 ? "word" : "words"} · saved{" "}
        {new Date(note.updatedAt).toLocaleDateString("en-AU", {
          day: "numeric",
          month: "short",
        })}
      </p>
      <h4 className="mt-2 font-heading text-xl font-semibold tracking-[-0.02em]">{note.title}</h4>
      <div className="mt-3 space-y-3">
        {note.blocks.slice(0, 5).map((block) => (
          <NoteBlockView block={block} key={block.id} />
        ))}
        {note.blocks.length === 0 ? (
          <p className="text-sm text-muted-foreground">This note is empty.</p>
        ) : null}
        {note.blocks.length > 5 ? (
          <p className="text-2xs text-muted-foreground">
            + {note.blocks.length - 5} more {note.blocks.length - 5 === 1 ? "block" : "blocks"}
          </p>
        ) : null}
      </div>
    </article>
  );
}

function NoteBlockView({ block }: { block: NoteBlock }) {
  const text = typeof block.text === "string" ? block.text : "";
  switch (block.type) {
    case "heading":
      return (
        <h5 className="font-heading text-base font-semibold tracking-[-0.01em]">{text}</h5>
      );
    case "quote":
      return (
        <blockquote className="border-l-2 border-border pl-3 text-sm leading-6 text-muted-foreground">
          {text}
        </blockquote>
      );
    case "callout":
      return (
        <p className="rounded-lg border border-saffron/30 bg-saffron-soft/20 px-3 py-2 text-sm leading-6">
          {text}
        </p>
      );
    case "code":
      return (
        <pre className="overflow-x-auto rounded-lg bg-muted/60 p-3 font-mono text-xs leading-5">
          {text}
        </pre>
      );
    case "maths":
      return (
        <p className="overflow-x-auto rounded-lg bg-muted/40 px-3 py-2 font-mono text-sm">
          {text}
        </p>
      );
    case "list": {
      const items = Array.isArray(block.items) ? (block.items as string[]) : [];
      return (
        <ul className="list-disc space-y-1 pl-5 text-sm leading-6">
          {items.map((item, index) => (
            <li key={`${block.id}-${index}`}>{item}</li>
          ))}
        </ul>
      );
    }
    case "divider":
      return <hr className="border-border/60" />;
    default:
      return <p className="text-sm leading-7 text-foreground/90">{text}</p>;
  }
}

function SourcesTab({ data }: { data: TodayData }) {
  const sources = data.current?.sources ?? [];
  if (sources.length === 0) {
    return (
      <MaterialEmpty
        description="Bring in a PDF, a page from a URL, or pasted text. Sources stay on this device."
        href="/library"
        label="Open Library"
        title="No sources for this course."
      />
    );
  }
  return (
    <ul className="divide-y divide-border/50">
      {sources.map((source) => (
        <li key={source.id}>
          <Link
            className="flex min-h-11 items-center gap-3 py-2.5 text-sm transition-colors duration-(--motion-micro) hover:text-primary"
            href={`/library/${source.id}`}
          >
            <FileText aria-hidden="true" className="size-4 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate">{source.title}</span>
            <span className="font-mono text-2xs text-muted-foreground uppercase">
              {source.kind}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}

function QuestionsTab({ data }: { data: TodayData }) {
  const questions = data.current?.questions ?? [];
  if (questions.length === 0) {
    return (
      <MaterialEmpty
        description="Questions come from your imported papers or from your own key. Manan ships no question bank."
        href="/practice"
        label="Open Practice"
        title="No questions here yet."
      />
    );
  }
  return (
    <ul className="divide-y divide-border/50">
      {questions.slice(0, 6).map((question) => (
        <li className="flex items-start gap-3 py-2.5" key={question.id}>
          <span className="mt-0.5 rounded border border-border/70 px-1.5 py-0.5 font-mono text-2xs tabular-nums">
            {question.marks}
          </span>
          <span className="min-w-0 flex-1 text-sm leading-6">{question.prompt}</span>
        </li>
      ))}
    </ul>
  );
}

function SyllabusTab({ modules }: { modules: MaterialModule[] }) {
  if (modules.length === 0) {
    return (
      <MaterialEmpty
        description="This course has no imported outline. Your topics remain the source of truth."
        href="/courses"
        label="Open Courses"
        title="No syllabus outline."
      />
    );
  }
  return (
    <div className="space-y-4">
      {modules.map((module) => (
        <section key={module.id}>
          <h5 className="text-xs font-medium tracking-caps text-muted-foreground uppercase">
            {module.title}
          </h5>
          <ul className="mt-2 space-y-1.5">
            {module.points.map((point) => (
              <li className="flex items-start gap-2 text-sm leading-6" key={point.id}>
                <span
                  aria-hidden="true"
                  className={cn(
                    "mt-2 size-1.5 shrink-0 rounded-full",
                    point.covered ? "bg-success" : "bg-border",
                  )}
                />
                <span className={cn(point.covered && "text-muted-foreground")}>
                  <span className="font-mono text-2xs text-muted-foreground">{point.code} </span>
                  {point.text}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function MaterialEmpty({
  title,
  description,
  href,
  label,
}: {
  title: string;
  description: string;
  href: string;
  label: string;
}) {
  return (
    <div className="flex flex-col items-start gap-2">
      <Library aria-hidden="true" className="size-5 text-muted-foreground" />
      <p className="font-heading text-base font-medium">{title}</p>
      <p className="max-w-sm text-sm leading-6 text-muted-foreground">{description}</p>
      <Link
        className={cn(buttonVariants({ variant: "outline", size: "sm" }), "mt-1 min-h-11")}
        href={href}
      >
        {label}
      </Link>
    </div>
  );
}

function FirstRun() {
  const steps = [
    { icon: BookOpen, title: "Pick courses", body: "Choose from 23 HSC courses, grouped by learning area." },
    { icon: Clock, title: "Set a daily goal", body: "Ninety minutes by default. Change it at any time." },
    { icon: FileText, title: "Add material", body: "A paper, a PDF, a page or a note." },
  ];
  return (
    <PageFrame>
      <motion.div animate="visible" className="mx-auto max-w-2xl" initial="hidden" variants={fadeUp}>
        <p className="text-xs font-medium tracking-eyebrow text-primary uppercase">Today</p>
        <h1 className="mt-2 font-heading text-3xl font-semibold tracking-[-0.03em] sm:text-4xl">
          One place for the study day.
        </h1>
        <p className="mt-3 max-w-lg text-sm leading-6 text-muted-foreground">
          Manan needs your courses before it can propose a day. This takes under a minute, and
          nothing is written until you confirm.
        </p>

        <ol className="mt-8 space-y-3">
          {steps.map((step, index) => {
            const Icon = step.icon;
            return (
              <li
                className="flex items-start gap-3 rounded-xl border border-border/70 bg-card/40 p-4"
                key={step.title}
              >
                <span className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border/60 bg-card font-mono text-xs text-muted-foreground tabular-nums">
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="flex items-center gap-2 text-sm font-medium">
                    <Icon aria-hidden="true" className="size-3.5 text-primary" />
                    {step.title}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">{step.body}</p>
                </div>
              </li>
            );
          })}
        </ol>

        <div className="mt-6 flex flex-wrap items-center gap-3">
          <Link className={buttonVariants({ size: "lg" })} href="/welcome">
            <Plus aria-hidden="true" />
            Pick your courses
          </Link>
          <Link className={buttonVariants({ variant: "ghost" })} href="/settings">
            <MessageSquare aria-hidden="true" />
            Settings
          </Link>
        </div>
      </motion.div>
    </PageFrame>
  );
}

function TodaySkeleton() {
  return (
    <PageFrame wide>
      <div className="animate-pulse space-y-6">
        <div className="space-y-3">
          <div className="h-3 w-16 rounded bg-muted" />
          <div className="h-9 w-72 max-w-full rounded bg-muted" />
          <div className="h-3 w-56 rounded bg-muted/70" />
        </div>
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-4">
            <div className="h-24 rounded-xl bg-muted/70" />
            <div className="h-32 rounded-xl bg-muted/60" />
            <div className="h-56 rounded-xl bg-muted/50" />
          </div>
          <div className="h-96 rounded-xl bg-muted/50" />
        </div>
      </div>
    </PageFrame>
  );
}
