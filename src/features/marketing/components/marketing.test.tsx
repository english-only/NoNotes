// @vitest-environment jsdom
/**
 * Focused marketing-site tests: subject selector interaction and keyboard
 * model, pricing facts, subject catalogue status and FAQ disclosure semantics.
 */
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";

import PricingPage from "@/app/(marketing)/pricing/page";
import SubjectsPage from "@/app/(marketing)/subjects/page";
import { LANDING_FAQS } from "@/features/marketing/components/content";
import { FaqAccordion } from "@/features/marketing/components/faq-accordion";
import { LandingPricing } from "@/features/marketing/components/landing-pricing";
import { getLandingDemos } from "@/features/marketing/components/subject-demos";
import { SubjectTabs } from "@/features/marketing/components/subject-tabs";

afterEach(() => {
  cleanup();
});

describe("SubjectTabs", () => {
  it("shows the selected subject demo and switches on click", async () => {
    const user = userEvent.setup();
    render(<SubjectTabs demos={getLandingDemos()} />);

    const biology = screen.getByRole("tab", { name: "Biology" });
    expect(biology).toHaveAttribute("aria-selected", "true");
    expect(
      screen.getByText(/I can label a villus in the diagram/i),
    ).toBeInTheDocument();

    const software = screen.getByRole("tab", {
      name: "Software Engineering",
    });
    await user.click(software);
    expect(software).toHaveAttribute("aria-selected", "true");
    expect(biology).toHaveAttribute("aria-selected", "false");
    expect(
      screen.getByText(/passes the sample case but a test fails/i),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /see software engineering in manan/i }),
    ).toHaveAttribute("href", "/subjects/software-engineering");
  });

  it("supports arrow, Home and End keys with a roving tabindex", async () => {
    const user = userEvent.setup();
    render(<SubjectTabs demos={getLandingDemos()} />);

    const biology = screen.getByRole("tab", { name: "Biology" });
    biology.focus();
    await user.keyboard("{ArrowRight}");
    const maths = screen.getByRole("tab", { name: "Mathematics Advanced" });
    expect(maths).toHaveAttribute("aria-selected", "true");
    expect(maths).toHaveFocus();
    expect(maths).toHaveAttribute("tabindex", "0");
    expect(biology).toHaveAttribute("tabindex", "-1");

    await user.keyboard("{End}");
    const history = screen.getByRole("tab", { name: "Modern History" });
    expect(history).toHaveAttribute("aria-selected", "true");
    expect(history).toHaveFocus();

    await user.keyboard("{Home}");
    expect(biology).toHaveAttribute("aria-selected", "true");
    expect(biology).toHaveFocus();
  });

  it("never renders curriculum-authority acronyms in demo copy", () => {
    const { container } = render(<SubjectTabs demos={getLandingDemos()} />);
    expect(container.textContent ?? "").not.toMatch(/\bNESA\b/i);
  });
});

describe("pricing content", () => {
  it("renders landing pricing with exact plan and trial facts", () => {
    render(<LandingPricing />);

    expect(screen.getByText("A$0")).toBeInTheDocument();
    expect(screen.getByText("A$20")).toBeInTheDocument();
    expect(screen.getByText("per month, or A$199 per year")).toBeInTheDocument();
    expect(screen.getByText("30 credits each month")).toBeInTheDocument();
    expect(screen.getByText("2,000 credits each month")).toBeInTheDocument();
    expect(
      screen.getByText("500 credits, no card, one per account."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: /see pricing, top-ups and the ai budget/i }),
    ).toHaveAttribute("href", "/pricing");
  });

  it("renders every top-up pack, trial and AI budget note on /pricing", () => {
    render(<PricingPage />);

    expect(
      screen.getByRole("heading", { level: 1, name: /pricing that shows its working/i }),
    ).toBeInTheDocument();

    const table = screen.getByRole("table");
    for (const row of [
      ["A$1", "100 credits"],
      ["A$5", "500 credits"],
      ["A$10", "1,000 credits"],
      ["A$20", "2,000 credits"],
      ["A$50", "5,000 credits"],
      ["A$100", "10,000 credits"],
    ]) {
      const header = within(table).getByRole("rowheader", { name: row[0] });
      const cells = within(header.closest("tr") as HTMLTableRowElement);
      expect(cells.getByText(row[1])).toBeInTheDocument();
    }

    expect(screen.getAllByText(/never expire/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/no card required/i).length).toBeGreaterThan(0);
    expect(screen.getByText(/A\$5 AUD is set aside as a hard ceiling/i)).toBeInTheDocument();
    expect(screen.getByText(/12 to 14 days/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /refunds and cancellation/i })).toHaveAttribute(
      "href",
      "/legal/refunds",
    );
    for (const link of screen.getAllByRole("link", { name: /start 14-day trial/i })) {
      expect(link).toHaveAttribute("href", "/sign-up?plan=pro");
    }
  });
});

describe("subjects catalogue", () => {
  it("lists 24 courses and marks Graphics and Multimedia Technology not selectable", () => {
    render(<SubjectsPage />);
    expect(
      screen.getByRole("heading", { level: 1, name: /subjects built for your cohort/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Graphics and Multimedia Technology" }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByText(/Not selectable in 1\.0/i).length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByRole("article").length).toBe(24);
  });
});

describe("FaqAccordion", () => {
  it("toggles aria-expanded and hides the answer until opened", async () => {
    const user = userEvent.setup();
    render(<FaqAccordion items={LANDING_FAQS.slice(0, 2)} />);

    const question = screen.getByRole("button", {
      name: "What is Manan?",
    });
    expect(question).toHaveAttribute("aria-expanded", "false");
    const panelId = question.getAttribute("aria-controls");
    expect(panelId).toBeTruthy();
    const panel = document.getElementById(panelId as string);
    expect(panel).not.toBeVisible();

    await user.click(question);
    expect(question).toHaveAttribute("aria-expanded", "true");
    expect(panel).toBeVisible();
    expect(panel).toHaveAttribute("role", "region");

    await user.click(question);
    expect(question).toHaveAttribute("aria-expanded", "false");
    expect(panel).not.toBeVisible();
  });
});
