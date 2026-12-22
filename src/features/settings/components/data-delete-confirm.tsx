"use client";

import { useState } from "react";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { clearAiKey } from "@/lib/ai/manan-ai";
import { deleteHostedAccountData } from "@/lib/database/hosted/account-data";
import { deleteAllData } from "@/lib/database/manan/repositories";

/**
 * The typed-confirmation delete control, split out so the initial Settings
 * route does not ship it until the learner actually asks to delete data.
 */
export function DataDeleteConfirm({
  hosted = false,
  onCancel,
  onDeleted,
  onError,
}: {
  hosted?: boolean;
  onCancel: () => void;
  onDeleted: () => Promise<void> | void;
  onError: (message: string | null) => void;
}) {
  const [deleteWord, setDeleteWord] = useState("");
  const [deleting, setDeleting] = useState(false);

  async function handleDelete() {
    if (deleteWord !== "DELETE") return;
    setDeleting(true);
    onError(null);
    try {
      if (hosted) {
        await deleteHostedAccountData();
      } else {
        await deleteAllData();
      }
      clearAiKey();
      await onDeleted();
    } catch (cause) {
      onError(
        hosted
          ? cause instanceof Error && typeof cause.message === "string"
            ? cause.message
            : "Could not delete your hosted data. Try again."
          : "Could not delete every table. Nothing was left half-deleted.",
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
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
        <Button onClick={onCancel} type="button" variant="ghost">
          Cancel
        </Button>
      </div>
    </div>
  );
}
