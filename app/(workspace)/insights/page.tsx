import { TrendingUp } from "lucide-react";

import {
  PageFrame,
  PageHeader,
} from "@/app/(workspace)/_components/page-frame";

export const metadata = { title: "Insights" };

/** The closed list from SPEC [16.1]. A metric is never added without a decision. */
const METRICS = [
  "Time studied",
  "Cards reviewed",
  "Retention",
  "Questions answered",
  "Mean mark",
  "Mark trend",
  "Revision coverage",
  "Syllabus completion",
  "Error mix",
  "Error trend",
  "Study streak",
  "Plan adherence",
  "Exam readiness",
] as const;

export default function InsightsPage() {
  return (
    <PageFrame>
      <PageHeader
        area="Insights"
        title="Insights"
        description="Thirteen metrics, a closed list. Each one states its window and its denominator."
      />

      <section
        aria-labelledby="metrics"
        className="rounded-xl border border-border/70 bg-card/40"
      >
        <div className="flex items-center gap-2 border-b border-border/60 px-5 py-3">
          <TrendingUp aria-hidden="true" className="size-4 text-muted-foreground" />
          <h2 className="text-sm font-medium" id="metrics">
            Metrics
          </h2>
          <span className="ml-auto text-2xs text-muted-foreground">
            Read-only
          </span>
        </div>
        <ul className="divide-y divide-border/60">
          {METRICS.map((metric, index) => (
            <li
              className="flex items-center gap-3 px-5 py-2.5 text-sm"
              key={metric}
            >
              <span className="w-6 font-mono text-2xs text-muted-foreground tabular-nums">
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0 flex-1">{metric}</span>
              <span className="rounded-full border border-border/70 px-2 py-0.5 text-2xs text-muted-foreground">
                not enough data yet
              </span>
            </li>
          ))}
        </ul>
      </section>

      <p className="text-xs leading-5 text-muted-foreground">
        Below five data points a metric says “not enough data yet” instead of
        drawing a line. Charts are hand-built SVG, never a chart library.{" "}
        <span className="text-foreground/70">[16.5]</span>
      </p>
    </PageFrame>
  );
}
