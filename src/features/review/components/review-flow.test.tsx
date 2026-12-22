// @vitest-environment jsdom
/**
 * The review loop as a learner sees it: a real card from IndexedDB, reveal,
 * grade with the keyboard, and a finished summary.
 */
import "fake-indexeddb/auto";

import { cleanup, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { ToastProvider } from "@/components/ui/toast";
import {
  addCards,
  addCourse,
  deleteAllData,
  listDueCards,
} from "@/lib/database/manan/repositories";

import { ReviewFlow } from "./review-flow";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/review",
}));

beforeEach(async () => {
  await deleteAllData();
  window.matchMedia =
    window.matchMedia ??
    ((query: string) =>
      ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: () => {},
        removeEventListener: () => {},
        addListener: () => {},
        removeListener: () => {},
        dispatchEvent: () => false,
      }) as MediaQueryList);
});

afterEach(() => {
  cleanup();
});

describe("ReviewFlow", () => {
  it("reveals a card, grades it and finishes the session", async () => {
    const course = await addCourse({
      code: "biology",
      title: "Biology",
      nesaCode: null,
      preliminaryCode: null,
      color: "moss",
      syllabusVersionId: null,
      topics: [{ title: "Cells", summary: "Cell structure" }],
    });
    await addCards([
      {
        courseId: course.id,
        front: "What is the function of the mitochondrion?",
        back: "It produces ATP through respiration.",
      },
    ]);

    render(
      <ToastProvider>
        <ReviewFlow />
      </ToastProvider>,
    );

    const prompt = await screen.findByText(
      "What is the function of the mitochondrion?",
      undefined,
      { timeout: 5000 },
    );
    expect(prompt).toBeInTheDocument();

    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /show answer/i }));
    expect(
      await screen.findByText("It produces ATP through respiration."),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /^Good, next review/i }));

    await waitFor(
      () => expect(screen.getByText("Session complete")).toBeInTheDocument(),
      { timeout: 5000 },
    );

    // The grade advanced the card: it is no longer due now.
    expect(await listDueCards()).toHaveLength(0);
  });

  it("offers a choice when a card keeps slipping, and keeps it on request", async () => {
    const course = await addCourse({
      code: "physics",
      title: "Physics",
      nesaCode: null,
      preliminaryCode: null,
      color: "indigo",
      syllabusVersionId: null,
      topics: [],
    });
    const [card] = await addCards([
      { courseId: course.id, front: "State Ohm's law.", back: "V = IR." },
    ]);
    const { getMananDatabase } = await import("@/lib/database/manan/database");
    const db = getMananDatabase();
    await db.cards.update(card.id, { fsrs: { ...card.fsrs, lapses: 4 } });

    render(
      <ToastProvider>
        <ReviewFlow />
      </ToastProvider>,
    );

    await screen.findByText("State Ohm's law.", undefined, { timeout: 5000 });
    const user = userEvent.setup();
    await user.click(screen.getByRole("button", { name: /show answer/i }));
    await user.click(screen.getByRole("button", { name: /^Again, next review/i }));

    expect(await screen.findByText("This card keeps slipping.")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /keep it/i }));

    // Keep returns to the queue; the card is not deleted.
    expect(await db.cards.get(card.id)).toBeDefined();
  });
});
