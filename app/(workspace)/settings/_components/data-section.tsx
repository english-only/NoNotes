"use client";

/**
 * Data controls (SPEC [17.3], R-2): one export file, one import that changes
 * nothing when it fails, storage health, and a typed-confirmation delete.
 */

import { AlertTriangle, Database, Download, FileUp, HardDrive, UserRound } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import {
  InlineNote,
  Panel,
  SettingsSection,
  StatusPill,
  formatBytes,
} from "@/app/(workspace)/settings/_components/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/manan/toast";
import {
  MANAN_APP_VERSION,
  countRows,
  deleteAllData,
  exportDatabase,
  getStorageEstimate,
  importDatabase,
  requestPersistentStorage,
  type MananExport,
} from "@/lib/db/manan/repositories";
import { clearAiKey } from "@/lib/ai/manan-ai";
import { dateKey } from "@/lib/dates";

const TABLE_LABELS: Record<string, string> = {
  courses: "Courses",
  topics: "Topics",
  notes: "Notes",
  noteRevisions: "Note revisions",
  sources: "Sources",
  chunks: "Passages",
  papers: "Papers",
  questions: "Questions",
  answers: "Answers",
  cards: "Cards",
  reviewLogs: "Reviews",
  studySessions: "Study sessions",
  planBlocks: "Plan blocks",
  tutorThreads: "Tutor threads",
  tutorMessages: "Tutor messages",
  practiceSessions: "Practice sessions",
  examAttempts: "Exam attempts",
  progress: "Syllabus progress",
  syllabusVersions: "Syllabus documents",
  meta: "Settings and exams",
};

const COUNT_KEYS = [
  "courses",
  "topics",
  "notes",
  "sources",
  "chunks",
  "cards",
  "reviewLogs",
  "questions",
  "answers",
  "planBlocks",
  "studySessions",
] as const;

function parseExport(text: string): MananExport {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error("That file is not valid JSON.");
  }
  const candidate = parsed as Partial<MananExport> | null;
  if (!candidate || candidate.format !== "manan-export") {
    throw new Error("That file is not a Manan export.");
  }
  if (
    typeof candidate.schemaVersion !== "number" ||
    !candidate.tables ||
    typeof candidate.tables !== "object"
  ) {
    throw new Error("That export is missing its table data.");
  }
  return candidate as MananExport;
}

