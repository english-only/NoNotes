/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { update } = vi.hoisted(() => ({
  update: vi.fn(async () => {}),
}));

vi.mock("@/lib/database/manan/settings", () => ({
  useSettings: () => ({
    settings: {
      dailyGoal: 90,
      studyWindow: { start: "16:00", end: "21:00" },
      textSize: "16",
      density: "comfortable",
      cohortYear: 2026,
      learnerName: "",
      onboardingDone: true,
    },
    loading: false,
    update,
  }),
}));

import { StudySection } from "./study-section";

describe("StudySection", () => {
  beforeEach(() => {
    update.mockClear();
  });
  afterEach(() => {
    cleanup();
  });

  it("clamps the daily goal to 15–480 in 15-minute steps and saves it", async () => {
    render(<StudySection />);
    const goal = screen.getByLabelText("Daily goal in minutes");

    fireEvent.change(goal, { target: { value: "480" } });
    fireEvent.click(screen.getByRole("button", { name: "Increase daily goal" }));
    expect(goal).toHaveValue(480);

    fireEvent.click(screen.getByRole("button", { name: "Save study settings" }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(1));
    expect(update).toHaveBeenLastCalledWith(
      expect.objectContaining({ dailyGoal: 480 }),
    );

    fireEvent.change(goal, { target: { value: "3" } });
    fireEvent.click(screen.getByRole("button", { name: "Save study settings" }));
    await waitFor(() => expect(update).toHaveBeenCalledTimes(2));
    expect(update).toHaveBeenLastCalledWith(
      expect.objectContaining({ dailyGoal: 15 }),
    );
  });

  it("saves the study window and cohort together", async () => {
    render(<StudySection />);
    fireEvent.change(screen.getByLabelText("Study window starts"), {
      target: { value: "18:30" },
    });
    fireEvent.change(screen.getByLabelText("HSC cohort"), {
      target: { value: "2028" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Save study settings" }));
    await waitFor(() =>
      expect(update).toHaveBeenCalledWith({
        dailyGoal: 90,
        studyWindow: { start: "18:30", end: "21:00" },
        cohortYear: 2028,
      }),
    );
  });
});
