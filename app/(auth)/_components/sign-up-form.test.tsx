/** @vitest-environment jsdom */
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";

import { SignUpForm } from "./sign-up-form";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
}));

vi.mock("@/lib/auth/config", () => ({
  isSupabaseConfigured: () => false,
}));

afterEach(() => {
  cleanup();
});

describe("SignUpForm validation", () => {
  it("announces errors in a focused alert summary and wires invalid fields", async () => {
    const user = userEvent.setup();
    render(<SignUpForm />);

    await user.click(screen.getByRole("button", { name: "Create account" }));

    const heading = await screen.findByText(/Check the form for 5 errors/i);
    const summary = heading.closest('[role="alert"]');
    expect(summary).not.toBeNull();
    expect(summary?.getAttribute("aria-label")).toContain("Enter your name.");
    await waitFor(() => expect(summary).toHaveFocus());

    const name = screen.getByLabelText("Name");
    expect(name).toHaveAttribute("aria-invalid", "true");
    expect(name).toHaveAttribute("aria-describedby", "name-error");
    expect(document.getElementById("name-error")).toHaveTextContent(/\S+/);
  });
});
