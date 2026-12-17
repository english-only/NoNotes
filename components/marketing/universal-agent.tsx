import { MessageSquareQuote } from "lucide-react";

import { Section, SectionIntro } from "@/components/marketing/section";

const CAPABILITIES = [
  {
    term: "Reads your library",
    detail:
      "Uses the notes, sources and course you are in, so an answer points back to your own material.",
  },
  {
    term: "Builds notes and cards",
    detail:
      "Drafts notes from your sources and turns them into review cards you can edit before saving.",
  },
  {
    term: "Creates and marks practice",
    detail:
      "Writes questions for a topic, then marks your answer against a rubric with quotes from your work and one next step.",
  },
  {
    term: "Plans the week",
    detail:
      "Fits review, practice and past papers around your exam dates and the time you actually have.",
  },
  {
    term: "Explains a topic",
    detail:
      "Works from your cohort's syllabus document and your course, not a generic study tip.",
  },
  {
    term: "Shows the next action",
    detail:
      "Today opens with one thing worth doing now, not a dashboard of guilt.",
  },
];

export function UniversalAgent() {
  return (
    <Section labelledBy="agent-heading" tone="indigo">
      <div className="grid gap-10 lg:grid-cols-[1fr_0.95fr] lg:items-start lg:gap-14">
        <div className="min-w-0">
          <SectionIntro
            dark
            id="agent-heading"
            lede="The agent is not a separate tab. It sits beside every surface and works across courses, notes, cards, practice, papers, marking and your plan."
            title="One agent across the whole workspace."
          />

          <dl className="mt-8 grid gap-x-8 gap-y-5 sm:grid-cols-2">
            {CAPABILITIES.map((item) => (
              <div key={item.term}>
                <dt className="font-medium text-paper">{item.term}</dt>
                <dd className="mt-1 text-base leading-7 text-accent">
                  {item.detail}
                </dd>
              </div>
            ))}
          </dl>

          <p className="mt-8 max-w-xl text-base leading-7 text-accent">
            The agent does not answer a question you can already solve. It asks
            what you would try next, then checks your attempt. Before it runs
            anything you see an estimate, and after it finishes you get a
            receipt.
          </p>
        </div>

        <figure className="min-w-0">
          <div className="mk-shadow-float rounded-2xl border border-border bg-card p-4 text-ink sm:p-5">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <MessageSquareQuote
                aria-hidden="true"
                className="size-4 text-primary"
              />
              <p className="text-sm font-semibold text-ink">Agent</p>
              <span className="ml-auto rounded-md border border-border bg-background px-2 py-0.5 text-xs text-ink-soft">
                Biology · Module 2
              </span>
            </div>

            <div className="mt-4 space-y-3">
              <div className="ml-0 rounded-xl bg-accent px-3.5 py-3 text-sm leading-6 text-ink sm:ml-8">
                <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  You
                </span>
                What should I do tonight? I have 14 cards due and a six-mark
                question half done.
              </div>
              <div className="mr-0 rounded-xl border border-border bg-background px-3.5 py-3 text-sm leading-6 text-ink sm:mr-4">
                <span className="mb-1 block text-xs font-semibold tracking-wide text-muted-foreground uppercase">
                  Manan agent
                </span>
                Finish the exchange surfaces question while it is fresh. I can
                mark your draft in 12 minutes, then review the cards. Estimated
                4 credits.
              </div>
            </div>

            <div className="mt-4 flex items-center justify-between gap-3 rounded-xl border border-border bg-background px-3.5 py-3">
              <span className="text-sm text-muted-foreground">
                Ask about your notes, or ask what to do next
              </span>
              <span
                aria-hidden="true"
                className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground"
              >
                <svg
                  fill="none"
                  height="16"
                  stroke="currentColor"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth="1.5"
                  viewBox="0 0 16 16"
                  width="16"
                >
                  <path d="M8 13V3" />
                  <path d="M4 7l4-4 4 4" />
                </svg>
              </span>
            </div>

            <p className="mk-num mt-3 text-xs text-muted-foreground">
              Pre-action estimate shown before every run. No surprise spend.
            </p>
          </div>
          <figcaption className="mt-3 text-sm leading-6 text-accent">
            Agent preview: one clear next action, with its cost shown first.
          </figcaption>
        </figure>
      </div>
    </Section>
  );
}
