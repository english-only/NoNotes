"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { enterDemoMode } from "@/lib/auth/client";

/**
 * Shown on every auth surface when Supabase env vars are absent.
 * The demo action is real: it records the local demo marker and opens the
 * workspace as the in-memory demo learner. Nothing pretends to be hosted.
 */
export function DemoModeBanner({ showContinue = true }: { showContinue?: boolean }) {
  const router = useRouter();
  const [entering, setEntering] = useState(false);

  function continueInDemo() {
    setEntering(true);
    enterDemoMode();
    router.push("/today");
    router.refresh();
  }

  return (
    <div
      role="status"
      className="space-y-3 rounded-xl border border-border bg-secondary px-3.5 py-3 text-sm leading-relaxed text-ink-soft"
    >
      <div>
        <p className="font-medium text-ink">Demo mode is active</p>
        <p className="mt-1">
          Hosted accounts aren&apos;t configured on this deployment. You can
          explore Manan locally as the demo learner, nothing is saved to an
          account and no emails are sent.
        </p>
      </div>
      {showContinue ? (
        <Button
          type="button"
          variant="default"
          className="h-11 w-full sm:w-auto"
          loading={entering}
          onClick={continueInDemo}
        >
          Continue in demo mode
        </Button>
      ) : null}
    </div>
  );
}
