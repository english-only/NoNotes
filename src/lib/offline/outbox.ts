/**
 * Durable offline outbox (SPEC §16.6, ARCHITECTURE §7).
 *
 * A small standalone promise queue stored in its own raw IndexedDB database
 * (`manan-outbox`, version 1, store `entries`, keyPath `id`). It deliberately
 * does not touch the Dexie `manan` schema (no version bump), and falls back to
 * an in-memory store when IndexedDB is unavailable (SSR, tests, private mode
 * failures) so callers still work.
 *
 * Entries are only removed after the handler succeeds. Failed entries keep
 * their payload and a safe error summary for the next flush.
 */

import { newId } from "@/utils/ids";

export const OUTBOX_DB_NAME = "manan-outbox";
export const OUTBOX_STORE_NAME = "entries";
export const OUTBOX_DB_VERSION = 1;

export type OutboxEntry<K extends string = string, P = unknown> = {
  id: string;
  kind: K;
  payload: P;
  createdAt: number;
  attempts: number;
  lastAttemptAt?: number;
  lastError?: string;
};

export type OutboxEntryPatch = Partial<
  Pick<OutboxEntry, "kind" | "payload" | "attempts" | "lastAttemptAt" | "lastError">
>;

export type TimeInput = number | (() => number);

export interface OutboxStorage {
  getAll(): Promise<OutboxEntry[]>;
  put(entry: OutboxEntry): Promise<void>;
  delete(id: string): Promise<void>;
  clear(): Promise<void>;
  close?(): void;
}

function cloneEntry<K extends string, P>(entry: OutboxEntry<K, P>): OutboxEntry<K, P> {
  try {
    return JSON.parse(JSON.stringify(entry)) as OutboxEntry<K, P>;
  } catch {
    return { ...entry };
  }
}

function resolveNow(now?: TimeInput): number {
  if (typeof now === "number") return now;
  if (typeof now === "function") return now();
  return Date.now();
}

// ── Storage backends ─────────────────────────────────────────────────────

export function createMemoryOutboxStorage(): OutboxStorage {
  const entries = new Map<string, OutboxEntry>();
  return {
    async getAll() {
      return [...entries.values()].map((entry) => cloneEntry(entry));
    },
    async put(entry) {
      entries.set(entry.id, cloneEntry(entry));
    },
    async delete(id) {
      entries.delete(id);
    },
    async clear() {
      entries.clear();
    },
  };
}

export function createIndexedDbOutboxStorage(
  factory: IDBFactory,
  dbName: string = OUTBOX_DB_NAME,
): OutboxStorage {
  let dbPromise: Promise<IDBDatabase> | null = null;

  function open(): Promise<IDBDatabase> {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
      let request: IDBOpenDBRequest;
      try {
        request = factory.open(dbName, OUTBOX_DB_VERSION);
      } catch (cause) {
        reject(cause);
        return;
      }
      request.onupgradeneeded = () => {
        const database = request.result;
        if (!database.objectStoreNames.contains(OUTBOX_STORE_NAME)) {
          database.createObjectStore(OUTBOX_STORE_NAME, { keyPath: "id" });
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error ?? new Error("Outbox open failed."));
      request.onblocked = () => reject(new Error("Outbox database is blocked."));
    });
    return dbPromise;
  }

  async function withStore<T>(
    mode: IDBTransactionMode,
    operation: (store: IDBObjectStore) => IDBRequest,
  ): Promise<T> {
    const database = await open();
    return new Promise<T>((resolve, reject) => {
      let result: T;
      let settledError: unknown = null;
      let transaction: IDBTransaction;
      try {
        transaction = database.transaction(OUTBOX_STORE_NAME, mode);
      } catch (cause) {
        reject(cause);
        return;
      }
      const store = transaction.objectStore(OUTBOX_STORE_NAME);
      let request: IDBRequest;
      try {
        request = operation(store);
      } catch (cause) {
        reject(cause);
        return;
      }
      request.onsuccess = () => {
        result = request.result as T;
      };
      request.onerror = () => {
        settledError = request.error ?? new Error("Outbox request failed.");
      };
      transaction.oncomplete = () => {
        if (settledError) reject(settledError);
        else resolve(result);
      };
      transaction.onerror = () => {
        reject(
          settledError ??
            transaction.error ??
            new Error("Outbox transaction failed."),
        );
      };
      transaction.onabort = () => {
        reject(
          settledError ??
            transaction.error ??
            new Error("Outbox transaction aborted."),
        );
      };
    });
  }

  return {
    async getAll() {
      return withStore<OutboxEntry[]>("readonly", (store) => store.getAll());
    },
    async put(entry) {
      await withStore<IDBValidKey>("readwrite", (store) => store.put(entry));
    },
    async delete(id) {
      await withStore<undefined>("readwrite", (store) => store.delete(id));
    },
    async clear() {
      await withStore<undefined>("readwrite", (store) => store.clear());
    },
    close() {
      const current = dbPromise;
      dbPromise = null;
      if (current) {
        void current
          .then((database) => database.close())
          .catch(() => {
            // Closing a never-opened/failed handle is a no-op.
          });
      }
    },
  };
}

// ── Storage injection / default resolution ───────────────────────────────

let storageOverride: OutboxStorage | null = null;
let indexedDbFactoryOverride: IDBFactory | null = null;
let defaultStorage: OutboxStorage | null = null;

export function setOutboxStorage(storage: OutboxStorage | null): void {
  if (defaultStorage) defaultStorage.close?.();
  defaultStorage = null;
  storageOverride = storage;
}

