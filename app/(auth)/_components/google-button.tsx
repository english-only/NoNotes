"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { signInWithGoogle } from "@/lib/auth/client";
import { isSupabaseConfigured } from "@/lib/auth/config";

export function GoogleButton({
  label = "Continue with Google",
  onMessage,
}: {
  label?: string;
  onMessage?: (message: string, tone: "error" | "info") => void;
}) {
  const configured = isSupabaseConfigured();
  const [pending, setPending] = useState(false);

  async function handleClick() {
    setPending(true);
    try {
      const result = await signInWithGoogle("/today");
      if (!result.ok) {
        onMessage?.(result.message, result.demo ? "info" : "error");
      }
    } finally {
      setPending(false);
    }
  }

  return (
    <div className="space-y-1.5">
      <Button
        type="button"
        variant="outline"
        className="h-11 w-full rounded-lg bg-card text-foreground"
        disabled={!configured || pending}
        loading={pending}
        onClick={handleClick}
        aria-describedby={!configured ? "google-unavailable-note" : undefined}
      >
        <svg aria-hidden="true" viewBox="0 0 24 24" className="size-4">
          <path
            fill="#4285F4"
            d="M21.6 12.23c0-.64-.06-1.26-.17-1.85H12v3.5h5.38a4.6 4.6 0 0 1-2 3.02v2.5h3.24c1.9-1.75 2.98-4.33 2.98-7.17Z"
          />
          <path
            fill="#34A853"
            d="M12 22c2.7 0 4.97-.9 6.62-2.43l-3.24-2.5c-.9.6-2.05.96-3.38.96-2.6 0-4.8-1.76-5.59-4.12H3.06v2.58A10 10 0 0 0 12 22Z"
          />
          <path
            fill="#FBBC05"
            d="M6.41 13.9a6 6 0 0 1 0-3.8V7.52H3.06a10 10 0 0 0 0 8.96l3.35-2.58Z"
          />
          <path
            fill="#EA4335"
            d="M12 6.04c1.47 0 2.79.5 3.83 1.5l2.87-2.87A9.6 9.6 0 0 0 12 2a10 10 0 0 0-8.94 5.52l3.35 2.58C7.2 7.8 9.4 6.04 12 6.04Z"
          />
        </svg>
        {label}
      </Button>
      {!configured ? (
        <p id="google-unavailable-note" className="text-xs leading-relaxed text-muted-foreground">
          Google sign-in is unavailable until hosted auth and the Google provider
          are configured.
        </p>
      ) : null}
    </div>
  );
}
