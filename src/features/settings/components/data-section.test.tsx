/** @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const envelope = {
  format: "manan-export" as const,
  schemaVersion: 1,
  appVersion: "1.0.0",
  exportedAt: 0,
  tables: {
    courses: [{ id: "c1" }, { id: "c2" }],
    notes: [{ id: "n1" }],
  },
};

const mocks = vi.hoisted(() => ({
  exportDatabase: vi.fn(),
  importDatabase: vi.fn(),
  countRows: vi.fn(),
  getStorageEstimate: vi.fn(),
  deleteAllData: vi.fn(),
  requestPersistentStorage: vi.fn(),
  clearAiKey: vi.fn(),
}));

vi.mock("@/lib/database/manan/repositories", () => ({
  MANAN_APP_VERSION: "1.0.0",
  exportDatabase: mocks.exportDatabase,
  importDatabase: mocks.importDatabase,
  countRows: mocks.countRows,
  getStorageEstimate: mocks.getStorageEstimate,
  deleteAllData: mocks.deleteAllData,
  requestPersistentStorage: mocks.requestPersistentStorage,
}));

vi.mock("@/lib/ai/manan-ai", () => ({
  clearAiKey: mocks.clearAiKey,
}));

import { DataSection } from "./data-section";

function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

describe("DataSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.exportDatabase.mockResolvedValue(envelope);
    mocks.importDatabase.mockResolvedValue({ imported: 3, skipped: 0 });
    mocks.countRows.mockResolvedValue({ courses: 2, notes: 1 });
    mocks.getStorageEstimate.mockResolvedValue({
      usage: 1024,
      quota: 10_000,
      persisted: true,
    });
    mocks.deleteAllData.mockResolvedValue(undefined);
    mocks.requestPersistentStorage.mockResolvedValue(true);

    Object.defineProperty(URL, "createObjectURL", {
      configurable: true,
      value: vi.fn(() => "blob:mock"),
    });
    Object.defineProperty(URL, "revokeObjectURL", {
      configurable: true,
      value: vi.fn(),
    });
    vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("exports a valid Manan envelope and shows the record counts", async () => {
    const user = userEvent.setup();
    render(<DataSection />);

    await waitFor(() => expect(mocks.countRows).toHaveBeenCalled());
    expect(screen.getByText("Persistent storage")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Export everything/i }));
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalled());

    const blob = vi.mocked(URL.createObjectURL).mock.calls[0][0] as Blob;
    const parsed = JSON.parse(await readBlob(blob)) as { format: string };
    expect(parsed.format).toBe("manan-export");
    expect(mocks.exportDatabase).toHaveBeenCalledTimes(1);
  });

  it("previews an import and confirms with the chosen mode", async () => {
    const user = userEvent.setup();
    render(<DataSection />);

    const input = screen.getByLabelText("Choose a Manan export to import");
    const file = new File([JSON.stringify(envelope)], "manan-export.json", {
      type: "application/json",
    });
    await user.upload(input, file);

    expect(await screen.findByText(/schema v1/i)).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Import and replace" }));
    await waitFor(() =>
      expect(mocks.importDatabase).toHaveBeenCalledWith(envelope, { mode: "replace" }),
    );
  });

  it("requires the exact word DELETE before it removes anything", async () => {
    const user = userEvent.setup();
    render(<DataSection />);

    await user.click(screen.getByRole("button", { name: "Delete all data" }));
    const confirm = await screen.findByRole("button", { name: "Delete everything" });
    expect(confirm).toBeDisabled();

    const input = screen.getByLabelText("Type DELETE to confirm");
    await user.type(input, "delete");
    expect(confirm).toBeDisabled();

    await user.clear(input);
    await user.type(input, "DELETE");
    expect(confirm).toBeEnabled();
    await user.click(confirm);

    await waitFor(() => expect(mocks.deleteAllData).toHaveBeenCalledTimes(1));
    expect(mocks.clearAiKey).toHaveBeenCalled();
  });
});