function download(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.rel = "noreferrer";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function DataSection() {
  const toast = useToast();
  const [counts, setCounts] = useState<Record<string, number> | null>(null);
  const [storage, setStorage] = useState<{
    usage: number;
    quota: number;
    persisted: boolean;
  } | null>(null);
  const [busy, setBusy] = useState<"export" | "import" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [preview, setPreview] = useState<{
    data: MananExport;
    summary: Array<[string, number]>;
    fileName: string;
  } | null>(null);
  const [mode, setMode] = useState<"replace" | "merge">("replace");
  const [showDelete, setShowDelete] = useState(false);
  const [deleteWord, setDeleteWord] = useState("");
  const [deleting, setDeleting] = useState(false);

  const refresh = useCallback(async () => {
    try {
      const [rows, estimate] = await Promise.all([countRows(), getStorageEstimate()]);
      setCounts(rows as Record<string, number>);
      setStorage(estimate);
    } catch {
      setError("This browser did not let Manan read its storage.");
    }
  }, []);

  useEffect(() => {
    // Ask once for persistent storage, then report what the browser allows.
    void requestPersistentStorage().finally(() => void refresh());
  }, [refresh]);

  async function handleExport() {
    setBusy("export");
    setError(null);
    try {
      const data = await exportDatabase();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      download(blob, `manan-export-${dateKey()}.json`);
      toast.push({
        title: "Export downloaded",
        description: `One file with every study table and your settings. Version ${MANAN_APP_VERSION}.`,
        tone: "success",
      });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not build the export.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleFile(file: File | undefined) {
    if (!file) return;
    setError(null);
    setPreview(null);
    try {
      const data = parseExport(await file.text());
      const summary = Object.entries(data.tables)
        .map(
          ([name, rows]) =>
            [TABLE_LABELS[name] ?? name, Array.isArray(rows) ? rows.length : 0] as [
              string,
              number,
            ],
        )
        .filter(([, count]) => count > 0);
      setPreview({ data, summary, fileName: file.name });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "Could not read that export.",
      );
    }
  }

  async function handleImport() {
    if (!preview) return;
    setBusy("import");
    setError(null);
    try {
      const result = await importDatabase(preview.data, { mode });
      setPreview(null);
      await refresh();
      window.dispatchEvent(new Event("manan:settings-changed"));
      toast.push({
        title: `Imported ${result.imported.toLocaleString()} records`,
        description:
          result.skipped > 0
            ? `${result.skipped.toLocaleString()} existing or invalid records were skipped.`
            : "Your library and study record are back.",
        tone: "success",
      });
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : "The import did not complete.",
      );
    } finally {
      setBusy(null);
    }
  }

  async function handleDelete() {
    if (deleteWord !== "DELETE") return;
    setDeleting(true);
    setError(null);
    try {
      await deleteAllData();
      clearAiKey();
      setShowDelete(false);
      setDeleteWord("");
      await refresh();
      window.dispatchEvent(new Event("manan:settings-changed"));
      toast.push({
        title: "All study data deleted",
        description: "The provider key was forgotten too. Export first next time.",
        tone: "warning",
      });
    } catch {
      setError("Could not delete every table. Nothing was left half-deleted.");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <SettingsSection
      description="One export holds every table and your settings. An import never loses a record to a silent overwrite; you choose replace or merge."
      id="data"
      index="06"
      title="Data"
    >
      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium">
              <Database aria-hidden="true" className="size-4 text-primary" />
              Export everything
            </p>
            <p className="mt-1 max-w-md text-xs leading-5 text-muted-foreground">
              One JSON file: courses, topics, notes, sources, cards, reviews,
              questions, papers, plan blocks, tutor threads, settings and exams.
              Provider keys are never included.
            </p>
            <p className="mt-2 flex items-center gap-1.5 text-xs">
              <UserRound aria-hidden="true" className="size-3.5 text-primary" />
              <Link
                className="text-primary underline underline-offset-2 hover:text-foreground"
                href="/account"
              >
                Account page: export and account deletion
              </Link>
            </p>
          </div>
          <Button
            loading={busy === "export"}
            onClick={handleExport}
            type="button"
            variant="outline"
          >
            <Download aria-hidden="true" />
            Export everything
          </Button>
        </div>

        <div className="mt-4 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-border/50 pt-4 sm:grid-cols-3">
          {COUNT_KEYS.map((key) => (
            <div className="flex items-baseline justify-between gap-2" key={key}>
              <span className="text-xs text-muted-foreground">
                {TABLE_LABELS[key] ?? key}
              </span>
              <span className="font-mono text-xs tabular-nums text-foreground">
                {counts ? (counts[key] ?? 0).toLocaleString() : "—"}
              </span>
            </div>
          ))}
        </div>
      </Panel>

      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium">
              <FileUp aria-hidden="true" className="size-4 text-primary" />
              Import an export
            </p>
            <p className="mt-1 max-w-md text-xs leading-5 text-muted-foreground">
              Manan shows the counts first. Replace clears the tables, then writes
              the file in one transaction. Merge keeps what you have and adds the
              rest.
            </p>
          </div>
          <label className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-2.5 text-sm font-medium hover:bg-muted focus-within:ring-3 focus-within:ring-ring/50">
            <FileUp aria-hidden="true" className="size-4" />
            Choose file
            <input
              accept="application/json,.json"
              aria-label="Choose a Manan export to import"
              className="sr-only"
              onChange={(event) => {
                void handleFile(event.target.files?.[0]);
                event.target.value = "";
              }}
              type="file"
            />
          </label>
        </div>

        {preview ? (
          <div className="mt-4 rounded-lg border border-border/70 bg-background/60 p-3">
            <p className="text-xs font-medium">
              {preview.fileName} · schema v{preview.data.schemaVersion} · app{" "}
              {preview.data.appVersion}
            </p>
            <ul className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 sm:grid-cols-3">
              {preview.summary.slice(0, 12).map(([label, count]) => (
                <li
                  className="flex items-baseline justify-between gap-2 text-2xs text-muted-foreground"
                  key={label}
                >
                  <span>{label}</span>
                  <span className="font-mono tabular-nums">{count}</span>
                </li>
              ))}
            </ul>

            <fieldset className="mt-3">
              <legend className="text-xs font-medium">Import mode</legend>
              <div className="mt-1.5 flex flex-wrap gap-4">
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    checked={mode === "replace"}
                    name="import-mode"
                    onChange={() => setMode("replace")}
                    type="radio"
                  />
                  Replace everything
                </label>
                <label className="flex items-center gap-1.5 text-xs">
                  <input
                    checked={mode === "merge"}
                    name="import-mode"
                    onChange={() => setMode("merge")}
                    type="radio"
                  />
                  Merge, keep existing
                </label>
              </div>
            </fieldset>

            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                loading={busy === "import"}
                onClick={handleImport}
                type="button"
              >
                {mode === "replace" ? "Import and replace" : "Import and merge"}
              </Button>
              <Button onClick={() => setPreview(null)} type="button" variant="ghost">
                Cancel
              </Button>
            </div>
          </div>
        ) : null}
      </Panel>

      <Panel>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium">
              <HardDrive aria-hidden="true" className="size-4 text-primary" />
              Storage on this device
            </p>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              In this local demo, study data lives in IndexedDB in this browser.
              No hosted account sync is connected in this build.
            </p>
          </div>
          <StatusPill tone={storage?.persisted ? "ready" : "neutral"}>
            {storage?.persisted ? "Persistent storage" : "Best effort"}
          </StatusPill>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-border/50 pt-3 sm:grid-cols-3">
          <div>
            <dt className="text-2xs text-muted-foreground">Used</dt>
            <dd className="mt-0.5 font-mono text-sm tabular-nums">
              {storage ? formatBytes(storage.usage) : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-2xs text-muted-foreground">Available</dt>
            <dd className="mt-0.5 font-mono text-sm tabular-nums">
              {storage ? formatBytes(storage.quota) : "—"}
            </dd>
          </div>
          <div>
            <dt className="text-2xs text-muted-foreground">Records</dt>
            <dd className="mt-0.5 font-mono text-sm tabular-nums">
              {counts
                ? Object.values(counts)
                    .reduce((sum, count) => sum + count, 0)
                    .toLocaleString()
                : "—"}
            </dd>
          </div>
        </dl>
      </Panel>

      <Panel className="border-destructive/30 bg-destructive/5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <p className="flex items-center gap-2 text-sm font-medium text-destructive">
              <AlertTriangle aria-hidden="true" className="size-4" />
              Delete all data
            </p>
            <p className="mt-1 max-w-md text-xs leading-5 text-muted-foreground">
              This clears every table, including your courses, notes and reviews.
              It also forgets the key. It cannot be undone without an export.
            </p>
          </div>
          {!showDelete ? (
            <Button onClick={() => setShowDelete(true)} type="button" variant="destructive">
              Delete all data
            </Button>
          ) : null}
        </div>

        {showDelete ? (
          <div className="mt-4 border-t border-destructive/20 pt-3">
            <label className="text-xs font-medium" htmlFor="delete-confirm">
              Type DELETE to confirm
            </label>
            <div className="mt-1.5 flex flex-wrap items-center gap-2">
              <Input
                autoComplete="off"
                className="h-8 w-40 font-mono"
                id="delete-confirm"
                onChange={(event) => setDeleteWord(event.target.value)}
                value={deleteWord}
              />
              <Button
                disabled={deleteWord !== "DELETE"}
                loading={deleting}
                onClick={handleDelete}
                type="button"
                variant="destructive"
              >
                Delete everything
              </Button>
              <Button
                onClick={() => {
                  setShowDelete(false);
                  setDeleteWord("");
                }}
                type="button"
                variant="ghost"
              >
                Cancel
              </Button>
            </div>
          </div>
        ) : null}
      </Panel>

      <InlineNote tone="warning">
        Marks are estimates. Manan records every AI mark as an estimate and keeps
        the raw response for audit. A failed AI call never deletes an answer.
      </InlineNote>

      {error ? (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      ) : null}
    </SettingsSection>
  );
}
