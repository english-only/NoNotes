"use client";

import Link from "next/link";
import { lazy, Suspense, useMemo, useState } from "react";
import {
  CalendarDays,
  CalendarRange,
  Lightbulb,
  Minus,
  Plus,
  RefreshCw,
} from "lucide-react";

import { PageFrame } from "@/components/layout/page-frame";
import { useToast } from "@/components/ui/toast";
import { Button, buttonVariants } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useMananQuery } from "@/lib/database/manan/client";
import { saveSettings } from "@/lib/database/manan/settings";
import { addDays, dateKey, formatMinutes, parseDateKey } from "@/utils/dates";
import { deleteExam } from "@/lib/domain/exams";
import { buildForecast, liveTopics } from "@/features/plan/services/forecast";
import { computeFit } from "@/features/plan/services/fit";
import {
  describeProposal,
  proposeWeek,
  type ProposalExam,
} from "@/features/plan/services/generator";
import {
  deletePlanBlock as dropPlanBlock,
  movePlanBlock,
  replacePlannedBlocks,
  restorePlanBlock,
  sendBlockToBacklog,
  setPlanBlockState,
} from "@/features/plan/services/store";
import { cn } from "@/utils/cn";

import { AiSuggestions } from "./ai-suggestions";
import { BacklogPanel } from "./backlog-panel";
import { buildBlockMetaMap, type BlockMeta } from "./block-meta";
import { ExamsPanel } from "./exams-panel";
import { FitPanel, VERDICT_LABEL } from "./fit-panel";
import { ForecastBlock } from "./forecast-block";
import {
  EMPTY_PLAN_DATA,
  loadPlanData,
  saveSpread,
  type ExamView,
  type PlanScreenData,
} from "./plan-data";
const ExamDialog = lazy(() =>
  import("./plan-dialogs").then((module) => ({ default: module.ExamDialog })),
);
const ConfirmDialog = lazy(() =>
  import("./plan-dialogs").then((module) => ({ default: module.ConfirmDialog })),
);
const BlockDialog = lazy(() =>
  import("./plan-dialogs").then((module) => ({ default: module.BlockDialog })),
);
import { Stat } from "./plan-ui";
import { SpreadPanel } from "./spread-panel";
import { WeekGrid } from "./week-grid";

function ErrorPanel({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <section className="flex flex-col items-center rounded-xl border border-destructive/30 bg-destructive/5 px-6 py-14 text-center">
      <p className="font-heading text-lg font-semibold">The plan could not be read.</p>
      <p className="mt-1 max-w-sm text-sm leading-6 text-muted-foreground">{message}</p>
      <Button className="mt-5 min-h-11" onClick={onRetry} variant="outline">
        <RefreshCw aria-hidden="true" />
        Try again
      </Button>
    </section>
  );
}

function NoCourses({ onOpenExam }: { onOpenExam: () => void }) {
  return (
    <section className="relative overflow-hidden rounded-xl border border-border/70 bg-card/40 px-6 py-14 text-center sm:px-10 sm:py-20">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-saffron/50 to-transparent"
      />
      <div className="mx-auto flex size-12 items-center justify-center rounded-2xl border border-primary/25 bg-primary/10 text-primary">
        <CalendarRange aria-hidden="true" className="size-5" />
      </div>
      <h2 className="mt-5 font-heading text-2xl font-semibold tracking-[-0.02em] text-balance">
        Plan starts with your courses.
      </h2>
      <p className="mx-auto mt-2 max-w-md text-sm leading-6 text-muted-foreground">
        Pick your HSC subjects, then Manan proposes a week from your due cards,
        your exam dates and the topics with the least revision.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <Link className={cn(buttonVariants({ size: "lg" }), "min-h-11 px-4")} href="/welcome">
          <Lightbulb aria-hidden="true" />
          Set up courses
        </Link>
        <Button className="min-h-11" onClick={onOpenExam} variant="outline">
          <CalendarDays aria-hidden="true" />
          Add an exam
        </Button>
      </div>
    </section>
  );
}

