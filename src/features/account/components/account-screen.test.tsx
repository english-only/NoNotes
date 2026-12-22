/** @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  exportDatabase: vi.fn(),
  deleteAllData: vi.fn(),
  clearAiKey: vi.fn(),
}));

vi.mock("@/lib/database/manan/repositories", () => ({
  MANAN_APP_VERSION: "1.0.0",
  exportDatabase: mocks.exportDatabase,
  deleteAllData: mocks.deleteAllData,
}));

vi.mock("@/lib/ai/manan-ai", () => ({
  clearAiKey: mocks.clearAiKey,
}));

import { AccountScreen } from "./account-screen";

const envelope = {
  format: "manan-export",
  schemaVersion: 1,
  appVersion: "1.0.0",
  exportedAt: 0,
  tables: { courses: [{ id: "c1" }] },
};

function readBlob(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(blob);
  });
}

describe("AccountScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: false,
        status: 503,
        headers: new Headers(),
        json: async () => ({}),
      })),
    );
    mocks.exportDatabase.mockResolvedValue(envelope);
    mocks.deleteAllData.mockResolvedValue(undefined);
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

  it("falls back to the local demo export and downloads the Manan envelope", async () => {
    const user = userEvent.setup();
    render(<AccountScreen />);

    await user.click(screen.getByRole("button", { name: /Export all data/i }));

    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalled());
    expect(mocks.exportDatabase).toHaveBeenCalledTimes(1);
    const blob = vi.mocked(URL.createObjectURL).mock.calls[0][0] as Blob;
    const parsed = JSON.parse(await readBlob(blob)) as { format: string };
    expect(parsed.format).toBe("manan-export");
    expect(
      screen.getByText(/Export downloaded from this browser's local demo database/i),
    ).toBeInTheDocument();
  });

  it("uses the hosted account export when the endpoint answers with JSON", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ format: "manan-account-export", hosted: true }),
      })),
    );
    render(<AccountScreen />);

    await user.click(screen.getByRole("button", { name: /Export all data/i }));

    await waitFor(() => expect(URL.createObjectURL).toHaveBeenCalled());
    expect(mocks.exportDatabase).not.toHaveBeenCalled();
    expect(screen.getByText(/Export downloaded from your hosted account/i)).toBeInTheDocument();
  });

  it("requires typing DELETE before it clears local tables and moves focus honestly", async () => {
    const user = userEvent.setup();
    render(<AccountScreen />);

    await user.click(screen.getByRole("button", { name: "Delete all data" }));
    const input = screen.getByLabelText("Type DELETE in capitals to confirm");
    expect(input).toHaveFocus();
    const confirm = screen.getByRole("button", { name: "Delete everything" });
    expect(confirm).toBeDisabled();

    await user.type(input, "delete");
    expect(confirm).toBeDisabled();

    await user.clear(input);
    await user.type(input, "DELETE");
    expect(confirm).toBeEnabled();
    await user.click(confirm);

    await waitFor(() => expect(mocks.deleteAllData).toHaveBeenCalledTimes(1));
    expect(mocks.clearAiKey).toHaveBeenCalledTimes(1);
    const status = await screen.findByRole("status");
    expect(status).toHaveTextContent(/Local study data deleted from this browser/i);
    expect(status).toHaveTextContent(/No hosted server account was connected/i);
    expect(status).toHaveFocus();
  });

  it("deletes the hosted account when the configured endpoint accepts and says so", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => ({
        ok: true,
        status: 200,
        headers: new Headers({ "content-type": "application/json" }),
        json: async () => ({ ok: true, deleted: true }),
      })),
    );
    render(<AccountScreen />);

    await user.click(screen.getByRole("button", { name: "Delete all data" }));
    await user.type(screen.getByLabelText("Type DELETE in capitals to confirm"), "DELETE");
    await user.click(screen.getByRole("button", { name: "Delete everything" }));

    await waitFor(() => expect(mocks.deleteAllData).toHaveBeenCalledTimes(1));
    expect(mocks.clearAiKey).toHaveBeenCalledTimes(1);
    expect(await screen.findByRole("status")).toHaveTextContent(/Hosted account and local browser data deleted/i);
  });

  it("returns focus to the trigger when deletion is cancelled", async () => {
    const user = userEvent.setup();
    render(<AccountScreen />);
    const trigger = screen.getByRole("button", { name: "Delete all data" });
    await user.click(trigger);
    expect(screen.getByLabelText("Type DELETE in capitals to confirm")).toHaveFocus();
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(screen.getByRole("button", { name: "Delete all data" })).toHaveFocus(),
    );
    expect(mocks.deleteAllData).not.toHaveBeenCalled();
  });
});
