import { MessageSquareQuote } from "lucide-react";

import { cn } from "@/lib/utils";

/** Small functional brand mark for the agent surfaces. */
export function AgentMark({ className }: { className?: string }) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "flex size-7 shrink-0 items-center justify-center rounded-lg border border-primary/20 bg-primary/10 text-primary",
        className,
      )}
    >
      <MessageSquareQuote className="size-3.5" strokeWidth={1.5} />
    </span>
  );
}
