"use client";

/**
 * Account: export everything, delete everything (SPEC §4.3, §13.1).
 *
 * This build runs as a local demo. Export falls back to the browser database
 * when no hosted account endpoint answers, and deletion clears this browser's
 * IndexedDB tables only. The copy never claims a server account was deleted.
 */

import {
  AlertTriangle,
  Download,
  FileUp,
  ShieldCheck,
  Trash2,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";

import { PageFrame, PageHeader } from "@/app/(workspace)/_components/page-frame";
import {
  InlineNote,
  Panel,
  StatusPill,
} from "@/app/(workspace)/settings/_components/section";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useToast } from "@/components/manan/toast";
import { clearAiKey } from "@/lib/ai/manan-ai";
import {
  MANAN_APP_VERSION,
  deleteAllData,
  exportDatabase,
} from "@/lib/db/manan/repositories";
import { dateKey } from "@/lib/dates";
import { CSRF_COOKIE, CSRF_HEADER } from "@/lib/security/constants";

function readCsrfToken(): string | null {
  if (typeof document === "undefined") return null;
  for (const part of document.cookie.split(";")) {
    const trimmed = part.trim();
    const prefix = `${CSRF_COOKIE}=`;
    if (trimmed.startsWith(prefix)) return decodeURIComponent(trimmed.slice(prefix.length));
  }
  return null;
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

export function AccountScreen() {
  const toast = useToast();
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [exportNote, setExportNote] = useState<string | null>(null);

  const [showDelete, setShowDelete] = useState(false);
  const [confirmWord, setConfirmWord] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);
  const [deleted, setDeleted] = useState(false);
  const [hostedDeleted, setHostedDeleted] = useState(false);

  const deleteTriggerRef = useRef<HTMLButtonElement | null>(null);
  const confirmInputRef = useRef<HTMLInputElement | null>(null);
  const deletedStatusRef = useRef<HTMLDivElement | null>(null);
  const restoreTriggerFocus = useRef(false);

  useEffect(() => {
    if (showDelete) {
      confirmInputRef.current?.focus();
    } else if (restoreTriggerFocus.current) {
      restoreTriggerFocus.current = false;
      deleteTriggerRef.current?.focus();
    }
  }, [showDelete]);

  useEffect(() => {
    if (deleted) deletedStatusRef.current?.focus();
  }, [deleted]);

  function closeDelete() {
    restoreTriggerFocus.current = true;
    setShowDelete(false);
    setConfirmWord("");
    setDeleteError(null);
  }

  async function handleExport() {
    setExporting(true);
    setExportError(null);
    setExportNote(null);
    try {
      let payload: unknown = null;
      let fromHostedAccount = false;
      try {
        const response = await fetch("/api/account/export", {
          method: "GET",
          headers: { Accept: "application/json" },
          credentials: "same-origin",
        });
        if (response.ok) {
          const contentType = response.headers.get("content-type") ?? "";
          if (contentType.includes("application/json")) {
            payload = await response.json();
            fromHostedAccount = true;
          }
        }
      } catch {
        // No hosted endpoint or offline. The local demo export still works.
      }

      if (!fromHostedAccount) {
        payload = await exportDatabase();
      }

      const blob = new Blob([JSON.stringify(payload, null, 2)], {
        type: "application/json",
      });
      download(blob, `manan-export-${dateKey()}.json`);
      const note = fromHostedAccount
        ? "Export downloaded from your hosted account."
        : `Export downloaded from this browser's local demo database. Version ${MANAN_APP_VERSION}.`;
      setExportNote(note);
      toast.push({
        title: "Export downloaded",
        description: note,
        tone: "success",
      });
    } catch (cause) {
      setExportError(
        cause instanceof Error ? cause.message : "Could not build the export.",
      );
    } finally {
      setExporting(false);
    }
  }

  async function handleDelete() {
    if (confirmWord !== "DELETE") return;
    setDeleting(true);
    setDeleteError(null);
    try {
      let removedHostedAccount = false;
      try {
        const csrf = readCsrfToken();
        const headers: Record<string, string> = {
          Accept: "application/json",
          "Content-Type": "application/json",
        };
        if (csrf) headers[CSRF_HEADER] = csrf;
        const response = await fetch("/api/account/delete", {
          method: "POST",
          headers,
          credentials: "same-origin",
          body: JSON.stringify({ confirm: "DELETE" }),
        });
        if (response.ok) {
          removedHostedAccount = true;
        } else if (response.status === 401 || response.status === 403) {
          let message = "Sign in to delete a hosted account. Nothing was deleted.";
          try {
            const payload = (await response.json()) as {
              error?: { code?: string; message?: string };
            };
            if (payload?.error?.code === "csrf_failed") {
              message =
                "The page security token was missing or invalid. Reload and try again.";
            } else if (typeof payload?.error?.message === "string") {
              message = payload.error.message;
            }
          } catch {
            // Keep the status-based message.
          }
          setDeleteError(message);
          return;
        }
        // 503/404/405 or a network failure means hosted deletion is not
        // configured here; the local demo path below still clears this browser.
      } catch {
        // Offline or no hosted account endpoint: fall through to local clear.
      }

      await deleteAllData();
      clearAiKey();
      setHostedDeleted(removedHostedAccount);
      setShowDelete(false);
      setConfirmWord("");
      setDeleted(true);
      window.dispatchEvent(new Event("manan:settings-changed"));
      toast.push({
        title: removedHostedAccount
          ? "Hosted account and local data deleted"
          : "Local study data deleted",
        description: removedHostedAccount
          ? "The hosted account was deleted and every table in this browser was cleared. The provider key was forgotten."
          : "Every table in this browser was cleared and the provider key was forgotten. No hosted server account was connected.",
        tone: "warning",
      });
    } catch {
      setDeleteError(
        "Could not delete every local table. Nothing was left half-deleted. Try again or export first.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <PageFrame>
      <PageHeader
        area="Account"
        description="Take your data with you, or clear it from this browser. Both paths tell you exactly where the data lives."
        title="Your account and your data."
      />

      <div className="flex flex-wrap items-center gap-2 text-2xs text-muted-foreground">
        <StatusPill tone="warning">Local demo mode</StatusPill>
        <span className="inline-flex items-center gap-1.5 rounded-full border border-border/70 bg-card/40 px-2.5 py-1">
          <ShieldCheck aria-hidden="true" className="size-3" />
          Hosted account not connected
        </span>
      </div>

      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <p className="flex items-center gap-2 text-sm font-medium">
              <UserRound aria-hidden="true" className="size-4 text-primary" />
              Current mode
            </p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              This build runs without hosted credentials. Your courses, notes, cards, reviews,
              answers, papers, plan blocks and settings live in this browser&apos;s IndexedDB
              database named <span className="font-mono text-xs">manan</span>. If a hosted
              account export endpoint is configured, the export below uses it first and falls
              back to this browser when it is not available.
            </p>
          </div>
          <Link
            className="text-sm text-primary underline-offset-2 hover:underline"
            href="/settings"
          >
            Back to Settings
          </Link>
        </div>
      </Panel>

      <Panel>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <p className="flex items-center gap-2 text-sm font-medium">
              <Download aria-hidden="true" className="size-4 text-primary" />
              Export all data
            </p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              One JSON file with every study table, your settings and exam records. Provider
              keys are never included. Keep it somewhere safe before deleting anything.
            </p>
          </div>
          <Button loading={exporting} onClick={handleExport} type="button">
            <Download aria-hidden="true" />
            Export all data
          </Button>
        </div>
        {exportNote ? (
          <p className="mt-3 text-xs leading-5 text-muted-foreground" role="status">
            {exportNote}
          </p>
        ) : null}
        {exportError ? (
          <p className="mt-3 text-sm text-destructive" role="alert">
            {exportError}
          </p>
        ) : null}
        <p className="mt-4 flex items-start gap-2 border-t border-border/50 pt-3 text-xs leading-5 text-muted-foreground">
          <FileUp aria-hidden="true" className="mt-0.5 size-3.5 shrink-0 text-primary" />
          <span>
            Restore an export, or merge one, from{" "}
            <Link
              className="text-primary underline-offset-2 hover:underline"
              href="/settings#data"
            >
              Settings · Data
            </Link>
            .
          </span>
        </p>
      </Panel>

      <Panel className="border-destructive/30 bg-destructive/5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <p className="flex items-center gap-2 text-sm font-medium text-destructive">
              <AlertTriangle aria-hidden="true" className="size-4" />
              Delete account and all local data
            </p>
            <p className="mt-1 text-sm leading-6 text-muted-foreground">
              This clears every table in this browser, including courses, notes, cards, reviews,
              answers, papers, plan blocks and settings. It also forgets the stored AI provider
              key. It cannot be undone without an export.
            </p>
            <p className="mt-2 text-xs leading-5 text-muted-foreground">
              Local demo note: no hosted server account is connected, so this removes the data
              on this device only. It does not claim to delete a server record.
            </p>
          </div>
          {!showDelete ? (
            <Button
              onClick={() => {
                setDeleted(false);
                setHostedDeleted(false);
                setShowDelete(true);
              }}
              ref={deleteTriggerRef}
              type="button"
              variant="destructive"
            >
              <Trash2 aria-hidden="true" />
              Delete all data
            </Button>
          ) : null}
        </div>

        {showDelete ? (
          <div
            className="mt-4 border-t border-destructive/20 pt-4"
            onKeyDown={(event) => {
              if (event.key === "Escape") closeDelete();
            }}
          >
            <label className="text-xs font-medium" htmlFor="account-delete-confirm">
              Type DELETE in capitals to confirm
            </label>
            <p className="mt-1 text-xs leading-5 text-muted-foreground">
              Export first if you might want this data back. There is no automatic backup.
            </p>
            <div className="mt-2 flex flex-wrap items-center gap-2">
              <Input
                autoComplete="off"
                className="h-9 w-44 font-mono"
                id="account-delete-confirm"
                onChange={(event) => setConfirmWord(event.target.value)}
                ref={confirmInputRef}
                value={confirmWord}
              />
              <Button
                disabled={confirmWord !== "DELETE"}
                loading={deleting}
                onClick={handleDelete}
                type="button"
                variant="destructive"
              >
                Delete everything
              </Button>
              <Button onClick={closeDelete} type="button" variant="ghost">
                Cancel
              </Button>
            </div>
            {deleteError ? (
              <p className="mt-2 text-sm text-destructive" role="alert">
                {deleteError}
              </p>
            ) : null}
          </div>
        ) : null}

        {deleted ? (
          <div
            className="mt-4 rounded-lg border border-border/70 bg-background/60 px-3 py-2 text-xs leading-5 text-foreground outline-none focus-visible:ring-2 focus-visible:ring-ring/60"
            ref={deletedStatusRef}
            role="status"
            tabIndex={-1}
          >
            {hostedDeleted
              ? "Hosted account and local browser data deleted. The provider key was forgotten."
              : "Local study data deleted from this browser. No hosted server account was connected or changed."}
          </div>
        ) : null}
      </Panel>

      <Panel>
        <p className="text-sm font-medium">Privacy and AI notices</p>
        <p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">
          Read what is stored, what a prompt sends to the provider you choose, and how to ask
          for help.
        </p>
        <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm">
          <Link
            className="text-primary underline-offset-2 hover:underline"
            href="/legal/privacy"
          >
            Privacy Policy
          </Link>
          <Link className="text-primary underline-offset-2 hover:underline" href="/legal/ai">
            AI Notice
          </Link>
          <Link className="text-primary underline-offset-2 hover:underline" href="/legal/terms">
            Terms of Service
          </Link>
        </div>
      </Panel>

      <InlineNote tone="warning">
        AI marks are estimates, not official HSC marks. Exporting or deleting study data never
        sends your notes or provider key to Manan.
      </InlineNote>
    </PageFrame>
  );
}
