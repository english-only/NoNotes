"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";
import { Loader2, TriangleAlert } from "lucide-react";

import { cn } from "@/lib/utils";

import {
  formatContextLabel,
  useAgent,
  type AgentContext,
  type AgentFailure,
  type AgentMessage,
  type AgentReceipt,
} from "./agent-provider";

function receiptLabel(receipt: AgentReceipt): string {
  const credits =
    receipt.credits !== undefined
      ? `${receipt.credits} ${receipt.credits === 1 ? "credit" : "credits"}`
      : receipt.status === "failed"
        ? "no charge reported"
        : "usage not reported";
  const parts = [`Receipt`, receipt.status, credits];
  if (receipt.model) parts.push(receipt.model);
  return parts.join(" · ");
}

function FailureActions({ failure }: { failure: AgentFailure }) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs font-medium">
      {failure.needsSettings ? (
        <Link
          className="text-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          href="/settings#ai"
        >
          Add a key in Settings
        </Link>
      ) : null}
      {failure.needsBilling ? (
        <Link
          className="text-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          href="/billing"
        >
          Top up in Billing
        </Link>
      ) : null}
      {failure.needsSignIn ? (
        <Link
          className="text-primary underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          href="/sign-in"
        >
          Sign in
        </Link>
      ) : null}
    </div>
  );
}

export function AgentFailureCard({
  failure,
  context,
  question,
  credits,
}: {
  failure: AgentFailure;
  context: AgentContext;
  question?: string;
  credits: number;
}) {
  return (
    <div
      className="rounded-xl border border-destructive/30 bg-destructive/5 px-3.5 py-3"
      role="alert"
    >
      <div className="flex items-start gap-2.5">
        <TriangleAlert
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-destructive"
          strokeWidth={1.5}
        />
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground">{failure.title}</p>
          <p className="mt-1 text-xs leading-5 text-muted-foreground">{failure.message}</p>

          {failure.showContext ? (
            <dl className="mt-2.5 space-y-1 rounded-lg border border-border/60 bg-card/70 px-2.5 py-2 text-2xs">
              <div className="flex gap-2">
                <dt className="shrink-0 text-muted-foreground">Material</dt>
                <dd className="min-w-0 truncate text-foreground">
                  {formatContextLabel(context)}
                </dd>
              </div>
              {question ? (
                <div className="flex gap-2">
                  <dt className="shrink-0 text-muted-foreground">Question</dt>
                  <dd className="min-w-0 break-words text-foreground/90">{question}</dd>
                </div>
              ) : null}
            </dl>
          ) : null}

          {failure.code === "no-credit" ? (
            <p className="mt-2 text-2xs text-muted-foreground">
              Remaining balance:{" "}
              <span className="font-mono text-foreground tabular-nums">
                {credits.toLocaleString()} credits
              </span>
            </p>
          ) : null}

          <FailureActions failure={failure} />
        </div>
      </div>
    </div>
  );
}

function MessageBubble({
  message,
  context,
  question,
  credits,
}: {
  message: AgentMessage;
  context: AgentContext;
  question?: string;
  credits: number;
}) {
  if (message.role === "user") {
    return (
      <div className="flex justify-end">
        <div className="max-w-[88%] rounded-xl rounded-br-sm bg-primary px-3.5 py-2.5 text-sm leading-6 text-primary-foreground">
          <span className="sr-only">You said: </span>
          <p className="whitespace-pre-wrap break-words">{message.content}</p>
        </div>
      </div>
    );
  }

  const isStreaming = message.status === "streaming";

  return (
    <div className="flex flex-col items-start gap-1.5">
      <div
        className={cn(
          "max-w-full rounded-xl rounded-bl-sm border px-3.5 py-2.5",
          message.status === "error"
            ? "border-border/60 bg-card/50"
            : "border-border/70 bg-card/80",
        )}
      >
        {message.content ? <span className="sr-only">Manan said: </span> : null}
        {isStreaming && !message.content ? (
          <p className="flex items-center gap-2 text-xs text-muted-foreground" role="status">
            <Loader2
              aria-hidden="true"
              className="size-3.5 animate-spin motion-reduce:animate-none"
              strokeWidth={1.5}
            />
            Manan is thinking…
          </p>
        ) : null}

        {message.content ? (
          <p className="whitespace-pre-wrap break-words text-sm leading-6 text-foreground">
            {message.content}
          </p>
        ) : null}

        {isStreaming && message.content ? (
          <p className="sr-only" role="status">
            Manan is answering.
          </p>
        ) : null}

        {message.status === "stopped" ? (
          <p className="mt-1 text-2xs text-muted-foreground">Stopped.</p>
        ) : null}

        {message.status === "error" && message.failure ? (
          <div className={cn(message.content ? "mt-3" : undefined)}>
            <AgentFailureCard
              context={context}
              credits={credits}
              failure={message.failure}
              question={question}
            />
          </div>
        ) : null}
      </div>

      {message.receipt ? (
        <p className="font-mono text-2xs leading-4 text-muted-foreground tabular-nums">
          {receiptLabel(message.receipt)}
        </p>
      ) : null}
    </div>
  );
}

export function AgentThread({
  messages,
  context,
  className,
}: {
  messages: AgentMessage[];
  context: AgentContext;
  className?: string;
}) {
  const { credits } = useAgent();
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const node = scrollRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages]);

  return (
    <div
      aria-label="Conversation with Manan"
      className={cn("flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto", className)}
      ref={scrollRef}
      role="log"
    >
      {messages.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border/70 bg-card/30 px-4 py-5">
          <p className="text-sm font-medium text-foreground">No thread yet.</p>
          <p className="mt-1.5 text-xs leading-5 text-muted-foreground">
            Ask about your notes, a card or what to study next. Every reply shows a
            receipt with its credits and model, and nothing is written to your notes
            without asking.
          </p>
        </div>
      ) : null}

      {messages.map((message, index) => {
        const previous = messages[index - 1];
        const question =
          previous && previous.role === "user" ? previous.content : undefined;
        return (
          <MessageBubble
            context={context}
            credits={credits}
            key={message.id}
            message={message}
            question={question}
          />
        );
      })}
    </div>
  );
}