export function setOutboxIndexedDBFactory(factory: IDBFactory | null): void {
  if (defaultStorage) defaultStorage.close?.();
  defaultStorage = null;
  indexedDbFactoryOverride = factory;
}

/** Test helper: forget configured storage/factory and close the open handle. */
export function __resetOutboxForTests(): void {
  if (defaultStorage) defaultStorage.close?.();
  defaultStorage = null;
  storageOverride = null;
  indexedDbFactoryOverride = null;
  activeFlush = null;
}

function getStorage(): OutboxStorage {
  if (storageOverride) return storageOverride;
  if (!defaultStorage) {
    const factory =
      indexedDbFactoryOverride ??
      (typeof globalThis !== "undefined" ? globalThis.indexedDB : undefined) ??
      null;
    defaultStorage = factory
      ? createIndexedDbOutboxStorage(factory)
      : createMemoryOutboxStorage();
  }
  return defaultStorage;
}

// ── Queue operations ─────────────────────────────────────────────────────

function compareEntries(a: OutboxEntry, b: OutboxEntry): number {
  return a.createdAt - b.createdAt || a.id.localeCompare(b.id);
}

export async function enqueueOutboxEntry<K extends string, P>(
  kind: K,
  payload: P,
  now?: TimeInput,
): Promise<OutboxEntry<K, P>> {
  if (!kind) throw new Error("An outbox entry kind is required.");
  const createdAt = resolveNow(now);
  const entry: OutboxEntry<K, P> = {
    id: newId(() => createdAt),
    kind,
    payload,
    createdAt,
    attempts: 0,
  };
  const stored = cloneEntry(entry);
  await getStorage().put(stored);
  return cloneEntry(stored);
}

export async function listOutboxEntries(kind?: string): Promise<OutboxEntry[]> {
  const entries = await getStorage().getAll();
  return entries
    .filter((entry) => (kind ? entry.kind === kind : true))
    .sort(compareEntries)
    .map((entry) => cloneEntry(entry));
}

export async function removeOutboxEntry(id: string): Promise<void> {
  await getStorage().delete(id);
}

export async function updateOutboxEntry(
  id: string,
  patch: OutboxEntryPatch,
): Promise<OutboxEntry | null> {
  const storage = getStorage();
  const entries = await storage.getAll();
  const existing = entries.find((entry) => entry.id === id);
  if (!existing) return null;
  const updated: OutboxEntry = {
    ...existing,
    ...patch,
    id: existing.id,
  };
  const stored = cloneEntry(updated);
  await storage.put(stored);
  return cloneEntry(stored);
}

export async function clearOutbox(): Promise<void> {
  await getStorage().clear();
}

// ── Flush ────────────────────────────────────────────────────────────────

export type OutboxFlushHandler = (entry: OutboxEntry) => void | Promise<void>;

export type FlushOutboxOptions = {
  handler: OutboxFlushHandler;
  kinds?: readonly string[];
  now?: TimeInput;
  maxEntries?: number;
};

export type OutboxFlushSummary = {
  processed: number;
  failed: number;
  remaining: number;
};

let activeFlush: Promise<OutboxFlushSummary> | null = null;

function safeErrorMessage(cause: unknown): string {
  let name = "Error";
  let message = "The outbox replay failed.";
  if (cause instanceof Error) {
    const code = (cause as { code?: unknown }).code;
    if (cause.name === "HostedRepositoryError" && typeof code === "string") {
      return `${cause.name}: ${code}`;
    }
    name = cause.name || "Error";
    message = cause.message || message;
  } else if (typeof cause === "string" && cause.trim()) {
    message = cause;
  }
  const cleaned = message
    .replace(/[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi, "[email]")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 160);
  return `${name}: ${cleaned || "replay failed"}`;
}

async function performFlush(options: FlushOutboxOptions): Promise<OutboxFlushSummary> {
  const { handler, kinds } = options;
  const filterKind = (entry: OutboxEntry): boolean =>
    !kinds || kinds.length === 0 || kinds.includes(entry.kind);

  const filtered = (await listOutboxEntries()).filter(filterKind);
  const maxEntries =
    options.maxEntries === undefined
      ? filtered.length
      : Math.max(0, Math.floor(options.maxEntries));
  const queue = filtered.slice(0, maxEntries);

  let processed = 0;
  let failed = 0;

  for (const entry of queue) {
    try {
      await handler(entry);
      await removeOutboxEntry(entry.id);
      processed += 1;
    } catch (cause) {
      failed += 1;
      const attemptAt = resolveNow(options.now);
      const outcome = await updateOutboxEntry(entry.id, {
        attempts: entry.attempts + 1,
        lastAttemptAt: attemptAt,
        lastError: safeErrorMessage(cause),
      });
      if (!outcome) {
        // The entry was removed concurrently (another tab or a late success).
        // Nothing else to do; it is not lost.
        failed -= 1;
        processed += 1;
      }
    }
  }

  const remainingEntries = await listOutboxEntries();
  const remaining = remainingEntries.filter(filterKind).length;
  return { processed, failed, remaining };
}

/**
 * Process queued entries FIFO. Single-flight: concurrent callers share the
 * in-progress flush instead of replaying entries twice in this tab.
 */
export function flushOutbox(
  options: FlushOutboxOptions,
): Promise<OutboxFlushSummary> {
  if (activeFlush) return activeFlush;
  const run = performFlush(options).finally(() => {
    activeFlush = null;
  });
  activeFlush = run;
  return run;
}
