"use client";

import { ERROR_KIND_BY_KIND, ERROR_KIND_META } from "@/features/practice/services/errors";
import { summariseErrorMix } from "./session-model";
import type { Answer } from "@/lib/database/manan/schema";
import { cn } from "@/utils/cn";
import { Panel, PanelHeader } from "./ui";

/** The error mix: six kinds, a share each, or an honest "not enough data". */
export function ErrorMixPanel({ answers }: { answers: Answer[] }) {
  const mix = summariseErrorMix(answers);

  return (
    <Panel>
      <PanelHeader
        detail="Share of every tagged answer"
        title="Error mix"
        action={
          <span className="font-mono text-2xs text-muted-foreground tabular-nums">
            {mix.total} tags
          </span>
        }
      />
      {!mix.enoughData ? (
        <div className="px-5 py-6">
          <p className="text-sm text-foreground">Not enough data yet.</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">
            Tag at least five answers to see a mix you can trust. Every answer can carry more than
            one tag.
          </p>
          <div aria-hidden="true" className="mt-4 space-y-2">
            {ERROR_KIND_META.map((meta, index) => (
              <div className="flex items-center gap-2" key={meta.kind}>
                <span className="w-20 text-2xs text-muted-foreground">{meta.short}</span>
                <span className="h-1.5 flex-1 overflow-hidden rounded-full bg-border/50">
                  <span
                    className="block h-full rounded-full bg-muted-foreground/25"
                    style={{ width: `${12 + index * 4}%` }}
                  />
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : (
        <ul className="space-y-3 px-5 py-4">
          {mix.entries.map((entry) => {
            const meta = ERROR_KIND_BY_KIND[entry.kind];
            return (
              <li key={entry.kind}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-xs text-foreground">{meta.label}</span>
                  <span className="font-mono text-2xs text-muted-foreground tabular-nums">
                    {entry.count} · {entry.share}%
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-border/50">
                  <div
                    className={cn(
                      "h-full rounded-full",
                      entry.kind === mix.entries[0].kind ? "bg-saffron" : "bg-primary/60",
                    )}
                    style={{ width: `${entry.share}%` }}
                  />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </Panel>
  );
}
