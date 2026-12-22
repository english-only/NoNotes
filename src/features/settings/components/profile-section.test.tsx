/** @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const { update, toastPush } = vi.hoisted(() => ({
  update: vi.fn(async () => {}),
  toastPush: vi.fn(),
}));

vi.mock("@/lib/database/manan/settings", () => ({
  useSettings: () => ({
    settings: {
      dailyGoal: 90,
      studyWindow: { start: "16:00", end: "21:00" },
      textSize: "16",
      density: "comfortable",
      cohortYear: 2026,
      learnerName: "Sam",
      onboardingDone: true,
    },
    loading: false,
    update,
  }),
}));

vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({ push: toastPush }),
}));

import { ProfileSection } from "./profile-section";

describe("ProfileSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    update.mockResolvedValue(undefined);
  });

  afterEach(() => {
    cleanup();
  });

  it("saves the learner name on this device and links to cohort settings", async () => {
    const user = userEvent.setup();
    render(<ProfileSection />);

    const input = screen.getByLabelText("Name");
    expect(input).toHaveValue("Sam");
    expect(screen.getByRole("button", { name: "Save profile" })).toBeDisabled();
    expect(screen.getByText("2026")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Change in Study/i })).toHaveAttribute(
      "href",
      "#study",
    );

    await user.clear(input);
    await user.type(input, "  Alex  ");
    await user.click(screen.getByRole("button", { name: "Save profile" }));
    await waitFor(() => expect(update).toHaveBeenCalledWith({ learnerName: "Alex" }));
    expect(toastPush).toHaveBeenCalledWith({ title: "Profile saved", tone: "success" });
  });

  it("keeps the error visible when saving fails", async () => {
    update.mockRejectedValueOnce(new Error("quota"));
    const user = userEvent.setup();
    render(<ProfileSection />);

    await user.type(screen.getByLabelText("Name"), "!");
    await user.click(screen.getByRole("button", { name: "Save profile" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      /Could not save your profile on this device/i,
    );
  });
});
