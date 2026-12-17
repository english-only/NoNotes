/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { ReviewSummaryPanel } from "./review-summary";

afterEach(cleanup);

const SUMMARY = {
  reviewed: 4,
  again: 1,
  hard: 1,
  good: 1,
  easy: 1,
  retention: 0.5,
  remaining: 0,
  minutes: 12,
};

describe("ReviewSummaryPanel", () => {
  it("returns the learner to the origin they came from", () => {
    render(
      <ReviewSummaryPanel
        hours="tomorrow at 9:00 am"
        onContinue={() => {}}
        origin="/courses?courseId=abc"
        originLabel="Back to the course"
        summary={SUMMARY}
      />,
    );

    const back = screen.getByRole("link", { name: /Back to the course/ });
    expect(back).toHaveAttribute("href", "/courses?courseId=abc");
  });

  it("states the reviewed count, retention and time", () => {
    render(
      <ReviewSummaryPanel
        hours="tomorrow at 9:00 am"
        onContinue={() => {}}
        origin="/"
        originLabel="Back to Today"
        summary={SUMMARY}
      />,
    );

    expect(screen.getByText("4")).toBeTruthy();
    expect(screen.getByText("50%")).toBeTruthy();
    expect(screen.getByText("12 min")).toBeTruthy();
    expect(screen.getByText(/The next card is due/)).toBeTruthy();
  });

  it("offers Continue only when cards remain", () => {
    render(
      <ReviewSummaryPanel
        hours="tomorrow at 9:00 am"
        onContinue={() => {}}
        origin="/"
        originLabel="Back to Today"
        summary={{ ...SUMMARY, remaining: 3 }}
      />,
    );
    expect(screen.getByRole("button", { name: /Continue reviewing/ })).toBeTruthy();
    expect(screen.getByText(/3 cards stayed in the queue/)).toBeTruthy();
  });

  it("does not draw a distribution before the first grade", () => {
    render(
      <ReviewSummaryPanel
        hours="tomorrow at 9:00 am"
        onContinue={() => {}}
        origin="/"
        originLabel="Back to Today"
        summary={{ ...SUMMARY, reviewed: 0, retention: 0, minutes: 0 }}
      />,
    );
    expect(screen.getAllByText("Rate at least one card to see the distribution.")).toHaveLength(1);
  });
});
