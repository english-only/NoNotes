/** @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  exportDatabase: vi.fn(),
  importDatabase: vi.fn(),
  countRows: vi.fn(),
  getStorageEstimate: vi.fn(),
  deleteAllData: vi.fn(),
  requestPersistentStorage: vi.fn(),
  clearAiKey: vi.fn(),
}));

vi.mock("@/lib/auth/config", () => ({
  isSupabaseConfigured: () => true,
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

import { CSRF_HEADER } from "@/lib/security/constants";

import { DataSection } from "./data-section";

const HOSTED_EXPORT = {
  format: "manan-export/v2",
  exportedAt: "2026-01-01T00:00:00.000Z",
  user: { id: "user-1", email: "u@example.com", name: "U" },
  data: {
    notes: [{ id: "note-1", title: "Note" }],
    cards: [{ id: "card-1" }],
  },
  media: [{ assetId: "asset-1", mimeType: "image/png", base64: "AAAA" }],
};

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  document.cookie = "manan-csrf=hosted-csrf";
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
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("DataSection hosted mode", () => {
  it("does not read or present local Dexie counts as hosted data", async () => {
    render(<DataSection />);
    expect(await screen.findByText("Hosted account")).toBeInTheDocument();
    expect(
      screen.getByText(/Hosted account counts are included in the downloaded export/i),
    ).toBeInTheDocument();
    expect(mocks.countRows).not.toHaveBeenCalled();
    expect(mocks.requestPersistentStorage).not.toHaveBeenCalled();
    expect(mocks.exportDatabase).not.toHaveBeenCalled();
  });

  it("exports through the hosted account route and downloads the v2 JSON", async () => {
    const fetchMock = vi
      .fn<typeof fetch>()
      .mockResolvedValueOnce(jsonResponse(HOSTED_EXPORT));
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<DataSection />);

    await user.click(screen.getByRole("button", { name: /Export everything/i }));
    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalled());

    expect(fetchMock).toHaveBeenCalledWith(
      "/api/account/export",
      expect.objectContaining({ method: "GET", credentials: "same-origin" }),
    );
    const blob = vi.mocked(URL.createObjectURL).mock.calls[0][0] as Blob;
    const parsed = JSON.parse(await readBlob(blob)) as { format: string };
    expect(parsed.format).toBe("manan-export/v2");
    expect(mocks.exportDatabase).not.toHaveBeenCalled();
  });

  it("previews and imports a hosted export through the server route with CSRF", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse(
        {
          imported: { notes: 1, cards: 1 },
          skippedConflicts: 0,
          mediaImported: 1,
          mode: "replace",
        },
        200,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<DataSection />);

    const input = screen.getByLabelText("Choose a Manan export to import");
    const file = new File([JSON.stringify(HOSTED_EXPORT)], "hosted-export.json", {
      type: "application/json",
    });
    await user.upload(input, file);

    expect(await screen.findByText(/hosted export v2/i)).toBeInTheDocument();
    expect(screen.getByText("Media files")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Import and replace" }));

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/account/import");
    expect(init).toMatchObject({ method: "POST", credentials: "same-origin" });
    expect((init?.headers as Record<string, string>)[CSRF_HEADER]).toBe(
      "hosted-csrf",
    );
    const body = JSON.parse(String(init?.body)) as {
      mode: string;
      data: { notes: unknown[] };
    };
    expect(body.mode).toBe("replace");
    expect(body.data.notes).toHaveLength(1);
    expect(mocks.importDatabase).not.toHaveBeenCalled();
  });

  it("refuses to send a local demo export to the hosted importer", async () => {
    const fetchMock = vi.fn<typeof fetch>();
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<DataSection />);

    const input = screen.getByLabelText("Choose a Manan export to import");
    const localExport = {
      format: "manan-export",
      schemaVersion: 1,
      appVersion: "1.0.0",
      exportedAt: 0,
      tables: { courses: [{ id: "c1" }] },
    };
    await user.upload(
      input,
      new File([JSON.stringify(localExport)], "local.json", {
        type: "application/json",
      }),
    );
    await screen.findByText(/schema v1/i);
    await user.click(screen.getByRole("button", { name: "Import and replace" }));
    expect(
      await screen.findByText(/local demo export/i),
    ).toBeInTheDocument();
    expect(fetchMock).not.toHaveBeenCalled();
    expect(mocks.importDatabase).not.toHaveBeenCalled();
  });

  it("deletes hosted study data through the confirmed route and keeps the account", async () => {
    const fetchMock = vi.fn<typeof fetch>().mockResolvedValueOnce(
      jsonResponse(
        { ok: true, counts: { notes: 1 }, storageObjectsRemoved: 1 },
        200,
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<DataSection />);

    await user.click(screen.getByRole("button", { name: "Delete all data" }));
    const confirm = await screen.findByRole("button", {
      name: "Delete everything",
    });
    expect(confirm).toBeDisabled();
    await user.type(screen.getByLabelText("Type DELETE to confirm"), "DELETE");
    await user.click(confirm);

    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("/api/account/data/delete");
    expect(init).toMatchObject({ method: "POST", credentials: "same-origin" });
    expect((init?.headers as Record<string, string>)[CSRF_HEADER]).toBe(
      "hosted-csrf",
    );
    expect(JSON.parse(String(init?.body))).toEqual({ confirm: "DELETE" });
    expect(mocks.deleteAllData).not.toHaveBeenCalled();
    expect(mocks.clearAiKey).toHaveBeenCalled();
  });
});
