"use client";

import { useEffect, useState, useSyncExternalStore } from "react";

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

function subscribeDisplayMode(onChange: () => void): () => void {
  const media = window.matchMedia("(display-mode: standalone)");
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
}

function getDisplayModeSnapshot(): boolean {
  return window.matchMedia("(display-mode: standalone)").matches;
}

function getDisplayModeServerSnapshot(): boolean {
  return false;
}

/**
 * Real PWA install affordance: shows a button only when the browser has
 * offered a native install prompt, and reports when already running installed.
 * Never fakes an install action; steps for every platform stay visible below.
 */
export function InstallHelper() {
  const displayModeInstalled = useSyncExternalStore(
    subscribeDisplayMode,
    getDisplayModeSnapshot,
    getDisplayModeServerSnapshot,
  );
  const [acceptedInstalled, setAcceptedInstalled] = useState(false);
  const [promptEvent, setPromptEvent] = useState<InstallPromptEvent | null>(
    null,
  );
  const [message, setMessage] = useState<string | null>(null);
  const installed = displayModeInstalled || acceptedInstalled;

  useEffect(() => {
    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setPromptEvent(event as InstallPromptEvent);
    };
    const onInstalled = () => {
      setAcceptedInstalled(true);
      setPromptEvent(null);
      setMessage("Manan is installed on this device.");
    };

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("appinstalled", onInstalled);
    return () => {
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const install = async () => {
    if (!promptEvent) return;
    await promptEvent.prompt();
    const choice = await promptEvent.userChoice;
    if (choice.outcome === "accepted") {
      setMessage("Installation accepted. Check your home screen or app list.");
    } else {
      setMessage("Installation was dismissed. You can install later from this page.");
    }
    setPromptEvent(null);
  };

  return (
    <div className="rounded-xl border border-border bg-card p-5" role="status">
      <p className="text-base font-medium text-ink">
        {installed
          ? "Manan is open as an installed app on this device."
          : "Install Manan from your browser."}
      </p>
      <p className="mt-1 text-base leading-7 text-ink-soft">
        {promptEvent
          ? "Your browser is ready to install Manan. Use the button or follow the steps below."
          : installed
            ? "Installed app mode is active. Updates arrive through the in-app update banner."
            : "If your browser offers an install prompt, it will appear here. Otherwise use the steps below for your device."}
      </p>
      {promptEvent ? (
        <button
          className="mt-4 inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-4 text-base font-semibold text-primary-foreground hover:bg-indigo-deep active:scale-[0.97]"
          onClick={install}
          type="button"
        >
          Install Manan
        </button>
      ) : null}
      {message ? (
        <p aria-live="polite" className="mt-3 text-sm leading-6 text-ink-soft">
          {message}
        </p>
      ) : null}
    </div>
  );
}
