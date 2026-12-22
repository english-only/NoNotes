"use client";

import { formatInterval, RATING_LABELS } from "@/lib/fsrs/manan-scheduler";
import type { ReviewRating } from "@/lib/database/manan/schema";
import { cn } from "@/utils/cn";

const ORDER: ReviewRating[] = [1, 2, 3, 4];

const SURFACE: Record<ReviewRating, string> = {
  1: "border-destructive/30 bg-card/70 text-destructive hover:border-destructive/50 hover:bg-destructive/10",
  2: "border-warning/30 bg-card/70 text-warning hover:border-warning/50 hover:bg-warning/10",
  3: "border-primary bg-primary text-primary-foreground hover:bg-primary/90",
  4: "border-success/30 bg-card/70 text-success hover:border-success/50 hover:bg-success/10",
};

/**
 * The four FSRS grades with their real intervals. The interval is the promise
 * the scheduler makes; showing it is why the learner can trust a rating.
 */
export function RatingRow({
  intervals,
  disabled,
  onRate,
}: {
  intervals: Record<ReviewRating, number>;
  disabled: boolean;
  onRate: (rating: ReviewRating) => void;
}) {
  return (
    <div
      aria-label="Rate your recall"
      className="grid grid-cols-2 gap-2 sm:grid-cols-4"
      role="group"
    >
      {ORDER.map((rating) => (
        <button
          aria-label={`${RATING_LABELS[rating]}, next review in ${formatInterval(
            intervals[rating],
          )}. Key ${rating}`}
          className={cn(
            "group flex min-h-16 flex-col items-start justify-between gap-1 rounded-xl border px-3 py-2.5 text-left transition-[color,background-color,border-color,transform] duration-(--motion-micro)",
            "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none",
            "active:translate-y-px disabled:pointer-events-none disabled:opacity-50",
            SURFACE[rating],
          )}
          disabled={disabled}
          key={rating}
          onClick={() => onRate(rating)}
          type="button"
        >
          <span className="flex w-full items-center justify-between gap-2">
            <span className="text-sm font-medium">{RATING_LABELS[rating]}</span>
            <kbd
              aria-hidden="true"
              className={cn(
                "rounded border px-1 font-mono text-2xs tabular-nums",
                rating === 3
                  ? "border-primary-foreground/30 text-primary-foreground/80"
                  : "border-border/80 bg-background/60 text-muted-foreground",
              )}
            >
              {rating}
            </kbd>
          </span>
          <span
            className={cn(
              "font-mono text-2xs tabular-nums",
              rating === 3 ? "text-primary-foreground/80" : "opacity-80",
            )}
          >
            {formatInterval(intervals[rating])}
          </span>
        </button>
      ))}
    </div>
  );
}
