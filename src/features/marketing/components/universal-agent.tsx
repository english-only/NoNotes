"use client";

import { useEffect, useRef, useState } from "react";
import { Check, MessageSquareQuote, Play, RotateCcw, Sparkles, Square } from "lucide-react";

import { Section, SectionIntro } from "@/features/marketing/components/section";

type Capability = {
  id: string;
  term: string;
  detail: string;
  you: string;
  agent: string;
  cost: string;
  receipt: string;
};

const CAPABILITIES: Capability[] = [
  {
    id: "library",
    term: "Reads your library",
    detail: "Answers point back to the notes and sources you actually wrote.",
    you: "What did my own notes say about exchange surfaces?",
    agent:
      "Your Biology note says small cells exchange faster because the ratio of surface area to volume is large. You also wrote that a villus is folded for the same reason.",
    cost: "1 credit",
    receipt: "Read 1 note · cited 2 passages",
  },
  {
    id: "cards",
    term: "Builds notes and cards",
    detail: "Drafts from your sources, then turns them into cards you edit first.",
    you: "Turn that last paragraph into cards.",
    agent:
      "Three cards drafted: surface-area ratio, villus folding, and one counter-example. Nothing is saved until you approve the edit.",
    cost: "3 credits",
    receipt: "3 cards drafted · awaiting your save",
  },
  {
    id: "practice",
    term: "Creates and marks practice",
    detail: "Writes the question, then marks it against a rubric with your words quoted.",
    you: "Give me a six-mark question on the sign test and mark my answer.",
    agent:
      "Q4 scored 3 of 4. You stated the sign test, then abandoned it at the turning point. Next step: name the sign either side before evaluating.",
    cost: "5 credits",
    receipt: "Question written · 4 criteria marked",
  },
  {
    id: "plan",
    term: "Plans the week",
    detail: "Fits practice around your exam dates and the hours you really have.",
    you: "I have three hours this week and an exam in nine days.",
    agent:
      "Plan revised: 70 minutes of practice on weak topics, 50 minutes of review, 60 minutes held for the past paper. Your card dates stay unchanged.",
    cost: "2 credits",
    receipt: "Plan updated · 3 blocks moved",
  },
  {
    id: "explain",
    term: "Explains a topic",
    detail: "Works from your course and cohort's syllabus, not generic study tips.",
    you: "Explain why the gradient sign matters here.",
    agent:
      "Left of a maximum the derivative is positive, right of it negative. Your syllabus lists this under differentiation, so I used your worked example from Tuesday.",
    cost: "2 credits",
    receipt: "Cohort context · 1 note reused",
  },
  {
    id: "today",
    term: "Shows the next action",
    detail: "Today opens with one thing worth doing, not a wall of guilt.",
    you: "What should I do right now?",
    agent:
      "Finish the exchange surfaces answer while it is fresh — 12 minutes — then the 14 review cards. Estimated 4 credits, shown before anything runs.",
    cost: "4 credits",
    receipt: "One action · estimate shown first",
  },
];

