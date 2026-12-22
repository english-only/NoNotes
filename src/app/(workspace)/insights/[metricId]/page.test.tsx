import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  notFound: vi.fn(() => {
    throw new Error("NEXT_NOT_FOUND");
  }),
}));

import InsightMetricPage, { generateMetadata } from "./page";

describe("insights metric detail route", () => {
  it("rejects an unknown metric id with notFound", async () => {
    await expect(
      InsightMetricPage({ params: Promise.resolve({ metricId: "not-a-metric" }) }),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });

  it("accepts a closed-list metric id and gives it a title", async () => {
    const metadata = await generateMetadata({
      params: Promise.resolve({ metricId: "time-studied" }),
    });
    expect(metadata.title).toBe("Time studied · Insights");
    const element = await InsightMetricPage({
      params: Promise.resolve({ metricId: "time-studied" }),
    });
    expect(element).toBeTruthy();
  });
});
