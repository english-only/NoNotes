// @vitest-environment jsdom
/**
 * The palette is a jump surface over the learner's own data (ADR-12).
 *
 * These tests pin the parts that matter: the v2 areas appear before a
 * query, a note or topic is found from its title, navigation uses the stored
 * id, and no repository is read twice for one open.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";

import { CommandPalette } from "./command-palette";

const repo = vi.hoisted(() => ({
  listCourses: vi.fn(async () => [
    { id: "course-1", title: "Biology", code: "biology" },
  ]),
  listTopics: vi.fn(async () => [
    { id: "topic-1", title: "Cells as the basis of life", summary: "Cell structure" },
  ]),
  listNotes: vi.fn(async () => [
    { id: "note-1", title: "Photosynthesis notes", plainText: "Light reactions and the Calvin cycle" },
  ]),
  listSources: vi.fn(async () => [
    { id: "source-1", title: "2024 trial paper", text: "Question 21" },
  ]),
  listQuestions: vi.fn(async () => []),
}));

vi.mock("@/lib/database/manan/repositories", () => repo);

const routerMock = vi.hoisted(() => ({ push: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => routerMock,
}));

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
});

async function open(): Promise<void> {
  fireEvent.click(screen.getByRole("button", { name: /open search/i }));
  await screen.findByRole("dialog", { name: /search manan/i });
}

describe("CommandPalette", () => {
  it("lists the v2 areas before a query and goes to one", async () => {
    render(<CommandPalette />);
    await open();

    const list = screen.getByRole("listbox", { name: /results/i });
    for (const label of [
      "Today",
      "Courses",
      "Library",
      "Practice",
      "Exams",
      "Ask Manan",
      "Plan",
      "Insights",
      "Settings",
    ]) {
      expect(within(list).getByRole("option", { name: new RegExp(label, "i") })).toBeInTheDocument();
    }

    fireEvent.click(within(list).getByRole("option", { name: /library/i }));
    expect(routerMock.push).toHaveBeenCalledWith("/library");
  });

  it("finds a note by a word in its body and opens the editor route", async () => {
    render(<CommandPalette />);
    await open();

    const input = screen.getByRole("combobox");
    fireEvent.change(input, { target: { value: "calvin" } });

    const result = await screen.findByText("Photosynthesis notes");
    fireEvent.click(result);
    expect(routerMock.push).toHaveBeenCalledWith("/library/note/note-1");
  });

  it("finds a topic and a course from the same query", async () => {
    render(<CommandPalette />);
    await open();

    fireEvent.change(screen.getByRole("combobox"), { target: { value: "biology" } });
    await waitFor(() => expect(screen.getByText("Biology")).toBeInTheDocument());

    fireEvent.change(screen.getByRole("combobox"), { target: { value: "cells" } });
    await waitFor(() =>
      expect(screen.getByText("Cells as the basis of life")).toBeInTheDocument(),
    );
  });

  it("reads each table once per open, not per keystroke", async () => {
    render(<CommandPalette />);
    await open();
    await waitFor(() => expect(repo.listNotes).toHaveBeenCalled());

    fireEvent.change(screen.getByRole("combobox"), { target: { value: "p" } });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "ph" } });
    fireEvent.change(screen.getByRole("combobox"), { target: { value: "photosynthesis" } });

    expect(repo.listNotes).toHaveBeenCalledTimes(1);
    expect(repo.listCourses).toHaveBeenCalledTimes(1);
  });

  it("closes on Escape and returns focus to the trigger", async () => {
    render(<CommandPalette />);
    await open();

    fireEvent.keyDown(screen.getByRole("dialog"), { key: "Escape" });

    await waitFor(() =>
      expect(screen.queryByRole("dialog", { name: /search manan/i })).not.toBeInTheDocument(),
    );
    await waitFor(() =>
      expect(screen.getByRole("button", { name: /open search/i })).toHaveFocus(),
    );
  });
});
