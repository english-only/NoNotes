import { describe, expect, it } from "vitest";

import {
  checkMetricIntegrity,
  ownBaseline,
  seriesValueLabel,
} from "./detail";
import { buildMetrics, type Metric } from "./metrics";
import { createEmptyInsightData } from "./metrics";

describe("insight detail helpers", () => {
  it("rejects unknown ids and mismatched metric metadata", () => {
    expect(checkMetricIntegrity(undefined, "invented")).toMatch(/not in the published list/);
    expect(checkMetricIntegrity(undefined, "time-studied")).toMatch(/could not be built/);
    const metrics = buildMetrics(createEmptyInsightData(0), 30);
    const metric = metrics.find((item) => item.id === "time-studied")!;
    expect(checkMetricIntegrity(metric, "time-studied")).toBeNull();
    const tampered: Metric = { ...metric, label: "Invented metric" };
    expect(checkMetricIntegrity(tampered, "time-studied")).toMatch(/label does not match/);
  });

  it("formats recorded values without inventing units", () => {
    expect(seriesValueLabel("time-studied", { value: 42 })).toBe("42 min");
    expect(seriesValueLabel("retention", { value: 88 })).toBe("88%");
    expect(seriesValueLabel("mark-trend", { value: 3.5 })).toBe("3.5 pts");
    expect(seriesValueLabel("study-streak", { value: 0 })).toBe("No study");
    expect(seriesValueLabel("cards-reviewed", { value: null })).toBe("No data");
  });

  it("uses only the learner's own recorded points for baseline comparison", () => {
    const metrics = buildMetrics(createEmptyInsightData(0), 30);
    const metric = metrics.find((item) => item.id === "time-studied")!;
    expect(ownBaseline({ ...metric, series: [] })).toBeNull();
    expect(
      ownBaseline({ ...metric, series: [{ key: "only", label: "Only", value: 12 }] }),
    ).toBeNull();

    const withPoints: Metric = {
      ...metric,
      enoughData: true,
      series: [
        { key: "a", label: "Mon", value: null },
        { key: "b", label: "Tue", value: 10 },
        { key: "c", label: "Wed", value: 25 },
        { key: "d", label: "Thu", value: null },
      ],
    };
    const baseline = ownBaseline(withPoints);
    expect(baseline?.earlier.label).toBe("Tue");
    expect(baseline?.latest.label).toBe("Wed");
  });
});
