"use client";

import Link from "next/link";
import { useId, useRef, useState, type FormEvent, type KeyboardEvent, type RefObject } from "react";
import { ArrowUp, Square } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import { contextPromptPhrase, useAgent } from "./agent-provider";

export const AGENT_MAX_INPUT = 4000;
export const AGENT_ESTIMATED_CREDITS = 10;

const CHIPS = [
  { id: "quiz", label: "Quiz me" },
  { id: "explain", label: "Explain" },
  { id: "cards", label: "Make cards" },
  { id: "mark", label: "Mark my answer" },
] as const;

type ChipId = (typeof CHIPS)[number]["id"];

function promptForChip(chip: ChipId, context: ReturnType<typeof useAgent>["context"]): string {
  const phrase = contextPromptPhrase(context);
  switch (chip) {
    case "quiz":
      return `Quiz me on ${phrase}.`;
    case "explain":
      return `Explain ${phrase} in HSC terms.`;
    case "cards":
      return `Make cards from ${phrase}.`;
    case "mark":
      return `Mark my answer on ${phrase}: `;
  }
}

export function AgentComposer({
  variant = "drawer",
  inputRef,
}: {
  variant?: "drawer" | "page";
  inputRef?: RefObject<HTMLTextAreaElement | null>;
}) {
  const { sendMessage, stop, isStreaming, context, credits } = useAgent();
  const [draft, setDraft] = useState("");
  const [validationError, setValidationError] = useState<string | null>(null);
  const innerRef = useRef<HTMLTextAreaElement>(null);
  const textareaRef = inputRef ?? innerRef;
  const fieldId = useId();
  const errorId = `${fieldId}-error`;
  const hintId = `${fieldId}-hint`;

  const outOfCredits = credits <= 0;
  const canSend = draft.trim().length > 0 && !isStreaming && !outOfCredits;

  const submit = () => {
    const text = draft.trim();
    if (!text) {
      setValidationError("Write a question first.");
      textareaRef.current?.focus();
      return;
    }
    if (text.length > AGENT_MAX_INPUT) {
      setValidationError(`Keep your question under ${AGENT_MAX_INPUT.toLocaleString()} characters.`);
      textareaRef.current?.focus();
      return;
    }
    setValidationError(null);
    setDraft("");
    void sendMessage(text);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isStreaming || outOfCredits) return;
    submit();
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    if (
      event.key === "Enter" &&
      !event.shiftKey &&
      !event.nativeEvent.isComposing
    ) {
      event.preventDefault();
      if (canSend) submit();
    }
  };

  const applyChip = (chip: ChipId) => {
    if (isStreaming) return;
    setValidationError(null);
    setDraft(promptForChip(chip, context));
    const node = textareaRef.current;
    node?.focus();
    window.setTimeout(() => {
      const active = textareaRef.current;
      if (active) active.setSelectionRange(active.value.length, active.value.length);
    }, 0);
  };

  return (
    <form
      className={cn(
        "flex flex-col gap-2.5 border-t border-border/60 bg-card/70",
        variant === "drawer" ? "px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]" : "rounded-b-xl px-4 pt-3 pb-4",
      )}
      onSubmit={handleSubmit}
    >
      <div
        aria-label="Prompt suggestions"
        className="flex flex-wrap gap-1.5"
        role="group"
      >
        {CHIPS.map((chip) => (
          <button
            className="inline-flex min-h-8 items-center rounded-full border border-border/70 bg-background/70 px-2.5 text-2xs font-medium text-muted-foreground transition-colors duration-(--motion-micro) hover:border-primary/30 hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50"
            disabled={isStreaming}
            key={chip.id}
            onClick={() => applyChip(chip.id)}
            type="button"
          >
            {chip.label}
          </button>
        ))}
      </div>

      <label className="sr-only" htmlFor={fieldId}>
        Ask Manan a question
      </label>
      <Textarea
        aria-describedby={validationError ? `${errorId} ${hintId}` : hintId}
        aria-invalid={validationError ? true : undefined}
        className={cn(
          "resize-none border-border/80 bg-background/80 text-sm",
          variant === "page" ? "min-h-24" : "min-h-16",
        )}
        id={fieldId}
        onChange={(event) => {
          setDraft(event.target.value);
          if (validationError) setValidationError(null);
        }}
        onKeyDown={handleKeyDown}
        placeholder="Ask about your material…"
        ref={textareaRef}
        rows={variant === "page" ? 3 : 2}
        value={draft}
      />

      {validationError ? (
        <p className="text-xs text-destructive" id={errorId} role="alert">
          {validationError}
        </p>
      ) : null}

      {outOfCredits ? (
        <p className="text-xs leading-5 text-muted-foreground" role="status">
          No credits left.{" "}
          <Link className="font-medium text-primary underline-offset-2 hover:underline" href="/billing">
            Top up in Billing
          </Link>{" "}
          or{" "}
          <Link className="font-medium text-primary underline-offset-2 hover:underline" href="/settings#ai">
            use your own key
          </Link>
          .
        </p>
      ) : null}

      <div className="flex items-center justify-between gap-2">
        <p className="min-w-0 text-2xs leading-4 text-muted-foreground" id={hintId}>
          Approx. {AGENT_ESTIMATED_CREDITS} credits per reply ·{" "}
          <Link className="underline-offset-2 hover:text-foreground hover:underline" href="/billing">
            Demo balance: {credits.toLocaleString()} credits
          </Link>
        </p>
        {isStreaming ? (
          <Button
            aria-label="Stop answering"
            className="min-h-11 min-w-11 shrink-0 gap-1.5"
            onClick={stop}
            size="sm"
            type="button"
            variant="outline"
          >
            <Square aria-hidden="true" className="size-3.5" strokeWidth={1.5} />
            Stop
          </Button>
        ) : (
          <Button
            className="min-h-11 min-w-11 shrink-0 gap-1.5"
            disabled={!canSend}
            size="sm"
            type="submit"
          >
            <ArrowUp aria-hidden="true" className="size-3.5" strokeWidth={1.5} />
            Send
          </Button>
        )}
      </div>
    </form>
  );
}
