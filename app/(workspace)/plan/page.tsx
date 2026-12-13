import { CalendarDays } from "lucide-react";

import {
  PageFrame,
  PageHeader,
} from "@/app/(workspace)/_components/page-frame";

export const metadata = { title: "Plan" };

const BLOCKS = [
  {
    title: "Exams and countdown",
    body: "Every exam, its paper and the days left. Empty until you add an exam.",
  },
  {
    title: "Fit",
    body: "The exam date against your last study date, with the daily minutes the syllabus needs.",
  },
  {
    title: "Week grid",
    body: "Seven columns. Blocks move between days; due dates never change.",
  },
  {
    title: "14-day forecast",
    body: "Planned minutes, minutes of review due, and suggested topics for each day.",
  },
] as const;

export default function PlanPage() {
  return (
    <PageFrame>
      <PageHeader
        area="Plan"
        title="Plan"
        description="Four blocks that answer one question: does the rest of the syllabus fit before the exam?"
      />

      <div className="grid gap-4 sm:grid-cols-2">
        {BLOCKS.map(({ title, body }) => (
          <section
            className="rounded-xl border border-border/70 bg-card/40 p-5"
            key={title}
          >
            <div className="flex items-center gap-2 text-muted-foreground">
              <CalendarDays aria-hidden="true" className="size-4" />
              <h2 className="text-sm font-medium text-foreground">{title}</h2>
            </div>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">
              {body}
            </p>
            <p className="mt-4 border-t border-border/60 pt-3 text-2xs text-muted-foreground/80">
              No data yet
            </p>
          </section>
        ))}
      </div>

      <p className="text-xs leading-5 text-muted-foreground">
        Plan proposes; the scheduler still decides when a card is due. Moving a
        block here never changes a due date. <span className="text-foreground/70">[15.5]</span>
      </p>
    </PageFrame>
  );
}
