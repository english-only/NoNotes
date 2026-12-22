"use client";

/**
 * The browser-side access layer for the `manan` database.
 *
 * Pages never construct a `MananDatabase`; they import `useMananQuery` and
 * read through repositories. `liveQuery` keeps a mounted screen in step with
 * every write, in this tab and in another one.
 */

import { liveQuery } from "dexie";
import { useEffect, useRef, useState } from "react";

import { getMananDatabase } from "./database";

export { getMananDatabase } from "./database";

let handlersInstalled = false;

/** Installs versionchange/blocked handling and the E2E read handle once. */
export function installDatabaseHandlers(): void {
  if (handlersInstalled || typeof window === "undefined") return;
  handlersInstalled = true;
  const db = getMananDatabase();

  db.on("versionchange", () => {
    db.close();
    window.dispatchEvent(new CustomEvent("manan:db-versionchange"));
  });
  db.on("blocked", () => {
    window.dispatchEvent(new CustomEvent("manan:db-blocked"));
  });

  // Playwright helpers read the app's own connection instead of opening a
  // second handle, which would block an upgrade.
  (window as unknown as Record<string, unknown>).__manan_db__ = db;
}

/**
 * Subscribes to a Dexie query. Re-runs when its tables change. `initial` is
 * returned on the first paint and after a reset, so a page never has to handle
 * `undefined` in its render.
 */
export function useMananQuery<T>(
  querier: () => Promise<T>,
  deps: readonly unknown[],
  initial: T,
): { data: T; loading: boolean; error: Error | null; reload: () => void } {
  const [data, setData] = useState<T>(initial);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<Error | null>(null);
  const [nonce, setNonce] = useState(0);
  const querierRef = useRef(querier);

  useEffect(() => {
    querierRef.current = querier;
    const subscription = liveQuery(() => querierRef.current()).subscribe({
      next: (value) => {
        setData(value);
        setLoading(false);
        setError(null);
      },
      error: (cause) => {
        setError(cause instanceof Error ? cause : new Error(String(cause)));
        setLoading(false);
      },
    });
    return () => subscription.unsubscribe();
    // The caller owns the dependency list; the nonce forces a manual reload.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, nonce]);

  // Hosted writes go through Supabase, not Dexie, so `liveQuery` cannot see
  // them. The repository facade announces committed hosted writes; bumping
  // the nonce re-runs the querier while keeping Dexie liveQuery for local mode.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const onDataChanged = () => setNonce((value) => value + 1);
    window.addEventListener("manan:data-changed", onDataChanged);
    return () => window.removeEventListener("manan:data-changed", onDataChanged);
  }, []);

  return {
    data,
    loading,
    error,
    reload: () => setNonce((value) => value + 1),
  };
}

/** True once the database has opened and a first query has settled. */
export function useDatabaseReady(): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let cancelled = false;
    getMananDatabase()
      .open()
      .then(() => {
        if (!cancelled) setReady(true);
      })
      .catch(() => {
        if (!cancelled) setReady(true);
      });
    return () => {
      cancelled = true;
    };
  }, []);
  return ready;
}
