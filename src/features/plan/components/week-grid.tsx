"use client";

import { useState, type DragEvent } from "react";
import { ArrowRight, CalendarDays, Check } from "lucide-react";

import { Button } from "@/components/ui/button";
import { parseDateKey, weekdayShort } from "@/utils/dates";
import type { ForecastDay } from "@/features/plan/services/forecast";
import { cn } from "@/utils/cn";

import type { BlockMeta } from "./block-meta";
import { EmptyLine, KIND_LABEL, KindIcon, Section } from "./plan-ui";

function PlanCard({
  meta,
  dayLabel,
  today,
  dragging,
  onOpen,
  onToggleDone,
  onDragStart,
  onDragEnd,
}: {
  meta: BlockMeta;
  dayLabel: string;
  today: string;
  dragging: boolean;
  onOpen: () => void;
  onToggleDone: (done: boolean) => void;
  onDragStart: (event: DragEvent<HTMLDivElement>) => void;
  onDragEnd: () => void;
}) {
  const { block } = meta;
  const isDone = block.state === "done";
  const isSkipped = block.state === "skipped";
  const isOverdue = block.state === "planned" && block.date < today;

  return (
    <div
      className={cn(
        "group relative rounded-lg border bg-background/70 transition-[border-color,background-color,opacity,transform] duration-(--motion-micro) hover:-translate-y-0.5",
        block.kind === "review" && "border-primary/30",
        block.kind === "paper" && "border-warning/35",
        block.kind === "study" && "border-border/80",
        block.kind === "practice" && "border-border/80",
        isDone && "border-success/30 bg-success/[0.04]",
        isSkipped && "border-dashed border-border bg-transparent",
        isOverdue && "border-warning/50",
        dragging && "opacity-40",
      )}
      draggable={!isDone && !isSkipped}
      onDragEnd={onDragEnd}
      onDragStart={onDragStart}
    >
      <button
        aria-label={`Open ${meta.title} on ${dayLabel}`}
        className="w-full p-2.5 pr-7 text-left"
        data-plan-block={block.id}
        onClick={onOpen}
        type="button"
      >
        <span className="flex items-center gap-1.5 text-2xs text-muted-foreground">
          <KindIcon kind={block.kind} />
          <span>{KIND_LABEL[block.kind]}</span>
          <span className="ml-auto pr-1 font-mono tabular-nums">{block.minutes}m</span>
        </span>
        <span
          className={cn(
            "mt-1 block text-xs leading-snug font-medium text-balance",
            isDone && "text-muted-foreground",
          )}
        >
          {meta.title}
        </span>
        <span className="mt-0.5 flex items-center gap-1 truncate text-2xs text-muted-foreground">
          {block.movedFrom ? (
            <ArrowRight aria-hidden="true" className="size-2.5 shrink-0" />
          ) : null}
          <span className="truncate">
            {isSkipped ? "Backlog" : meta.detail}
          </span>
        </span>
      </button>

      {!isSkipped ? (
        <button
          aria-label={isDone ? `Reopen ${meta.title}` : `Mark ${meta.title} done`}
          aria-pressed={isDone}
          className={cn(
            "absolute top-0.5 right-0.5 flex size-8 items-center justify-center rounded-full border transition-colors duration-(--motion-micro)",
            isDone
              ? "border-success/50 bg-success/15 text-success"
              : "border-border/70 text-muted-foreground/40 hover:border-success/50 hover:text-success",
          )}
          onClick={() => onToggleDone(!isDone)}
          type="button"
        >
          {isDone ? <Check aria-hidden="true" className="size-3" /> : null}
        </button>
      ) : null}
    </div>
  );
}

