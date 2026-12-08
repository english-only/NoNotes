"use client";

import { useEffect } from "react";

import { ServiceWorkerUpdate } from "@/components/service-worker-update";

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

    const announce = () => {
      if (!disposed) window.dispatchEvent(new Event("nonotes:sw-update"));
    };

    const onControllerChange = () => {
      if (reloading) return;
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
      .catch(() => {
        // Registration failure is non-critical; the app stays online-first.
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
    };
  }, []);

  return <ServiceWorkerUpdate />;
}