export function UniversalAgent() {
  const [active, setActive] = useState(CAPABILITIES[0].id);
  const [runId, setRunId] = useState(0);
  const [balance, setBalance] = useState(1940);
  const [receipted, setReceipted] = useState(true);
  const [streaming, setStreaming] = useState(false);
  const outputRef = useRef<HTMLSpanElement>(null);
  const text = (CAPABILITIES.find((item) => item.id === active) ?? CAPABILITIES[0]).agent;
  const timer = useRef<number | null>(null);

  // Typing writes straight to the DOM node, so it never re-renders the panel
  // once per character. The full reply is in the HTML for readers without JS.
  useEffect(() => {
    if (runId === 0) return;
    const node = outputRef.current;
    if (!node) return;
    const reduced =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced) {
      node.textContent = text;
      return;
    }
    let index = 0;
    timer.current = window.setInterval(() => {
      index += 2;
      node.textContent = text.slice(0, index);
      if (index >= text.length) {
        if (timer.current) window.clearInterval(timer.current);
        timer.current = null;
        setStreaming(false);
        setReceipted(true);
      }
    }, 16);
    return () => {
      if (timer.current) window.clearInterval(timer.current);
      timer.current = null;
    };
  }, [runId, text]);

  // Reset the reply when the capability changes.
  useEffect(() => {
    if (outputRef.current) outputRef.current.textContent = text;
  }, [text]);

  const run = () => {
    setReceipted(false);
    setStreaming(true);
    setBalance((value) => value - (Number.parseInt(currentCost, 10) || 1));
    setRunId((id) => id + 1);
  };

  const currentCost = (CAPABILITIES.find((item) => item.id === active) ?? CAPABILITIES[0]).cost;
  const current = CAPABILITIES.find((item) => item.id === active) ?? CAPABILITIES[0];

  const stop = () => {
    if (timer.current) window.clearInterval(timer.current);
    timer.current = null;
    if (outputRef.current) outputRef.current.textContent = text;
    setStreaming(false);
    setReceipted(true);
  };
  return (
    <Section
      contentClassName="max-w-none"
      labelledBy="agent-heading"
      margin={
        <div className="text-paper">
          <p className="font-mono text-[10px] tracking-[0.16em] text-paper/55 uppercase">
            Every run
          </p>
          <p className="mt-1.5 text-[13px] leading-5 text-paper/85">
            The estimate appears before you press run, and the receipt after it. Nothing
            is spent without both.
          </p>
        </div>
      }
      numeral="vi"
      tone="indigo"
    >
      <div className="grid gap-10 lg:grid-cols-[1fr_0.95fr] lg:items-start lg:gap-14">
        <div className="min-w-0">
          <SectionIntro
            dark
            id="agent-heading"
            lede="The agent is not a separate tab. It sits beside every surface and works across courses, notes, cards, practice, papers, marking and your plan."
            title="One agent across the whole workspace."
          />

          <div aria-label="What the agent can do" className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-1" role="tablist">
            {CAPABILITIES.map((item) => {
              const selected = item.id === active;
              return (
                <button
                  aria-controls="agent-demo"
                  aria-selected={selected}
                  className="mk-agent-chip"
                  data-active={selected}
                  id={`agent-tab-${item.id}`}
                  key={item.id}
                  onClick={() => setActive(item.id)}
                  role="tab"
                  type="button"
                >
                  {item.term}
                </button>
              );
            })}
          </div>

          <div
            aria-label={`${current.term} demo`}
            aria-labelledby={`agent-tab-${current.id}`}
            className="mt-6 min-h-[6.5rem] max-w-xl"
            id="agent-demo"
            key={current.id}
            role="tabpanel"
          >
            <p className="mk-fade-in text-lg leading-8 text-paper">{current.detail}</p>
            <p className="mk-fade-in mk-fade-in--late mt-5 border-l border-saffron/70 pl-4 text-[15px] leading-7 text-paper/75">
              It does not answer a question you can already solve. It asks what
              you would try next, then checks your attempt.
            </p>
          </div>
        </div>

        <figure className="min-w-0">
          <div className="shadow-[0_28px_60px_-40px_color-mix(in_oklch,black_60%,transparent)] border border-rule bg-card p-4 text-ink sm:p-5">
            <div className="flex items-center gap-2 border-b border-border pb-3">
              <MessageSquareQuote aria-hidden="true" className="size-4 text-saffron-ink" />
              <p className="text-sm font-semibold text-ink">Agent</p>
              <span className="ml-auto font-mono text-[10px] tracking-[0.12em] text-ink-soft uppercase">
                Biology · Module 2
              </span>
            </div>

            <div className="mt-4 space-y-3" key={current.id}>
              <div className="mk-fade-in ml-0 border-l-2 border-saffron/60 bg-accent/60 px-3.5 py-3 text-sm leading-6 text-ink sm:ml-8">
                <span className="mb-1 block font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                  You
                </span>
                {current.you}
              </div>
              <div className="mk-fade-in mk-fade-in--late mr-0 border-l border-rule bg-background px-3.5 py-3 text-sm leading-6 text-ink sm:mr-4">
                <span className="mb-1 block font-mono text-[10px] tracking-[0.14em] text-muted-foreground uppercase">
                  Manan agent
                </span>
                <span data-typing={streaming} ref={outputRef}>{current.agent}</span>
                {streaming ? <span aria-hidden="true" className="mk-caret" /> : null}
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-rule/60 pt-3">
              <span className="mk-num inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.12em] text-ink-soft uppercase">
                <Sparkles aria-hidden="true" className="size-3.5 text-saffron-ink" />
                Estimate {current.cost}
              </span>
              <span
                className="mk-receipt inline-flex items-center gap-1.5 font-mono text-[10px] tracking-[0.12em] text-ink-soft uppercase"
                data-shown={receipted}
              >
                <Check aria-hidden="true" className="size-3.5 text-success" />
                {current.receipt}
              </span>
              <span className="mk-num ml-auto text-xs text-muted-foreground">
                {balance.toLocaleString("en-AU")} credits left
              </span>
            </div>

            <div className="mt-4 flex items-center gap-2 border border-rule bg-background px-3.5 py-2.5">
              <span className="min-w-0 flex-1 truncate text-sm text-muted-foreground">
                {current.you}
              </span>
              {streaming ? (
                <button
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border px-3 text-xs font-medium text-ink"
                  data-cursor="stop"
                  onClick={stop}
                  type="button"
                >
                  <Square aria-hidden="true" className="size-3" />
                  Stop
                </button>
              ) : (
                <button
                  className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-semibold text-primary-foreground transition-transform duration-150 hover:-translate-y-0.5 active:translate-y-0 active:scale-95"
                  data-cursor={runId > 0 ? "again" : "run"}
                  onClick={run}
                  type="button"
                >
                  {runId > 0 ? (
                    <RotateCcw aria-hidden="true" className="size-3.5" />
                  ) : (
                    <Play aria-hidden="true" className="size-3.5" />
                  )}
                  {runId > 0 ? "Run again" : "Run it"}
                </button>
              )}
            </div>
          </div>
        </figure>
      </div>
    </Section>
  );
}
