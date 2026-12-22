"use client";

import { useEffect, useRef, useState } from "react";

import { getCaptchaSiteKey } from "@/lib/auth/captcha";

const TURNSTILE_SCRIPT_ID = "cloudflare-turnstile-script";
const TURNSTILE_SCRIPT_SRC =
  "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";

type TurnstileRenderOptions = {
  sitekey: string;
  callback?: (token: string) => void;
  "expired-callback"?: () => void;
  "error-callback"?: (errorCode?: string) => void;
  theme?: "light" | "dark" | "auto";
};

type TurnstileApi = {
  render: (container: HTMLElement, options: TurnstileRenderOptions) => string;
  remove?: (widgetId: string) => void;
};

declare global {
  interface Window {
    turnstile?: TurnstileApi;
  }
}

let turnstileLoadPromise: Promise<TurnstileApi> | null = null;

function loadTurnstileScript(): Promise<TurnstileApi> {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Turnstile requires a browser."));
  }
  if (window.turnstile) {
    return Promise.resolve(window.turnstile);
  }
  if (turnstileLoadPromise) {
    return turnstileLoadPromise;
  }

  const promise = new Promise<TurnstileApi>((resolve, reject) => {
    let script = document.getElementById(TURNSTILE_SCRIPT_ID) as HTMLScriptElement | null;
    if (script && script.dataset.state === "error") {
      script.remove();
      script = null;
    }

    const fail = (message: string) => {
      if (script) {
        script.dataset.state = "error";
        script.remove();
      }
      reject(new Error(message));
    };

    const handleLoad = () => {
      if (window.turnstile) {
        if (script) script.dataset.state = "loaded";
        resolve(window.turnstile);
        return;
      }
      fail("Turnstile script loaded without an API.");
    };

    const handleError = () => {
      fail("Turnstile script failed to load.");
    };

    if (!script) {
      script = document.createElement("script");
      script.id = TURNSTILE_SCRIPT_ID;
      script.src = TURNSTILE_SCRIPT_SRC;
      script.async = true;
      script.defer = true;
      script.dataset.state = "loading";
      script.addEventListener("load", handleLoad);
      script.addEventListener("error", handleError);
      document.head.appendChild(script);
    } else if (script.dataset.state === "loaded" && window.turnstile) {
      resolve(window.turnstile);
    } else {
      // Another mount is still loading the script; wait for it.
      script.addEventListener("load", handleLoad);
      script.addEventListener("error", handleError);
    }
  });

  turnstileLoadPromise = promise.catch((error: unknown) => {
    turnstileLoadPromise = null;
    throw error;
  });
  return turnstileLoadPromise;
}

type CaptchaPhase = "loading" | "ready" | "error" | "expired";

function TurnstileWidget({
  siteKey,
  onTokenChange,
}: {
  siteKey: string;
  onTokenChange: (token: string | null) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const onTokenChangeRef = useRef(onTokenChange);
  const [attempt, setAttempt] = useState(0);
  const [phase, setPhase] = useState<CaptchaPhase>("loading");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    onTokenChangeRef.current = onTokenChange;
  }, [onTokenChange]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let cancelled = false;
    let widgetId: string | null = null;

    setPhase("loading");
    setErrorMessage(null);
    onTokenChangeRef.current(null);
    container.replaceChildren();

    loadTurnstileScript()
      .then((turnstile) => {
        if (cancelled) return;
        widgetId = turnstile.render(container, {
          sitekey: siteKey,
          callback: (token) => {
            if (cancelled) return;
            onTokenChangeRef.current(token);
            setPhase("ready");
          },
          "expired-callback": () => {
            if (cancelled) return;
            onTokenChangeRef.current(null);
            setPhase("expired");
          },
          "error-callback": () => {
            if (cancelled) return;
            onTokenChangeRef.current(null);
            setPhase("error");
            setErrorMessage("The human check failed. Please try again.");
          },
        });
        if (!cancelled) {
          setPhase((current) => (current === "loading" ? "ready" : current));
        }
      })
      .catch(() => {
        if (cancelled) return;
        container.replaceChildren();
        setPhase("error");
        setErrorMessage(
          "The human check couldn't load. Check your connection and try again.",
        );
      });

    return () => {
      cancelled = true;
      if (widgetId && window.turnstile?.remove) {
        try {
          window.turnstile.remove(widgetId);
        } catch {
          // Widget may already be gone.
        }
      }
      container.replaceChildren();
    };
  }, [attempt, siteKey]);

  return (
    <div className="space-y-2">
      <div
        ref={containerRef}
        data-sitekey={siteKey}
        aria-label="Human verification"
        className="min-h-16"
      />
      {phase === "loading" ? (
        <p role="status" className="text-xs leading-relaxed text-muted-foreground">
          Loading human check…
        </p>
      ) : null}
      {phase === "expired" ? (
        <p role="status" className="text-xs leading-relaxed text-muted-foreground">
          The human check expired. Please complete it again.
        </p>
      ) : null}
      {phase === "error" && errorMessage ? (
        <div className="flex flex-wrap items-center gap-2">
          <p role="alert" className="text-xs leading-relaxed text-destructive">
            {errorMessage}
          </p>
          <button
            type="button"
            className="rounded text-xs font-medium text-primary underline underline-offset-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
            onClick={() => setAttempt((current) => current + 1)}
          >
            Retry human check
          </button>
        </div>
      ) : null}
    </div>
  );
}

/**
 * Optional Cloudflare Turnstile widget. Renders nothing unless
 * NEXT_PUBLIC_TURNSTILE_SITE_KEY is configured. The Supabase project must also
 * have CAPTCHA enabled; this component only supplies the token.
 */
export function CaptchaField({
  onTokenChange,
}: {
  onTokenChange: (token: string | null) => void;
}) {
  const siteKey = getCaptchaSiteKey();
  if (!siteKey) return null;
  return <TurnstileWidget siteKey={siteKey} onTokenChange={onTokenChange} />;
}
