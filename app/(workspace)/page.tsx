import {
  ArrowRight,
  BookOpen,
  Clock,
  FileText,
  NotebookPen,
  PencilLine,
} from "lucide-react";

import { PageFrame, SampleBadge } from "@/app/(workspace)/_components/page-frame";
import { cn } from "@/lib/utils";

export const metadata = { title: "Today" };

/** Static examples only. No scheduler, no records, no AI in this build round. */
const BLOCKS = [
  { title: "Review", detail: "Cards due today", minutes: "18 min", icon: NotebookPen },
  { title: "Practice", detail: "Weakest error kind", minutes: "25 min", icon: PencilLine },
  { title: "Study a topic", detail: "Least revision coverage", minutes: "30 min", icon: BookOpen },
  { title: "Paper", detail: "Under exam conditions", minutes: "45 min", icon: FileText },
] as const;

const TABS = ["Note", "Sources", "Questions", "Syllabus"] as const;

export default function TodayPage() {
  return (
    <PageFrame wide>
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium tracking-eyebrow text-primary uppercase">
            Today
          </p>
          <h1 className="mt-2 font-heading text-2xl font-semibold tracking-[-0.03em] sm:text-3xl">
            One day, one plan, one page of notes.
          </h1>
        </div>
        <SampleBadge />
      </header>

      <p
        className="rounded-lg border border-saffron/30 bg-saffron/5 px-4 py-3 text-sm leading-6 text-foreground/85"
        role="note"
      >
        This is the shape of the workspace, not your data. The numbers below are
        examples. The scheduler, notes and marking arrive in the next build
        round.
      </p>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] lg:items-start">
        {/* Left pane — the day */}
        <section aria-labelledby="today-day" className="flex flex-col gap-4">
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="today-day" className="font-heading text-base font-medium">
              The day
            </h2>
            <span className="text-2xs text-muted-foreground">
              Goal 90 min · 0 min studied
            </span>
          </div>

          <div className="rounded-xl border border-border/70 bg-card/40 p-5">
            <p className="text-sm leading-6 text-foreground/85">
              A 90-minute day fits one review block and one study block. Two
              papers are due before the next exam.
            </p>
            <p className="mt-2 text-xs text-muted-foreground">
              Shorter and longer controls arrive with the scheduler.
            </p>
          </div>

          <div className="rounded-xl border border-primary/30 bg-primary/[0.04] p-5">
            <p className="text-xs font-medium tracking-caps text-primary uppercase">
              Next action
            </p>
            <p className="mt-2 font-heading text-lg font-semibold tracking-[-0.02em]">
              Revise the topic you last studied.
            </p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              Chosen because its revision coverage is the lowest in the course.
            </p>
            <span
              aria-disabled="true"
              className="mt-4 inline-flex items-center gap-1.5 text-sm font-medium text-primary/70"
            >
              Start review
              <ArrowRight aria-hidden="true" className="size-4" />
            </span>
          </div>

          <div className="rounded-xl border border-border/70 bg-card/40">
            <div className="border-b border-border/60 px-5 py-3">
              <h3 className="text-sm font-medium">Today&rsquo;s blocks</h3>
            </div>
            <ul className="divide-y divide-border/60">
              {BLOCKS.map(({ title, detail, minutes, icon: Icon }) => (
                <li
                  className="flex items-center gap-3 px-5 py-3.5"
                  key={title}
                >
                  <span className="flex size-8 items-center justify-center rounded-lg border border-border/60 bg-card text-muted-foreground">
                    <Icon aria-hidden="true" className="size-4" />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium">{title}</span>
                    <span className="block text-xs text-muted-foreground">
                      {detail}
                    </span>
                  </span>
                  <span className="inline-flex items-center gap-1 font-mono text-xs text-muted-foreground tabular-nums">
                    <Clock aria-hidden="true" className="size-3.5" />
                    {minutes}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          <dl className="grid grid-cols-3 gap-3">
            {[
              ["Minutes", "—"],
              ["Cards", "—"],
              ["Questions", "—"],
            ].map(([label, value]) => (
              <div
                className="rounded-lg border border-border/60 bg-card/30 px-3 py-2.5"
                key={label}
              >
                <dt className="text-2xs text-muted-foreground">{label}</dt>
                <dd className="mt-0.5 font-heading text-lg font-semibold tabular-nums">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {/* Right pane — the material */}
        <section
          aria-labelledby="today-material"
          className="flex min-w-0 flex-col gap-4"
        >
          <div className="flex items-baseline justify-between gap-3">
            <h2 id="today-material" className="font-heading text-base font-medium">
              The material
            </h2>
            <span className="text-2xs text-muted-foreground">
              Editor arrives next round
            </span>
          </div>

          <article className="overflow-hidden rounded-xl border border-border/70 bg-card/40">
            <div className="flex items-center justify-between gap-3 border-b border-border/60 px-5 py-3">
              <div>
                <p className="text-2xs text-muted-foreground">Current topic</p>
                <h3 className="mt-0.5 font-heading text-base font-medium">
                  Belonging — the concept of identity
                </h3>
              </div>
              <SampleBadge />
            </div>

            <div
              aria-label="Material tabs, static preview"
              className="flex gap-1 border-b border-border/60 px-3 py-2"
              role="group"
            >
              {TABS.map((tab, index) => (
                <span
                  aria-current={index === 0 ? "page" : undefined}
                  className={cn(
                    "rounded-md px-2.5 py-1 text-xs font-medium",
                    index === 0
                      ? "bg-primary/10 text-primary"
                      : "text-muted-foreground"
                  )}
                  key={tab}
                >
                  {tab}
                </span>
              ))}
            </div>

            <div className="px-5 py-6 sm:px-7">
              <p className="text-xs text-muted-foreground">
                Sample note · not saved anywhere
              </p>
              <h4 className="mt-3 font-heading text-lg font-semibold tracking-[-0.02em]">
                How belonging is built
              </h4>
              <p className="mt-2 text-sm leading-7 text-foreground/85">
                Belonging comes from repeated, shared practice: a place, a
                language, a ritual. The text sets the individual against the
                group, then lets the group explain the individual&rsquo;s choices.
              </p>
              <p className="mt-3 text-sm leading-7 text-foreground/85">
                Note the verbs the composer uses for exclusion. They are doing
                the argument&rsquo;s work, not the adjectives.
              </p>
              <div className="mt-4 border-l-2 border-saffron/60 pl-3 text-sm leading-6 text-muted-foreground">
                Mark this paragraph when revision starts. It is the example the
                paper is likely to ask about.
              </div>
            </div>
          </article>

          <p className="text-xs leading-5 text-muted-foreground">
            With no topic open, this pane shows your most recent note, or the
            course you touched last. <span className="text-foreground/70">[8.8]</span>
          </p>
        </section>
      </div>
    </PageFrame>
  );
}
