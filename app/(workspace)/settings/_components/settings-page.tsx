"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Download, Upload, AlertTriangle, Database, RefreshCw } from "lucide-react";

import { Button } from "@/components/ui/button";
import { AiProviderSection } from "@/app/(workspace)/settings/_components/ai-provider-section";
import {
  exportAllData,
  downloadExport,
} from "@/lib/data-export";
import {
  validateImport,
  importData,
  parseImportFile,
  clearAllData,
  getStorageInfo,
  type ImportMode,
  type ImportProgress,
} from "@/lib/data-import";

export function SettingsPage() {
  // ── Export state ─────────────────────────────────────────────────
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);

  const handleExport = useCallback(async () => {
    setExporting(true);
    setExportError(null);
    try {
      const data = await exportAllData();
      downloadExport(data);
    } catch (err) {
      setExportError(
        err instanceof Error ? err.message : "Could not export your data.",
      );
    } finally {
      setExporting(false);
    }
  }, []);

  // ── Import state ─────────────────────────────────────────────────
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importPreview, setImportPreview] = useState<{
    data: unknown;
    validation: Awaited<ReturnType<typeof validateImport>>;
  } | null>(null);
  const [importing, setImporting] = useState(false);
  const [importProgress, setImportProgress] = useState<ImportProgress | null>(null);
  const [importResult, setImportResult] = useState<string | null>(null);
  const [importMode, setImportMode] = useState<ImportMode>("merge");

  const handleFileSelect = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setImportResult(null);
    try {
      const parsed = await parseImportFile(file);
      const validation = await validateImport(parsed);
      setImportPreview({ data: parsed, validation });
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to read file.";
      setImportResult(`Error: ${message}`);
    }

    // Reset input so re-selecting the same file triggers change
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, []);

  const handleImportConfirm = useCallback(async () => {
    if (!importPreview) return;

    setImporting(true);
    setImportProgress({ step: "Preparing import", current: 0, total: 0 });
    setImportResult(null);
    try {
      const result = await importData(importPreview.data, importMode, setImportProgress);
      if (result.success) {
        const s = result.imported;
        setImportResult(
          `Imported ${s.courses} courses, ${s.decks} decks, ${s.flashcards} cards, ` +
          `${s.reviewLogs} reviews, ${s.sources} sources, ${s.chunks} chunks, ` +
          `${s.feynmanAttempts} Feynman attempts.`,
        );
        setImportPreview(null);
        // Reload to reflect new data
        window.location.reload();
      } else {
        setImportResult(`Import failed: ${result.errors.join("; ")}`);
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : "Unknown error.";
      setImportResult(`Import failed: ${message}`);
    } finally {
      setImporting(false);
      setImportProgress(null);
    }
  }, [importPreview, importMode]);

  const handleImportCancel = useCallback(() => {
    setImportPreview(null);
    setImportResult(null);
  }, []);

  // ── Storage info ─────────────────────────────────────────────────
  const [storageInfo, setStorageInfo] = useState<{
    tables: Record<string, number>;
    totalRecords: number;
  } | null>(null);

  useEffect(() => {
    let cancelled = false;
    void getStorageInfo().then((info) => {
      if (!cancelled) setStorageInfo(info);
    });
    return () => { cancelled = true; };
  }, [importResult]); // Refresh after import

  // ── Data reset ───────────────────────────────────────────────────
  const [resetConfirm, setResetConfirm] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [resetError, setResetError] = useState<string | null>(null);

  const handleReset = useCallback(async () => {
    if (!resetConfirm) {
      setResetConfirm(true);
      return;
    }
    setResetting(true);
    setResetError(null);
    try {
      await clearAllData();
      window.location.reload();
    } catch (err) {
      setResetError(
        err instanceof Error ? err.message : "Could not reset your data.",
      );
      setResetting(false);
    }
  }, [resetConfirm]);

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-8 px-4 py-8 sm:px-6 sm:py-10 lg:px-8 lg:py-12">
      <header className="max-w-2xl">
        <h1 className="font-heading text-2xl font-semibold tracking-[-0.03em] text-foreground sm:text-3xl">
          Settings
        </h1>
        <p className="mt-2 text-sm leading-6 text-muted-foreground">
          AI providers, data portability, storage, and privacy.
        </p>
      </header>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.65fr)_minmax(19rem,1fr)]">
        <div className="min-w-0">
          {/* ── AI Provider ────────────────────────────────────────── */}
          <AiProviderSection />
        </div>
        <aside aria-label="Data and privacy settings" className="flex min-w-0 flex-col gap-8 lg:pt-6">

      {/* ── Data Export ──────────────────────────────────────────── */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Download aria-hidden="true" className="size-5 text-primary" />
          <div>
            <h2 className="font-heading text-lg font-semibold">Export Data</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Download all study data as JSON, including reviews and sources.
              Keys are never included.
            </p>
          </div>
        </div>

        <div className="mt-6">
          <Button
            disabled={exporting}
            onClick={handleExport}
            variant="outline"
          >
            {exporting ? (
              <RefreshCw aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <Download aria-hidden="true" className="size-4" />
            )}
            {exporting ? "Exporting..." : "Export all data"}
          </Button>
          {exportError && (
            <p className="mt-3 text-sm text-destructive" role="alert">
              {exportError}
            </p>
          )}
        </div>
      </section>

      {/* ── Data Import ──────────────────────────────────────────── */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Upload aria-hidden="true" className="size-5 text-primary" />
          <div>
            <h2 className="font-heading text-lg font-semibold">Import Data</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Restore a NoNotes JSON export. Choose merge or replace.
            </p>
          </div>
        </div>

        <div className="mt-6 flex flex-col gap-4">
          <input
            ref={fileInputRef}
            accept=".json"
            aria-label="Select JSON file to import"
            className="hidden"
            onChange={handleFileSelect}
            type="file"
          />

          {!importPreview ? (
            <Button
              onClick={() => fileInputRef.current?.click()}
              variant="outline"
            >
              <Upload aria-hidden="true" className="size-4" />
              Choose JSON file
            </Button>
          ) : (
            <div className="flex flex-col gap-4">
              {/* Preview */}
              <div className="rounded-md border border-border/50 bg-muted/30 p-4">
                <h3 className="text-sm font-medium">Import Preview</h3>
                {importPreview.validation.valid ? (
                  <div className="mt-2 text-sm text-muted-foreground">
                    <p>Found:</p>
                    <ul className="mt-1 list-inside list-disc">
                      {importPreview.validation.summary.courses > 0 && (
                        <li>{importPreview.validation.summary.courses} course(s)</li>
                      )}
                      {importPreview.validation.summary.decks > 0 && (
                        <li>{importPreview.validation.summary.decks} deck(s)</li>
                      )}
                      {importPreview.validation.summary.flashcards > 0 && (
                        <li>{importPreview.validation.summary.flashcards} flashcard(s)</li>
                      )}
                      {importPreview.validation.summary.reviewLogs > 0 && (
                        <li>{importPreview.validation.summary.reviewLogs} review log(s)</li>
                      )}
                      {importPreview.validation.summary.sources > 0 && (
                        <li>{importPreview.validation.summary.sources} source(s)</li>
                      )}
                      {importPreview.validation.summary.chunks > 0 && (
                        <li>{importPreview.validation.summary.chunks} chunk(s)</li>
                      )}
                      {importPreview.validation.summary.feynmanAttempts > 0 && (
                        <li>{importPreview.validation.summary.feynmanAttempts} Feynman attempt(s)</li>
                      )}
                    </ul>
                  </div>
                ) : (
                  <div className="mt-2 text-sm text-destructive">
                    {importPreview.validation.errors.map((e, i) => (
                      <p key={i}>{e}</p>
                    ))}
                  </div>
                )}

                {importPreview.validation.warnings.length > 0 && (
                  <div className="mt-2 text-sm text-warning">
                    {importPreview.validation.warnings.map((w, i) => (
                      <p key={i}>{w}</p>
                    ))}
                  </div>
                )}
              </div>

              {/* Mode selector */}
              {importPreview.validation.valid && (
                <div className="flex flex-col gap-2">
                  <label className="text-sm font-medium">Import mode</label>
                  <div className="flex gap-4">
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        checked={importMode === "merge"}
                        name="importMode"
                        onChange={() => setImportMode("merge")}
                        type="radio"
                      />
                      Merge (add new, skip existing)
                    </label>
                    <label className="flex items-center gap-2 text-sm">
                      <input
                        checked={importMode === "replace"}
                        name="importMode"
                        onChange={() => setImportMode("replace")}
                        type="radio"
                      />
                      Replace (clear all, then import)
                    </label>
                  </div>
                </div>
              )}

              {/* Actions */}
              <div className="flex gap-2">
                <Button
                  disabled={!importPreview.validation.valid || importing}
                  onClick={handleImportConfirm}
                  variant="default"
                >
                  {importing ? "Importing..." : "Confirm import"}
                </Button>
                <Button onClick={handleImportCancel} variant="ghost">
                  Cancel
                </Button>
              </div>
              {importing && importProgress && (
                <p className="text-sm text-muted-foreground" role="status">
                  {importProgress.step}
                  {importProgress.total > 0
                    ? ` (${importProgress.current}/${importProgress.total})`
                    : "…"}
                </p>
              )}
            </div>
          )}

          {importResult && (
            <p                  className={`text-sm ${importResult.startsWith("Error") || importResult.startsWith("Import failed") ? "text-destructive" : "text-success"}`}
              role="status"
            >
              {importResult}
            </p>
          )}
        </div>
      </section>

      {/* ── Storage ──────────────────────────────────────────────── */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <Database aria-hidden="true" className="size-5 text-primary" />
          <div>
            <h2 className="font-heading text-lg font-semibold">Storage</h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Study data stays in this browser via IndexedDB.
            </p>
          </div>
        </div>

        {storageInfo && (
          <div className="mt-6">
            <div className="grid grid-cols-2 gap-3 text-sm">
              {Object.entries(storageInfo.tables).map(([table, count]) => (
                <div key={table} className="flex flex-col">
                  <span className="text-xs text-muted-foreground">
                    {table.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}
                  </span>
                  <span className="font-medium">{count.toLocaleString()}</span>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted-foreground">
              Total: {storageInfo.totalRecords.toLocaleString()} records
            </p>
          </div>
        )}
      </section>

      {/* ── Danger Zone ──────────────────────────────────────────── */}
      <section className="flex flex-col gap-3">
        <div className="flex items-center gap-3">
          <AlertTriangle aria-hidden="true" className="size-5 text-destructive" />
          <div>
            <h2 className="font-heading text-lg font-semibold text-destructive">
              Danger Zone
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              Permanently delete all study data. This cannot be undone.
            </p>
          </div>
        </div>

        <div className="mt-6">
          <Button
            disabled={resetting}
            onClick={handleReset}
            variant="destructive"
          >
            {resetting
              ? "Deleting…"
              : resetConfirm
                ? "Confirm delete all data"
                : "Delete all data"}
          </Button>
          {resetConfirm && (
            <Button
              className="ml-2"
              onClick={() => setResetConfirm(false)}
              variant="ghost"
            >
              Cancel
            </Button>
          )}
          {resetError && (
            <p className="mt-3 text-sm text-destructive" role="alert">
              {resetError}
            </p>
          )}
        </div>
      </section>

      {/* ── Privacy ──────────────────────────────────────────────── */}
      <section className="flex flex-col gap-3">
        <h2 className="font-heading text-lg font-semibold">Privacy</h2>
        <div className="mt-4 flex flex-col gap-3 text-sm text-muted-foreground">
          <p>
            Provider keys are encrypted in this browser and sent only to your
            chosen provider. No study data or keys reach NoNotes servers.
          </p>
        </div>
      </section>
        </aside>
      </div>
    </div>
  );
}