export function WeekGrid({
  days,
  meta,
  today,
  spread,
  onDropBlock,
  onOpenBlock,
  onToggleDone,
  onPropose,
}: {
  days: ForecastDay[];
  meta: Record<string, BlockMeta>;
  today: string;
  spread: number;
  onDropBlock: (blockId: string, date: string) => void;
  onOpenBlock: (blockId: string) => void;
  onToggleDone: (blockId: string, done: boolean) => void;
  onPropose: () => void;
}) {
  const [dragging, setDragging] = useState<string | null>(null);
  const [over, setOver] = useState<string | null>(null);
  const monthShort = new Intl.DateTimeFormat("en-AU", { month: "short" });
  const startMonth = days[0] ? parseDateKey(days[0].date).getMonth() : 0;
  // A backlogged block leaves its day; it is kept in the Backlog panel instead.
  const visible = (blocks: ForecastDay["blocks"]) =>
    blocks.filter((block) => block.state !== "skipped");
  const total = days.reduce((sum, day) => sum + visible(day.blocks).length, 0);

  return (
    <Section
      action={
        <span className="font-mono text-2xs text-muted-foreground tabular-nums">
          {total} {total === 1 ? "block" : "blocks"}
        </span>
      }
      description={`Seven days from today. Work may move up to ${spread} ${spread === 1 ? "day" : "days"}.`}
      step="03"
      title="The week"
    >
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
        {days.map((day) => {
          const date = parseDateKey(day.date);
          const isDropTarget = over === day.date;
          return (
            <div
              className={cn(
                "flex min-w-0 flex-col rounded-lg border border-transparent transition-[background-color,border-color] duration-(--motion-micro)",
                day.isToday && "border-saffron/50 bg-secondary/40",
                isDropTarget && "border-primary/40 bg-primary/[0.04]",
              )}
              key={day.date}
              onDragLeave={() => setOver((current) => (current === day.date ? null : current))}
              onDragOver={(event) => {
                event.preventDefault();
                event.dataTransfer.dropEffect = "move";
                setOver(day.date);
              }}
              onDrop={(event) => {
                event.preventDefault();
                const blockId = event.dataTransfer.getData("text/plain");
                setOver(null);
                setDragging(null);
                if (blockId) onDropBlock(blockId, day.date);
              }}
            >
              <div
                className={cn(
                  "flex items-baseline justify-between gap-2 border-b border-border/50 px-2 pt-2 pb-1.5",
                  day.isToday && "border-saffron/40",
                )}
              >
                <span className="text-2xs tracking-caps text-muted-foreground uppercase">
                  {day.isToday ? "Today" : weekdayShort(date)}
                </span>
                <span
                  className={cn(
                    "font-mono text-xs tabular-nums",
                    day.isToday ? "text-saffron-ink" : "text-muted-foreground",
                  )}
                >
                  {date.getDate()}
                  {date.getMonth() !== startMonth ? (
                    <span className="ml-0.5 text-2xs">
                      {monthShort.format(date)}
                    </span>
                  ) : null}
                </span>
              </div>

              <div className="flex min-h-24 flex-1 flex-col gap-1.5 p-1.5">
                {visible(day.blocks).length === 0 ? (
                  <p className="flex flex-1 items-center justify-center px-1 py-3 text-center text-2xs leading-4 text-muted-foreground/70">
                    {dragging ? "Drop a block here" : "Nothing planned"}
                  </p>
                ) : (
                  visible(day.blocks).map((block) => {
                    const item = meta[block.id];
                    if (!item) return null;
                    return (
                      <PlanCard
                        dayLabel={day.label}
                        dragging={dragging === block.id}
                        key={block.id}
                        meta={item}
                        onDragEnd={() => {
                          setDragging(null);
                          setOver(null);
                        }}
                        onDragStart={(event) => {
                          event.dataTransfer.setData("text/plain", block.id);
                          event.dataTransfer.effectAllowed = "move";
                          setDragging(block.id);
                        }}
                        onOpen={() => onOpenBlock(block.id)}
                        onToggleDone={(done) => onToggleDone(block.id, done)}
                        today={today}
                      />
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {total === 0 ? (
        <div className="mt-4">
          <EmptyLine
            action={
              <Button className="min-h-11" onClick={onPropose} size="sm" variant="outline">
                <CalendarDays aria-hidden="true" />
                Propose my week
              </Button>
            }
          >
            No blocks yet. A proposal uses your due cards, your exams and the
            least-covered topics. Nothing is written until you ask for it.
          </EmptyLine>
        </div>
      ) : (
        <p className="mt-3 border-t border-border/60 pt-3 text-2xs leading-4 text-muted-foreground">
          Drag a block to another day, or open it to move it without a mouse.
          The plan only proposes: moving a block never changes a due date.
        </p>
      )}
    </Section>
  );
}

