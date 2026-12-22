"use client";

import { RotateCcw, Trash2, Undo2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { formatShortDate, parseDateKey } from "@/utils/dates";

import type { BlockMeta } from "./block-meta";
import { KIND_LABEL, KindIcon, Section } from "./plan-ui";

function BacklogRow({
  item,
  withBacklogAction,
  onOpen,
  onRestore,
  onToBacklog,
  onDrop,
}: {
  item: BlockMeta;
  withBacklogAction: boolean;
  onOpen: () => void;
  onRestore: () => void;
  onToBacklog: () => void;
  onDrop: () => void;
}) {
  return (
    <li className="flex items-center gap-2 py-2">
      <button
        aria-label={`Open ${item.title}`}
        className="flex min-w-0 flex-1 items-center gap-2 text-left"
        onClick={onOpen}
        type="button"
      >
        <KindIcon className="shrink-0 text-muted-foreground" kind={item.block.kind} />
        <span className="min-w-0">
          <span className="block truncate text-xs font-medium">{item.title}</span>
          <span className="block truncate text-2xs text-muted-foreground">
            {KIND_LABEL[item.block.kind]} ·{" "}
            <span className="font-mono tabular-nums">
              {formatShortDate(parseDateKey(item.block.date))}
            </span>{" "}
            · {item.block.minutes} min
          </span>
        </span>
      </button>
      <div className="flex shrink-0 items-center gap-0.5">
        <Button
          aria-label={`Move ${item.title} to today`}
          onClick={onRestore}
          size="icon-xs"
          title="Move to today"
          variant="ghost"
        >
          <RotateCcw aria-hidden="true" />
        </Button>
        {withBacklogAction ? (
          <Button
            aria-label={`Send ${item.title} to the backlog`}
            onClick={onToBacklog}
            size="icon-xs"
            title="Move to backlog"
            variant="ghost"
          >
            <Undo2 aria-hidden="true" />
          </Button>
        ) : null}
        <Button
          aria-label={`Drop ${item.title}`}
          className="text-muted-foreground hover:text-destructive"
          onClick={onDrop}
          size="icon-xs"
          title="Drop the block"
          variant="ghost"
        >
          <Trash2 aria-hidden="true" />
        </Button>
      </div>
    </li>
  );
}

export function BacklogPanel({
  overdue,
  backlog,
  onOpen,
  onRestore,
  onToBacklog,
  onDrop,
}: {
  overdue: BlockMeta[];
  backlog: BlockMeta[];
  onOpen: (blockId: string) => void;
  onRestore: (blockId: string) => void;
  onToBacklog: (blockId: string) => void;
  onDrop: (blockId: string) => void;
}) {
  if (overdue.length === 0 && backlog.length === 0) return null;

  return (
    <Section
      description="Missed work and skipped blocks. Nothing is deleted unless you drop it."
      step="06"
      title="Backlog and missed days"
    >
      <div className="flex flex-col gap-4">
        {overdue.length > 0 ? (
          <div>
            <h3 className="text-2xs font-medium tracking-eyebrow text-warning uppercase">
              Missed days · {overdue.length}
            </h3>
            <ul className="mt-1 divide-y divide-border/50">
              {overdue.map((item) => (
                <BacklogRow
                  item={item}
                  key={item.block.id}
                  onDrop={() => onDrop(item.block.id)}
                  onOpen={() => onOpen(item.block.id)}
                  onRestore={() => onRestore(item.block.id)}
                  onToBacklog={() => onToBacklog(item.block.id)}
                  withBacklogAction
                />
              ))}
            </ul>
          </div>
        ) : null}

        {backlog.length > 0 ? (
          <div>
            <h3 className="text-2xs font-medium tracking-eyebrow text-muted-foreground uppercase">
              Backlog · {backlog.length}
            </h3>
            <ul className="mt-1 divide-y divide-border/50">
              {backlog.map((item) => (
                <BacklogRow
                  item={item}
                  key={item.block.id}
                  onDrop={() => onDrop(item.block.id)}
                  onOpen={() => onOpen(item.block.id)}
                  onRestore={() => onRestore(item.block.id)}
                  onToBacklog={() => onToBacklog(item.block.id)}
                  withBacklogAction={false}
                />
              ))}
            </ul>
          </div>
        ) : null}

      </div>
    </Section>
  );
}
