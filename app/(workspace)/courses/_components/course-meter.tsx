import { cn } from "@/lib/utils";
import type { PercentSummary } from "@/lib/domain/coverage";

/**
 * A thin coverage meter. The number is always printed in mono beside the bar:
 * the bar is a second channel, never the only one (WCAG 1.4.1).
 */
export function CoverageMeter({
  label,
  summary,
  className,
  tone = "primary",
}: {
  label: string;
  summary: PercentSummary;
  className?: string;
  tone?: "primary" | "accent";
}) {
  return (
    <div className={cn("min-w-0", className)}>
      <div className="flex items-baseline justify-between gap-2">
        <span className="text-2xs text-muted-foreground">{label}</span>
        <span className="font-mono text-xs tabular-nums text-foreground">
          {summary.percent}%
        </span>
      </div>
      <div
        aria-hidden="true"
        className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-border/70"
      >
        <div
          className={cn(
            "h-full rounded-full transition-[width] duration-(--motion-medium) ease-(--motion-ease-out)",
            tone === "primary" ? "bg-primary" : "bg-saffron",
          )}
          style={{ width: `${Math.max(summary.percent, summary.total > 0 ? 2 : 0)}%` }}
        />
      </div>
      <p className="mt-1 font-mono text-2xs tabular-nums text-muted-foreground">
        {summary.covered} of {summary.total}
      </p>
    </div>
  );
}

export function MeterRow({
  revision,
  completion,
}: {
  revision: PercentSummary;
  completion: PercentSummary;
}) {
  return (
    <div className="grid grid-cols-2 gap-5">
      <CoverageMeter label="Revision coverage" summary={revision} />
      <CoverageMeter label="Syllabus" summary={completion} tone="accent" />
    </div>
  );
}
