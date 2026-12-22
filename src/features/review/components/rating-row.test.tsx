/**
 * @vitest-environment jsdom
 */
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { RatingRow } from "./rating-row";

afterEach(cleanup);

const INTERVALS = {
  1: 60_000,
  2: 6 * 60_000,
  3: 10 * 60_000,
  4: 4 * 86_400_000,
} as const;

describe("RatingRow", () => {
  it("shows the four grades with their real intervals", () => {
    render(<RatingRow disabled={false} intervals={INTERVALS} onRate={() => {}} />);

    expect(screen.getByRole("button", { name: /Again, next review in 1 min/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Hard, next review in 6 min/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Good, next review in 10 min/ })).toBeTruthy();
    expect(screen.getByRole("button", { name: /Easy, next review in 4 d/ })).toBeTruthy();
  });

  it("reports the pressed grade", async () => {
    const onRate = vi.fn();
    const user = userEvent.setup();
    render(<RatingRow disabled={false} intervals={INTERVALS} onRate={onRate} />);

    const group = screen.getByRole("group", { name: "Rate your recall" });
    await user.click(within(group).getByRole("button", { name: /Good/ }));
    expect(onRate).toHaveBeenCalledWith(3);
  });

  it("disables every grade while a write is in flight", () => {
    render(<RatingRow disabled intervals={INTERVALS} onRate={() => {}} />);
    for (const button of screen.getAllByRole("button")) {
      expect(button).toBeDisabled();
    }
  });
});
