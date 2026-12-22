/** @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { buildMetrics, createEmptyInsightData, type Metric } from "@/features/insights/services/metrics";
import { MetricChart, canChart } from "./metric-chart";

describe("MetricChart", () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
  });

  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("does not chart when there is not enough data", () => {
    const metric = buildMetrics(createEmptyInsightData(0), 30).find(
      (item) => item.id === "time-studied",
    )!;
    expect(canChart(metric)).toBe(false);
    const { container } = render(<MetricChart label={metric.label} metric={metric} />);
    expect(container).toBeEmptyDOMElement();
  });

  it("keeps the readable SVG fallback when canvas is unavailable", async () => {
    const base = buildMetrics(createEmptyInsightData(0), 30).find(
      (item) => item.id === "time-studied",
    )!;
    const metric: Metric = {
      ...base,
      enoughData: true,
      series: [
        { key: "a", label: "Mon", value: 12 },
        { key: "b", label: "Tue", value: 24 },
      ],
    };
    expect(canChart(metric)).toBe(true);
    render(<MetricChart label={metric.label} metric={metric} />);
    expect(screen.getAllByText(/Study minutes per day/i).length).toBeGreaterThan(0);
    await waitFor(() =>
      expect(
        screen.getByText(/Chart unavailable in this browser/i),
      ).toBeInTheDocument(),
    );
  });
});
