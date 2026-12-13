// @vitest-environment jsdom
/**
 * Regression tests for the search rebuild loop (DATA-08).
 *
 * The palette used to call `rebuildIndex()` on mount and then subscribe to
 * `onIndexChange(() => rebuildIndex())`, while `rebuildIndex()` itself called
 * `notifyListeners()`. That produced an unbounded rebuild -> notify -> rebuild
 * cycle (measured in the audit as 4,720 rebuilds / 9,440 table reads in 2 s).
 *
 * These tests count reads of the heaviest tables (`flashcards`, `chunks`)
 * across mount + invalidation + a 400 ms settle window. The mocked tables
 * reject after a small read budget so a runaway loop fails instead of hanging
 * the test worker.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";

import { invalidateIndex } from "@/lib/search/index";
import { CommandPalette } from "./command-palette";

/** Anything beyond this is a loop, not legitimate index work. */
const RUNAWAY_LIMIT = 25;

const dbMock = vi.hoisted(() => {
  const counts: Record<string, number> = {};
  const rows: Record<string, Array<Record<string, unknown>>> = {
    courses: [],
    topics: [],
    decks: [],
    flashcards: [],
    sources: [],
    chunks: [],
  };

  function makeTable(name: string) {
    return {
      toArray: vi.fn(async () => {
        counts[name] = (counts[name] ?? 0) + 1;
        if (counts[name] > RUNAWAY_LIMIT) {
          throw new Error(
            `runaway search rebuild: ${name}.toArray called ${counts[name]} times`
          );
        }
        return [...rows[name]];
      }),
    };
  }

  return {
    counts,
    rows,
    reset() {
      for (const name of Object.keys(counts)) delete counts[name];
      for (const name of Object.keys(rows)) rows[name].length = 0;
    },
    db: {
      courses: makeTable("courses"),
      topics: makeTable("topics"),
      decks: makeTable("decks"),
      flashcards: makeTable("flashcards"),
      sources: makeTable("sources"),
      chunks: makeTable("chunks"),
    },
  };
});

vi.mock("@/lib/db/client", () => ({ db: dbMock.db }));

const routerMock = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => routerMock,
}));

/** Let debounce timers, IndexedDB promises and React updates settle. */
async function settle(ms: number): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, ms));
  });
}

function openPalette(): void {
  fireEvent.click(screen.getByRole("button", { name: /open search/i }));
}

beforeEach(() => {
  dbMock.reset();
  invalidateIndex();
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("CommandPalette area commands", () => {
  it("lists the nine areas before a query and navigates to one", () => {
    render(<CommandPalette />);
    openPalette();

    const list = screen.getByRole("listbox", { name: /search results/i });
    for (const label of [
      "Today",
      "Courses",
      "Library",
      "Practice",
      "Exams",
      "Tutor",
      "Plan",
      "Insights",
      "Settings",
    ]) {
      expect(within(list).getByRole("option", { name: label })).toBeInTheDocument();
    }

    fireEvent.click(within(list).getByRole("option", { name: "Library" }));
    expect(routerMock.push).toHaveBeenCalledWith("/library");
  });
});

describe("CommandPalette search indexing", () => {
  it("does not rebuild the index in a notification loop after mount + invalidate", async () => {
    render(<CommandPalette />);
    openPalette();
    await settle(100);

    act(() => {
      invalidateIndex();
    });
    await settle(400);

    // One build on open, at most one rebuild on the next query/open. The old
    // implementation produced dozens of full-table reads per settle window.
    expect(dbMock.counts.flashcards ?? 0).toBeLessThanOrEqual(2);
    expect(dbMock.counts.chunks ?? 0).toBeLessThanOrEqual(2);
  });

  it("shows results written since the index was built, once the palette re-queries", async () => {
    dbMock.rows.decks.push({ id: "deck-1", courseId: "course-1", title: "Biology" });
    dbMock.rows.flashcards.push({
      id: "card-1",
      deckId: "deck-1",
      prompt: "Photosynthesis overview",
      answer: "Light reactions",
    });

    render(<CommandPalette />);
    openPalette();

    const input = screen.getByRole("combobox", { name: /search/i });
    fireEvent.change(input, { target: { value: "photosynthesis" } });

    await waitFor(() =>
      expect(screen.getByText("Photosynthesis overview")).toBeInTheDocument()
    );

    act(() => {
      dbMock.rows.flashcards.push({
        id: "card-2",
        deckId: "deck-1",
        prompt: "Mitochondria respiration",
        answer: "Produces ATP",
      });
      invalidateIndex();
    });

    fireEvent.change(input, { target: { value: "mitochondria" } });

    await waitFor(() =>
      expect(screen.getByText("Mitochondria respiration")).toBeInTheDocument()
    );

    // open prewarm + one rebuild after invalidation, and nothing else.
    expect(dbMock.counts.flashcards ?? 0).toBeLessThanOrEqual(2);
    expect(dbMock.counts.chunks ?? 0).toBeLessThanOrEqual(2);
  });
});
