/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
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
      learnerName: "",
      onboardingDone: true,
    },
    loading: false,
    update,
  }),
}));

vi.mock("@/components/ui/toast", () => ({
  useToast: () => ({ push: toastPush }),
}));

import { AppearanceSection } from "./appearance-section";

describe("AppearanceSection", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    document.documentElement.classList.remove("dark");
    document.documentElement.removeAttribute("data-theme");
  });

  afterEach(() => {
    cleanup();
  });

  it("is light-only: no dark or follow-system theme choice exists", () => {
    render(<AppearanceSection />);

    expect(screen.getByText("Light only")).toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Dark" })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Follow system" })).not.toBeInTheDocument();
    expect(screen.queryByRole("radio", { name: "Light" })).not.toBeInTheDocument();
    expect(document.documentElement.classList.contains("dark")).toBe(false);
    expect(document.documentElement.dataset.theme).toBeUndefined();
  });

  it("offers the four reading sizes and two densities and saves changes", async () => {
    render(<AppearanceSection />);
    for (const size of ["15 px", "16 px", "17 px", "18 px"]) {
      expect(screen.getByRole("radio", { name: new RegExp(size) })).toBeInTheDocument();
    }
    expect(screen.getByRole("radio", { name: /comfortable/i })).toBeChecked();
    expect(screen.getByRole("radio", { name: /compact/i })).not.toBeChecked();

    fireEvent.click(screen.getByRole("radio", { name: /18 px/i }));
    expect(update).toHaveBeenCalledWith({ textSize: "18" });
    await waitFor(() =>
      expect(toastPush).toHaveBeenCalledWith({ title: "Appearance saved", tone: "success" }),
    );
  });
});
