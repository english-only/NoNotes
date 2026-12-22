/** @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { BillingScreen } from "./billing-screen";

type FetchCall = [string, RequestInit];

function jsonResponse(status: number, body: unknown) {
  return {
    ok: status >= 200 && status < 300,
    status,
    headers: new Headers({ "content-type": "application/json" }),
    json: async () => body,
  };
}

describe("BillingScreen", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.cookie = "manan-csrf=csrf-123; path=/";
  });

  afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    document.cookie = "manan-csrf=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/";
  });

  it("shows honest demo plan and credit state with the exact SPEC numbers", () => {
    render(<BillingScreen />);

    expect(screen.getByText(/Local demo mode/i)).toBeInTheDocument();
    expect(screen.getByText(/Free · A\$0\/month/i)).toBeInTheDocument();
    expect(screen.getByText("Demo credit balance")).toBeInTheDocument();
    expect(screen.getByText("2,000")).toBeInTheDocument();
    expect(screen.getByText(/30 credits a month/i)).toBeInTheDocument();
    expect(screen.getByText(/14-day no-card trial gives 500 credits/i)).toBeInTheDocument();
    expect(screen.getByText(/2,000 credits\/month, reset monthly/i)).toBeInTheDocument();
    expect(screen.getByText(/A\$20\/month or A\$199\/year/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Top-up credits never expire/i).length).toBeGreaterThan(0);
    for (const amount of ["A$1", "A$5", "A$10", "A$20", "A$50", "A$100"]) {
      expect(screen.getAllByText(amount).length).toBeGreaterThan(0);
    }
    expect(screen.getByText("10,000 credits")).toBeInTheDocument();
    expect(screen.getByText(/A\$5 AUD variable AI and provider budget/i)).toBeInTheDocument();
    expect(screen.getByText(/≈ 169 credits/i)).toBeInTheDocument();
    expect(screen.getByText(/12–14 days/i)).toBeInTheDocument();
    expect(screen.getAllByText(/Quick tutor hints?/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/Full paper generation/i)).toBeInTheDocument();
    const region = screen.getByRole("region", {
      name: /credit prices for ai actions/i,
    });
    expect(region).toHaveAttribute("tabindex", "0");
  });

  it("reports honestly when checkout is not configured and sends the canonical purchase body", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(503, {
        error: {
          code: "billing_not_configured",
          message: "Billing is not configured on this deployment.",
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<BillingScreen />);

    await user.click(screen.getByRole("button", { name: /Upgrade.*A\$20\/month/i }));

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("Billing isn't configured on this deployment.");
    expect(alert).toHaveTextContent("Nothing was charged.");

    const calls = fetchMock.mock.calls as unknown as FetchCall[];
    expect(calls).toHaveLength(1);
    expect(calls[0][0]).toBe("/api/stripe/checkout");
    expect(calls[0][1].method).toBe("POST");
    const headers = calls[0][1].headers as Record<string, string>;
    expect(headers["x-manan-csrf"]).toBe("csrf-123");
    expect(JSON.parse(String(calls[0][1].body))).toEqual({
      kind: "plan",
      plan: "pro",
      interval: "month",
    });
  });

  it("sends a top-up pack purchase and opens the portal with the return path", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(503, {
        error: { code: "billing_not_configured", message: "Billing is not configured." },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<BillingScreen />);

    await user.click(screen.getByRole("button", { name: "Top up A$5" }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1));
    expect(JSON.parse(String((fetchMock.mock.calls[0] as unknown as FetchCall)[1].body))).toEqual({
      kind: "topup",
      amountAud: 5,
    });

    await user.click(screen.getByRole("button", { name: /Manage billing/i }));
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2));
    const second = fetchMock.mock.calls[1] as unknown as FetchCall;
    expect(second[0]).toBe("/api/stripe/portal");
    expect(JSON.parse(String(second[1].body))).toEqual({ returnPath: "/billing" });
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Billing isn't configured on this deployment.",
    );
  });

  it("reports unauthenticated and demo-mode server answers plainly", async () => {
    const fetchMock = vi.fn(async () =>
      jsonResponse(403, {
        error: {
          code: "demo_mode",
          message: "Hosted sign-in is required before purchasing credits or a plan.",
        },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);
    const user = userEvent.setup();
    render(<BillingScreen />);

    await user.click(screen.getByRole("button", { name: /Upgrade.*A\$20\/month/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Hosted sign-in is required before purchasing credits or a plan/i,
    );
  });
});
