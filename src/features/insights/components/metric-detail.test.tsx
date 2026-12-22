/** @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  loadInsightData: vi.fn(),
  replace: vi.fn(),
  push: vi.fn(),
}));

vi.mock("dexie", async (importOriginal) => {
  const actual = await importOriginal<typeof import("dexie")>();
  return {
    ...actual,
    liveQuery: (fn: () => Promise<unknown>) => ({
      subscribe: ({
        next,
        error,
      }: {
        next: (value: unknown) => void;
        error?: (error: unknown) => void;
      }) => {
        fn().then(next).catch((cause) => error?.(cause));
        return { unsubscribe: () => {} };
      },
    }),
  };
});

vi.mock("@/features/insights/services/load", () => ({
  loadInsightData: mocks.loadInsightData,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace, push: mocks.push }),
  usePathname: () => "/insights/time-studied",
  useSearchParams: () => new URLSearchParams(),
}));

import { createEmptyInsightData } from "@/features/insights/services/metrics";
import { MetricDetail } from "./metric-detail";

const NOW = Date.UTC(2026, 11, 17, 0, 0, 0);

describe("MetricDetail", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.setSystemTime(NOW);
    mocks.loadInsightData.mockImplementation(async () => createEmptyInsightData(NOW));
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("shows the metric definition, window and denominator and says not enough data yet", async () => {
    render(<MetricDetail metricId="time-studied" />);

    expect(
      await screen.findByRole("heading", { name: "Time studied", level: 1 }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Minutes with a study screen open/i)).toBeInTheDocument();
    expect(screen.getByText("Window")).toBeInTheDocument();
    expect(screen.getByText(/Last 30 days/)).toBeInTheDocument();
    expect(screen.getByText("Denominator")).toBeInTheDocument();
    expect(screen.getByText(/0 study sessions/)).toBeInTheDocument();
    expect(
      screen.getByRole("heading", { name: "Not enough data yet" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Your own earlier baseline/i)).toBeInTheDocument();
    expect(screen.getByRole("heading", { name: "History and table" })).toBeInTheDocument();
  });

  it("shows 'This number could not be checked' when the read fails and offers retry", async () => {
    mocks.loadInsightData.mockRejectedValueOnce(new Error("storage blocked"));
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    render(<MetricDetail metricId="retention" />);

    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("This number could not be checked");
    expect(alert).toHaveTextContent(/could not read your records/i);

    mocks.loadInsightData.mockResolvedValue(createEmptyInsightData(NOW));
    await user.click(screen.getByRole("button", { name: "Try again" }));
    await waitFor(() =>
      expect(screen.queryByText("This number could not be checked")).not.toBeInTheDocument(),
    );
    expect(screen.getByRole("heading", { name: "Retention", level: 1 })).toBeInTheDocument();
  });

  it("shows the integrity failure state instead of a number for an unknown metric", async () => {
    render(<MetricDetail metricId="invented-metric" />);
    const alert = await screen.findByRole("alert");
    expect(alert).toHaveTextContent("This number could not be checked");
    expect(alert).toHaveTextContent(/not in the published list of thirteen/i);
  });
});
