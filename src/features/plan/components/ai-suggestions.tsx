"use client";

import Link from "next/link";
import { Lightbulb } from "lucide-react";

import { buttonVariants } from "@/components/ui/button";
import type { SuggestionCandidate } from "@/features/plan/services/ai-suggestions";
import { cn } from "@/utils/cn";

/**
 * The AI surface on Plan; it proposes text, never a due date.
 *
 * Plan suggestions are a cross-feature action and run only on hosted credits
 * (SPEC §14.5, §14.7). A BYO key does not unlock this path, so the panel states
 * that honestly instead of offering a control that would fail. Plan still works
 * without either.
 */
export function AiSuggestions({
  candidates,
  exam,
}: {
  candidates: SuggestionCandidate[];
  exam: { courseTitle: string; date: string; daysLeft: number } | null;
}) {
  const hasCandidates = candidates.length > 0;
  const examLine = exam
    ? `Nearest exam: ${exam.courseTitle} on ${exam.date} (${exam.daysLeft} days away).`
    : "No exam date is set.";

  return (
    <section className="rounded-xl border border-border/70 bg-card/40 px-5 py-4">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-sm font-medium">Topic suggestions</h2>
        <span className="inline-flex items-center gap-1 text-2xs tracking-eyebrow text-muted-foreground uppercase">
          <Lightbulb aria-hidden="true" className="size-3" />
          Hosted
        </span>
      </div>
      <p className="mt-1 text-xs leading-5 text-muted-foreground">
        Three topics from your own list, chosen to use the next free block. This
        never moves a due date.
      </p>

      <div className="mt-3 rounded-lg border border-border/70 bg-surface-2/60 px-3 py-3 text-xs leading-5 text-muted-foreground">
        <p className="font-medium text-foreground">
          Topic suggestions need hosted credits.
        </p>
        <p className="mt-1">
          BYO keys cover only basic chat/explain and single-item marking. Plan
          suggestions are a cross-feature action, so they run through hosted
          credits instead. Plan still works without AI.
        </p>
        <p className="mt-2 text-2xs">
          {hasCandidates ? examLine : "Add a topic first, then hosted credits can suggest one."}
        </p>
        <div className="mt-3 flex flex-wrap gap-2">
          <Link
            className={cn(buttonVariants({ variant: "outline", size: "sm" }), "min-h-11")}
            href="/billing"
          >
            View hosted credits
          </Link>
          <Link
            className={cn(buttonVariants({ variant: "ghost", size: "sm" }), "min-h-11")}
            href="/settings#ai"
          >
            AI settings
          </Link>
        </div>
      </div>
    </section>
  );
}
