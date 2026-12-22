"use client";

import { useEffect } from "react";

import { ServiceWorkerUpdate } from "@/components/system/service-worker-update";

/**
 * Registers the PWA service worker in production only.
 *
 * The worker installs and sits in `waiting`; the user gets an explicit update
 * affordance instead of `skipWaiting` replacing chunks under an open tab.
 */
export function ServiceWorkerRegistration() {
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator) ||
      process.env.NODE_ENV !== "production"
    ) {
      return;
    }

    let disposed = false;
    let reloading = false;
    let reloadRequested = false;

    const announce = () => {
      if (!disposed) window.dispatchEvent(new Event("manan:sw-update"));
    };

    // The banner asks the tab to reload once the waiting worker takes over.
    // A first visit also fires `controllerchange` when the new worker claims the
    // page; reloading then would reload a tab nobody asked to reload, so the
    // reload happens only for a user-requested update (SPEC §16.6).
    const onReloadRequested = () => {
      reloadRequested = true;
    };

    const onControllerChange = () => {
      if (!reloadRequested || reloading) return;
      reloading = true;
      window.location.reload();
    };

    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        void navigator.serviceWorker
          .getRegistration()
          .then((registration) => registration?.update())
          .catch(() => {});
      }
    };

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      onControllerChange,
    );
    window.addEventListener("manan:sw-reload", onReloadRequested);
    document.addEventListener("visibilitychange", onVisibility);

    void navigator.serviceWorker
      .register("/sw.js")
      .then((registration) => {
        if (registration.waiting && navigator.serviceWorker.controller) {
          announce();
        }
        registration.addEventListener("updatefound", () => {
          const worker = registration.installing;
          worker?.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) {
              announce();
            }
          });
        });
      })
      .catch((error: unknown) => {
        // The app stays online-first, but a worker that never registers is a
        // deploy-level defect: say so instead of swallowing it.
        console.error("[manan-sw] registration failed", error);
      });

    const interval = window.setInterval(() => {
      void navigator.serviceWorker
        .getRegistration()
        .then((registration) => registration?.update())
        .catch(() => {});
    }, 60 * 60 * 1000);

    return () => {
      disposed = true;
      window.clearInterval(interval);
      document.removeEventListener("visibilitychange", onVisibility);
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        onControllerChange,
      );
      window.removeEventListener("manan:sw-reload", onReloadRequested);
    };
  }, []);

  return <ServiceWorkerUpdate />;
}
