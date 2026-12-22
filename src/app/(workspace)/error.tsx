"use client";

import { useEffect } from "react";
import { RefreshCw, ShieldCheck } from "lucide-react";

import { Button } from "@/components/ui/button";

/**
 * Route-segment error boundary for the workspace.
 *
 * Next 16 App Router convention: client component receiving `error` and
 * `retry` (Next 16 renamed the old `reset` prop to `retry`, which both
 * re-fetches and re-renders the segment).
 *
 * Styled as a first-class state surface (PRD §7.10): veiled material panel,
 * honest copy, one primary action — never a bare white box.
 */
export default function WorkspaceError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    // Detailed context stays in the console; the UI below stays generic so no
    // sensitive internals leak to the user.
    console.error(error);
  }, [error]);

  return (
    <div className="flex min-h-[60vh] items-center justify-center p-8">
      <div className="glass-veiled flex w-full max-w-md flex-col items-center gap-4 rounded-2xl px-8 py-12 text-center">
        <div className="flex size-12 items-center justify-center rounded-2xl border border-warning/25 bg-warning/10 text-warning">
          <ShieldCheck aria-hidden="true" className="size-5" />
        </div>
        <h2 className="font-heading text-xl font-semibold">
          Something went wrong
        </h2>
        <p className="max-w-md text-sm leading-6 text-muted-foreground">
          An unexpected error occurred while loading this page. Your study data
          is stored locally and is safe. Try again, or reload the app if the
          problem persists.
        </p>
        {error.digest ? (
          <p className="text-xs text-muted-foreground">
            Error ID: {error.digest}
          </p>
        ) : null}
        <Button onClick={() => retry()}>
          <RefreshCw aria-hidden="true" />
          Try again
        </Button>
      </div>
    </div>
  );
}