function SkeletonGrid() {
  return (
    <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_21rem]">
      <div className="flex flex-col gap-5">
        {[220, 320, 380].map((height) => (
          <div
            className="rounded-xl border border-border/60 bg-card/40 p-5"
            key={height}
            style={{ height }}
          >
            <Skeleton className="h-3 w-1/4" />
            <Skeleton className="mt-3 h-5 w-2/3" />
            <Skeleton className="mt-6 h-24 w-full" />
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-5">
        {[260, 200].map((height) => (
          <div
            className="rounded-xl border border-border/60 bg-card/40 p-5"
            key={height}
            style={{ height }}
          >
            <Skeleton className="h-3 w-1/3" />
            <Skeleton className="mt-4 h-20 w-full" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function PlanView() {
  const { push } = useToast();
  const { data, loading, error, reload } = useMananQuery<PlanScreenData>(
    () => loadPlanData(),
    [],
    EMPTY_PLAN_DATA,
  );

  const [busy, setBusy] = useState<string | null>(null);
  const [blockId, setBlockId] = useState<string | null>(null);
  const [examOpen, setExamOpen] = useState(false);
  const [removingExam, setRemovingExam] = useState<ExamView | null>(null);
  const [confirmPropose, setConfirmPropose] = useState(false);
  const [droppingId, setDroppingId] = useState<string | null>(null);
  const [dialogBusy, setDialogBusy] = useState(false);

  const forecast = useMemo(
    () =>
      data.today
        ? buildForecast({
            start: data.today,
            days: 14,
            cards: data.cards,
            blocks: data.blocks,
            courses: data.courseTopics,
          })
        : [],
    [data],
  );
  const week = useMemo(() => forecast.slice(0, 7), [forecast]);
  const metaMap = useMemo(() => buildBlockMetaMap(data, forecast), [data, forecast]);

  const nearestExam = useMemo(() => {
    return (
      [...data.exams]
        .filter((exam) => exam.daysLeft >= 0)
        .sort((a, b) => a.daysLeft - b.daysLeft || a.date.localeCompare(b.date))[0] ??
      null
    );
  }, [data.exams]);

  const remainingTopics = useMemo(() => {
    if (!nearestExam) return 0;
    const entry = data.courseTopics.find(
      (row) => row.course.id === nearestExam.courseId,
    );
    return entry
      ? liveTopics(entry.topics).filter((topic) => topic.state === "untouched").length
      : 0;
  }, [data.courseTopics, nearestExam]);

  const fit = useMemo(() => {
    if (!nearestExam || !data.today) return null;
    return computeFit({
      today: data.today,
      examDate: nearestExam.date,
      remainingTopics,
      dailyGoal: data.settings.dailyGoal,
      lastStudyDate: data.lastStudyDate,
    });
  }, [data.lastStudyDate, data.settings.dailyGoal, data.today, nearestExam, remainingTopics]);

  const suggestionCandidates = useMemo(
    () =>
      data.courseTopics.flatMap((entry) =>
        liveTopics(entry.topics)
          .filter((topic) => topic.state !== "revised")
          .map((topic) => ({
            topicId: topic.id,
            courseId: entry.course.id,
            courseTitle: entry.course.title,
            topicTitle: topic.title,
            state: topic.state,
          })),
      ),
    [data.courseTopics],
  );

  const weekBlocks = useMemo(() => week.flatMap((day) => day.blocks), [week]);
  const weekPlanned = weekBlocks
    .filter((block) => block.state !== "skipped")
    .reduce((total, block) => total + block.minutes, 0);
  const plannedCount = data.blocks.filter(
    (block) => data.today !== "" && block.date >= data.today && block.state === "planned",
  ).length;

  const overdue = useMemo<BlockMeta[]>(() => {
    return data.blocks
      .filter((block) => data.today !== "" && block.date < data.today && block.state === "planned")
      .sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order)
      .map((block) => metaMap[block.id])
      .filter((item): item is BlockMeta => Boolean(item));
  }, [data.blocks, data.today, metaMap]);

  const backlog = useMemo<BlockMeta[]>(() => {
    return data.blocks
      .filter((block) => block.state === "skipped")
      .sort((a, b) => a.date.localeCompare(b.date))
      .map((block) => metaMap[block.id])
      .filter((item): item is BlockMeta => Boolean(item));
  }, [data.blocks, metaMap]);

  const selected = blockId ? metaMap[blockId] ?? null : null;

  async function runProposal(goal: number, spread = data.spread) {
    if (!data.today) return;
    setBusy("propose");
    try {
      const examProposals: ProposalExam[] = data.exams
        .filter((exam) => exam.daysLeft >= 0 && exam.daysLeft <= 14)
        .map((exam) => ({
          examId: exam.id,
          courseId: exam.courseId,
          courseTitle: exam.courseTitle,
          paperTitle: exam.paperCount > 0 ? `${exam.courseTitle} paper` : null,
          date: exam.date,
          daysLeft: exam.daysLeft,
          hasUnmarkedPaper: exam.paperCount > 0 && exam.markedAttempts === 0,
        }));

      const blocks = proposeWeek({
        start: data.today,
        days: 7,
        dailyGoal: goal,
        spread,
        forecast,
        exams: examProposals,
        hasQuestions: data.questionCount > 0,
        weakError: data.weakError?.kind ?? null,
        questionCount: data.questionCount,
      });

      if (blocks.length === 0) {
        push({
          title: "Nothing to propose yet",
          description:
            "Add a course with topics, a paper, or a due card, then try again.",
          tone: "warning",
        });
        return;
      }

      const to = dateKey(addDays(parseDateKey(data.today), 6));
      const result = await replacePlannedBlocks(blocks, { from: data.today, to });
      push({
        title: "Week proposed",
        description: `${describeProposal(blocks)}${
          result.removed
            ? ` ${result.removed} earlier proposed ${result.removed === 1 ? "block was" : "blocks were"} replaced; done blocks stayed.`
            : ""
        }`,
        tone: "success",
      });
      reload();
    } catch (cause) {
      push({
        title: "The plan could not be saved",
        description: cause instanceof Error ? cause.message : "Try again.",
        tone: "warning",
      });
    } finally {
      setBusy(null);
    }
  }

  function requestProposal() {
    if (busy) return;
    if (plannedCount > 0) setConfirmPropose(true);
    else void runProposal(data.settings.dailyGoal);
  }

  async function changeGoal(delta: number) {
    if (busy) return;
    const next = Math.min(480, Math.max(15, data.settings.dailyGoal + delta));
    if (next === data.settings.dailyGoal) return;
    setBusy("goal");
    try {
      await saveSettings({ dailyGoal: next });
      push({
        title: `${next} minutes a day`,
        description: plannedCount
          ? "The proposed week is reflowing to the new length."
          : "Saved. Propose a week when you are ready.",
        tone: "success",
      });
      if (plannedCount) await runProposal(next);
      else reload();
    } catch (cause) {
      push({
        title: "The goal was not saved",
        description: cause instanceof Error ? cause.message : "Try again.",
        tone: "warning",
      });
    } finally {
      setBusy(null);
    }
  }

  async function changeSpread(next: number) {
    if (busy || next === data.spread) return;
    setBusy("spread");
    try {
      await saveSpread(next);
      if (plannedCount) {
        await runProposal(data.settings.dailyGoal, next);
      } else {
        push({
          title: `Spread set to ${next} ${next === 1 ? "day" : "days"}`,
          description: "The next proposal may move work that far.",
          tone: "success",
        });
        reload();
      }
    } catch (cause) {
      push({
        title: "Spread was not saved",
        description: cause instanceof Error ? cause.message : "Try again.",
        tone: "warning",
      });
    } finally {
      setBusy(null);
    }
  }

  async function moveBlockTo(id: string, date: string): Promise<boolean> {
    const item = metaMap[id];
    if (!item) return false;
    try {
      if (item.block.state === "done") {
        push({
          title: "This block is done",
          description: "Reopen it before you move it.",
          tone: "warning",
        });
        return false;
      }
      if (item.block.date < data.today) {
        await restorePlanBlock(id, date);
        push({
          title: "Missed block restored",
          description: "Nothing was deleted. Its due dates never changed.",
          tone: "success",
        });
      } else {
        const result = await movePlanBlock(id, date, { spread: data.spread });
        if (!result.ok) {
          push({
            title: "The block did not move",
            description: result.reason,
            tone: "warning",
          });
          return false;
        }
        push({
          title: "Block moved",
          description: "The plan changed. No card due date changed.",
          tone: "success",
        });
      }
      reload();
      return true;
    } catch (cause) {
      push({
        title: "The block did not move",
        description: cause instanceof Error ? cause.message : "Try again.",
        tone: "warning",
      });
      return false;
    }
  }

  async function toggleDone(id: string, done: boolean) {
    try {
      await setPlanBlockState(id, done ? "done" : "planned");
      push({
        title: done ? "Block marked done" : "Block reopened",
        description: done
          ? "It now counts toward plan adherence."
          : "It is back on the week.",
        tone: "success",
      });
      reload();
    } catch {
      push({ title: "The block was not changed", tone: "warning" });
    }
  }

  async function restoreTo(id: string, date: string) {
    try {
      await restorePlanBlock(id, date);
      push({
        title: "Block restored",
        description: "Nothing was deleted. Due dates stay with the scheduler.",
        tone: "success",
      });
      reload();
    } catch {
      push({ title: "The block was not restored", tone: "warning" });
    }
  }

  async function toBacklog(id: string) {
    try {
      await sendBlockToBacklog(id);
      push({
        title: "Moved to the backlog",
        description: "Nothing was deleted. Restore it to any day.",
        tone: "info",
      });
      reload();
    } catch {
      push({ title: "The block was not moved", tone: "warning" });
    }
  }

  async function removeBlock(id: string) {
    try {
      await dropPlanBlock(id);
      setBlockId(null);
      push({
        title: "Block dropped",
        description: "The plan changed. No study record changed.",
        tone: "info",
      });
      reload();
    } catch {
      push({ title: "The block was not dropped", tone: "warning" });
    }
  }

  async function confirmDrop() {
    if (!droppingId) return;
    setDialogBusy(true);
    await removeBlock(droppingId);
    setDroppingId(null);
    setDialogBusy(false);
  }

  async function removeExam() {
    if (!removingExam) return;
    setDialogBusy(true);
    try {
      await deleteExam(removingExam.id);
      push({
        title: "Exam removed",
        description: "Its countdown is gone from Plan and Today.",
        tone: "info",
      });
      setRemovingExam(null);
      reload();
    } catch (cause) {
      push({
        title: "The exam was not removed",
        description: cause instanceof Error ? cause.message : "Try again.",
        tone: "warning",
      });
    } finally {
      setDialogBusy(false);
    }
  }

  return (
    <PageFrame wide>
      <div className="mot-fade-in flex flex-col gap-6">
        <header className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-medium tracking-eyebrow text-primary uppercase">
              Plan
            </p>
            <h1 className="mt-2 font-heading text-3xl font-semibold tracking-[-0.03em] text-balance sm:text-4xl">
              The weeks before the exam.
            </h1>
            <p className="mt-3 text-sm leading-6 text-muted-foreground">
              A proposal from your due cards, your exam dates and the topics you
              have touched least. Change it freely — the scheduler still owns
              every due date.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              aria-label="Length of a study day"
              className="flex items-center rounded-lg border border-border/70 bg-card/40 p-0.5"
              role="group"
            >
              <Button
                aria-label="Make the day fifteen minutes shorter"
                className="min-h-11 min-w-11"
                disabled={Boolean(busy) || data.settings.dailyGoal <= 15}
                onClick={() => void changeGoal(-15)}
                size="icon-sm"
                variant="ghost"
              >
                <Minus aria-hidden="true" />
              </Button>
              <span
                aria-live="polite"
                className="min-w-16 text-center font-mono text-xs tabular-nums"
              >
                {data.settings.dailyGoal} min
              </span>
              <Button
                aria-label="Make the day fifteen minutes longer"
                className="min-h-11 min-w-11"
                disabled={Boolean(busy) || data.settings.dailyGoal >= 480}
                onClick={() => void changeGoal(15)}
                size="icon-sm"
                variant="ghost"
              >
                <Plus aria-hidden="true" />
              </Button>
            </div>

            <Button
              className="min-h-11"
              disabled={Boolean(busy) || data.courses.length === 0}
              loading={busy === "propose"}
              onClick={requestProposal}
            >
              <CalendarRange aria-hidden="true" />
              Propose my week
            </Button>
            <Button
              className="min-h-11"
              disabled={data.courses.length === 0}
              onClick={() => setExamOpen(true)}
              variant="outline"
            >
              <CalendarDays aria-hidden="true" />
              Add exam
            </Button>
          </div>
        </header>

        {data.today && data.courses.length > 0 ? (
          <dl className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-border/70 bg-border/60 sm:grid-cols-4">
            <Stat
              accent={Boolean(nearestExam && nearestExam.daysLeft < 14)}
              detail={nearestExam?.courseTitle ?? "No exam yet"}
              label="Next exam"
              value={nearestExam ? `${nearestExam.daysLeft} d` : "—"}
            />
            <Stat
              accent={data.dueCount > 0}
              detail={data.dueCount > 0 ? "Review comes first" : "Nothing due"}
              label="Due today"
              value={data.dueCount}
            />
            <Stat
              detail={`${weekBlocks.filter((block) => block.state !== "skipped").length} blocks`}
              label="Planned, 7 days"
              value={formatMinutes(weekPlanned)}
            />
            <Stat
              detail={fit ? `${fit.requiredPerDay} min a day needed` : "Add an exam"}
              label="Fit"
              value={fit ? VERDICT_LABEL[fit.verdict] : "—"}
            />
          </dl>
        ) : null}

        {loading && !data.today ? (
          <SkeletonGrid />
        ) : error ? (
          <ErrorPanel message={error.message} onRetry={reload} />
        ) : data.courses.length === 0 ? (
          <NoCourses onOpenExam={() => setExamOpen(true)} />
        ) : (
          <div className="grid items-start gap-5 xl:grid-cols-12">
            <div className="order-2 min-w-0 xl:order-none xl:col-span-7">
              <FitPanel
                exam={nearestExam}
                fit={fit}
                lastStudyDate={data.lastStudyDate}
                onAddExam={() => setExamOpen(true)}
                today={data.today}
              />
            </div>

            <aside className="order-1 min-w-0 xl:order-none xl:col-span-5">
              <ExamsPanel
                exams={data.exams}
                onAdd={() => setExamOpen(true)}
                onRemove={setRemovingExam}
              />
            </aside>

            <div className="order-3 min-w-0 xl:order-none xl:col-span-12">
              <WeekGrid
                days={week}
                meta={metaMap}
                onDropBlock={(id, date) => void moveBlockTo(id, date)}
                onOpenBlock={setBlockId}
                onPropose={requestProposal}
                onToggleDone={(id, done) => void toggleDone(id, done)}
                spread={data.spread}
                today={data.today}
              />
            </div>

            <div className="order-4 min-w-0 xl:order-none xl:col-span-8">
              <ForecastBlock days={forecast} goal={data.settings.dailyGoal} />
            </div>

            <aside className="order-5 flex min-w-0 flex-col gap-5 xl:order-none xl:col-span-4">
              <SpreadPanel
                busy={Boolean(busy)}
                onChange={(next) => void changeSpread(next)}
                spread={data.spread}
              />
              <AiSuggestions
                candidates={suggestionCandidates}
                exam={
                  nearestExam
                    ? {
                        courseTitle: nearestExam.courseTitle,
                        date: nearestExam.date,
                        daysLeft: nearestExam.daysLeft,
                      }
                    : null
                }
              />
              <BacklogPanel
                backlog={backlog}
                onDrop={setDroppingId}
                onOpen={setBlockId}
                onRestore={(id) => void restoreTo(id, data.today)}
                onToBacklog={(id) => void toBacklog(id)}
                overdue={overdue}
              />
              <div className="rounded-xl border border-border/70 bg-card/40 p-4">
                <p className="text-2xs leading-4 text-muted-foreground">
                  <span className="text-foreground">Plan proposes.</span> The
                  scheduler decides when a card is due. Moving a block never
                  changes a schedule.
                </p>
                <div className="mt-3 flex gap-2">
                  <Link
                    className={cn(
                      buttonVariants({ size: "sm", variant: "outline" }),
                      "min-h-11 flex-1",
                    )}
                    href="/courses"
                  >
                    Courses
                  </Link>
                  <Link
                    className={cn(
                      buttonVariants({ size: "sm", variant: "outline" }),
                      "min-h-11 flex-1",
                    )}
                    href="/exams"
                  >
                    Exams
                  </Link>
                  <Link
                    className={cn(
                      buttonVariants({ size: "sm", variant: "outline" }),
                      "min-h-11 flex-1",
                    )}
                    href="/insights"
                  >
                    Insights
                  </Link>
                </div>
              </div>
            </aside>
          </div>
        )}
      </div>

      {examOpen ? (
        <Suspense fallback={null}>
          <ExamDialog
            courses={data.courses}
            onOpenChange={setExamOpen}
            onSaved={reload}
            open
            today={data.today}
          />
        </Suspense>
      ) : null}

      {confirmPropose ? (
        <Suspense fallback={null}>
          <ConfirmDialog
            busy={busy === "propose"}
            confirmLabel="Replace the week"
            description={`${plannedCount} proposed ${plannedCount === 1 ? "block" : "blocks"} will be replaced. Done blocks and their records stay.`}
            onConfirm={() => {
              setConfirmPropose(false);
              void runProposal(data.settings.dailyGoal);
            }}
            onOpenChange={setConfirmPropose}
            open
            title="Replace the proposed week?"
          />
        </Suspense>
      ) : null}

      {removingExam ? (
        <Suspense fallback={null}>
          <ConfirmDialog
            busy={dialogBusy}
            confirmLabel="Remove exam"
            description={`${removingExam.title} (${removingExam.courseTitle}) leaves the countdown. Its papers and attempts are not touched.`}
            destructive
            onConfirm={() => void removeExam()}
            onOpenChange={(next) => {
              if (!next) setRemovingExam(null);
            }}
            open
            title="Remove this exam?"
          />
        </Suspense>
      ) : null}

      {droppingId ? (
        <Suspense fallback={null}>
          <ConfirmDialog
            busy={dialogBusy}
            confirmLabel="Drop block"
            description="A dropped block leaves the plan and cannot be restored. Use the backlog to keep it."
            destructive
            onConfirm={() => void confirmDrop()}
            onOpenChange={(next) => {
              if (!next) setDroppingId(null);
            }}
            open
            title="Drop this block?"
          />
        </Suspense>
      ) : null}

      {selected ? (
        <Suspense fallback={null}>
          <BlockDialog
            key={selected.block.id}
            meta={selected}
            onBacklog={toBacklog}
            onClose={() => setBlockId(null)}
            onDelete={removeBlock}
            onMove={moveBlockTo}
            onToggleDone={toggleDone}
            open
            spread={data.spread}
            today={data.today}
          />
        </Suspense>
      ) : null}
    </PageFrame>
  );
}
