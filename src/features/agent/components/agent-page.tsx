"use client";

import Link from "next/link";
import { MessageSquare, PanelRight } from "lucide-react";

import { AgentComposer } from "@/features/agent/components/agent-composer";
import { formatContextLabel, useAgent } from "@/features/agent/components/agent-provider";
import { AgentThread } from "@/features/agent/components/agent-thread";
import { PageFrame } from "@/components/layout/page-frame";
import { Button } from "@/components/ui/button";

export function AgentPage() {
  const { messages, context, credits, lastReceipt, clearThread, openAgent, isStreaming } =
    useAgent();

  return (
    <PageFrame wide>
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div className="max-w-2xl">
          <p className="text-xs font-medium tracking-eyebrow text-primary uppercase">Ask Manan</p>
          <h1 className="mt-2 font-heading text-3xl font-semibold tracking-[-0.03em] text-balance sm:text-4xl">
            A focused thread, with the agent beside you.
          </h1>
          <p className="mt-3 text-sm leading-6 text-muted-foreground">
            Ask about your notes, cards and papers. The drawer stays available on every
            screen; this page gives the conversation more room. No AI replying is faked —
            if the gateway is not ready, you will see exactly what happened.
          </p>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          <Button onClick={openAgent} variant="outline">
            <PanelRight aria-hidden="true" strokeWidth={1.5} />
            Open drawer
          </Button>
          <Button
            disabled={messages.length === 0 && !isStreaming}
            onClick={clearThread}
            variant="ghost"
          >
            New thread
          </Button>
        </div>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px] lg:items-start">
        <section
          aria-labelledby="agent-thread-heading"
          className="flex min-h-[60dvh] min-w-0 flex-col overflow-hidden rounded-xl border border-border/70 bg-card/40"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <MessageSquare
                aria-hidden="true"
                className="size-4 shrink-0 text-primary"
                strokeWidth={1.5}
              />
              <h2
                className="font-heading text-base font-medium text-foreground"
                id="agent-thread-heading"
              >
                Thread
              </h2>
              <span
                aria-label={`Context: ${formatContextLabel(context)}`}
                className="inline-flex min-h-7 max-w-full items-center gap-1.5 truncate rounded-full border border-border/70 bg-background/70 px-2.5 py-1 text-2xs"
              >
                <span className="shrink-0 text-muted-foreground">Context</span>
                <span className="truncate font-medium text-foreground">
                  {formatContextLabel(context)}
                </span>
              </span>
            </div>
            <span className="font-mono text-2xs text-muted-foreground tabular-nums">
              {credits.toLocaleString()} credits · demo
            </span>
          </div>

          <AgentThread className="px-4 py-4" context={context} messages={messages} />

          <AgentComposer variant="page" />
        </section>

        <aside aria-label="Agent details" className="flex min-w-0 flex-col gap-4">
          <section className="rounded-xl border border-border/70 bg-card/40 p-4">
            <h2 className="text-sm font-medium text-foreground">Only honest states</h2>
            <ul className="mt-2 space-y-2 text-xs leading-5 text-muted-foreground">
              <li>
                Each reply shows a receipt with its credits, model and status. Nothing is
                charged quietly.
              </li>
              <li>
                A provider or key failure leaves your question here and shows what it would
                have used — it never invents an answer.
              </li>
              <li>
                Stopping a reply stops the request and keeps any partial text clearly marked
                as stopped.
              </li>
            </ul>
            {lastReceipt ? (
              <p className="mt-3 rounded-lg border border-border/60 bg-background/60 px-2.5 py-2 font-mono text-2xs text-muted-foreground tabular-nums">
                Last receipt: {lastReceipt.status}
                {lastReceipt.credits !== undefined
                  ? ` · ${lastReceipt.credits} credits`
                  : ""}
                {lastReceipt.model ? ` · ${lastReceipt.model}` : ""}
              </p>
            ) : null}
          </section>

          <section className="rounded-xl border border-border/70 bg-card/40 p-4">
            <h2 className="text-sm font-medium text-foreground">Credits &amp; keys</h2>
            <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
              This local demo shows a 2,000 credit allowance. Top-ups live in Billing; bring
              your own key for the basic assistant in Settings.
            </p>
            <div className="mt-3 flex flex-wrap gap-x-3 gap-y-1 text-xs font-medium">
              <Link
                className="text-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                href="/billing"
              >
                Billing &amp; credits
              </Link>
              <Link
                className="text-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
                href="/settings#ai"
              >
                AI key settings
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </PageFrame>
  );
}
