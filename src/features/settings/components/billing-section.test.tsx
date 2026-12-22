/** @vitest-environment jsdom */
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";

import { BillingSection } from "./billing-section";

describe("BillingSection", () => {
  afterEach(() => {
    cleanup();
  });

  it("shows an honest local demo plan and links to billing", () => {
    render(<BillingSection />);

    expect(screen.getByRole("heading", { name: "Billing" })).toBeInTheDocument();
    expect(screen.getByText("Local demo")).toBeInTheDocument();
    expect(screen.getByText(/Free · A\$0/)).toBeInTheDocument();
    expect(screen.getByText("30 credits/month")).toBeInTheDocument();
    expect(screen.getByText("2,000 credits")).toBeInTheDocument();
    expect(screen.getByText("A$20/month")).toBeInTheDocument();
    expect(screen.getByText(/2,000\/month and top-ups/)).toBeInTheDocument();
    const link = screen.getByRole("link", { name: /Open billing and top-ups/i });
    expect(link).toHaveAttribute("href", "/billing");
    expect(screen.getByText(/Purchased credits are not a hosted balance in local demo mode/i)).toBeInTheDocument();
  });
});
