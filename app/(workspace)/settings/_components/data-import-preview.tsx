"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { importDatabase, type MananExport } from "@/lib/db/manan/repositories";

/**
 * Preview + mode chooser for an import, split out so the initial Settings
 * route does not ship import code until a file has been chosen.
 */
export function DataImportPreview({
  preview,
  onImported,
  onCancel,
  onError,
}: {
  preview: {
    data: MananExport;
    summary: Array<[string, number]>;
    fileName: string;
  };
  onImported: (result: { imported: number; skipped: number }) => Promise<void> | void;
  onCancel: () => void;
  onError: (message: string | null) => void;
}) {
  const [mode, setMode] = useState<"replace" | "merge">("replace");
  const [busy, setBusy] = useState(false);

  async function handleImport() {
    setBusy(true);
    onError(null);
    try {
      const result = await importDatabase(preview.data, { mode });
      await onImported(result);
    } catch (cause) {
      onError(
        cause instanceof Error ? cause.message : "The import did not complete.",
      );
    } finally {
      setBusy(false);
    }
  }

  return (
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
        <Button loading={busy} onClick={handleImport} type="button">
          {mode === "replace" ? "Import and replace" : "Import and merge"}
        </Button>
        <Button onClick={onCancel} type="button" variant="ghost">
          Cancel
        </Button>
      </div>
    </div>
  );
}
