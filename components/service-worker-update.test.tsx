// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { ServiceWorkerUpdate } from "./service-worker-update";

describe("ServiceWorkerUpdate", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("stays hidden until the worker announces an update", () => {
    render(<ServiceWorkerUpdate />);
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("shows the update banner and tells the waiting worker to activate", async () => {
    const postMessage = vi.fn();
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: {
        getRegistration: vi.fn().mockResolvedValue({
          waiting: { postMessage },
        }),
      },
    });

    render(<ServiceWorkerUpdate />);
    window.dispatchEvent(new Event("nonotes:sw-update"));

    expect(await screen.findByRole("status")).toHaveTextContent(
      "A new version is available.",
    );
    fireEvent.click(screen.getByRole("button", { name: "Reload" }));

    await waitFor(() => {
      expect(postMessage).toHaveBeenCalledWith({ type: "SKIP_WAITING" });
    });
  });
});
