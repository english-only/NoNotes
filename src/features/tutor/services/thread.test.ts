import { describe, expect, it } from "vitest";

import type { TutorMessage } from "@/lib/database/manan/schema";
import type { TutorMaterial } from "./context";
import {
  citationsForAnswer,
  extractSourcesLine,
  fallbackQuestion,
  groupMessagesByDay,
  lastLearnerQuestion,
  suggestTitle,
} from "./thread";

const materials: TutorMaterial[] = [
  {
    id: "note-1",
    kind: "note",
    title: "Demand and supply",
    text: "Demand falls when price rises.",
    href: "/library/note/note-1",
    courseId: "c1",
    topicId: null,
    updatedAt: 1,
  },
  {
    id: "source-1",
    kind: "source",
    title: "Paper 2023",
    text: "A question about equilibrium.",
    href: "/library/source-1",
    courseId: "c1",
    topicId: null,
    updatedAt: 2,
  },
];

function message(overrides: Partial<TutorMessage>): TutorMessage {
  return {
    id: "m1",
    threadId: "t1",
    role: "learner",
    mode: "grounded",
    text: "Why does demand fall?",
    citations: [],
    createdAt: Date.UTC(2026, 11, 13, 2, 0, 0),
    ...overrides,
  };
}

describe("suggestTitle", () => {
  it("uses the first sentence, title-cased, without end punctuation", () => {
    expect(suggestTitle("why does demand fall when price rises?")).toBe(
      "Why does demand fall when price rises",
    );
  });

  it("truncates a long sentence and never returns an empty title", () => {
    expect(suggestTitle("a ".repeat(60)).length).toBeLessThanOrEqual(64);
    expect(suggestTitle("   ")).toBe("New thread");
  });
});

describe("sources", () => {
  it("removes the Sources line and returns the titles", () => {
    const parsed = extractSourcesLine(
      "Demand falls because buyers switch away.\n\nSources: Demand and supply, Paper 2023",
    );
    expect(parsed.text).toBe("Demand falls because buyers switch away.");
    expect(parsed.titles).toEqual(["Demand and supply", "Paper 2023"]);
  });

  it("treats Sources: none as no citation", () => {
    expect(extractSourcesLine("That is not in your material.\nSources: none").titles).toEqual([]);
  });

  it("cites only material the model actually received", () => {
    const answer =
      "Demand falls when price rises (Demand and supply).\nSources: Demand and supply";
    const citations = citationsForAnswer(answer, materials);
    expect(citations).toEqual([{ noteId: "note-1", title: "Demand and supply" }]);
  });

  it("does not invent a citation for a title that is not in the material", () => {
    const citations = citationsForAnswer("See the textbook.\nSources: The textbook", materials);
    expect(citations).toEqual([]);
  });
});

describe("groupMessagesByDay", () => {
  it("groups into day sections, oldest first", () => {
    const groups = groupMessagesByDay(
      [
        message({ id: "a", createdAt: Date.UTC(2026, 11, 12, 4) }),
        message({ id: "b", createdAt: Date.UTC(2026, 11, 13, 4) }),
      ],
      new Date(2026, 11, 13, 9),
    );
    expect(groups.map((group) => group.key)).toEqual(["2026-12-12", "2026-12-13"]);
    expect(groups[1].label).toBe("Today");
  });
});

describe("non-AI fallback", () => {
  it("names the material and asks a question in Socratic mode", () => {
    const question = fallbackQuestion({
      mode: "socratic",
      query: "Why?",
      topicTitle: "Demand",
      materialTitles: ["Demand and supply"],
    });
    expect(question).toContain("Demand and supply");
    expect(question.includes("?")).toBe(true);
  });

  it("says a key is needed in Grounded mode, and never fakes an answer", () => {
    const text = fallbackQuestion({
      mode: "grounded",
      query: "Why?",
      topicTitle: "Demand",
      materialTitles: ["Demand and supply"],
    });
    expect(text).toContain("Add a key");
    expect(text).not.toContain("Demand falls");
  });

  it("finds the most recent learner question", () => {
    const messages = [
      message({ id: "a", text: "first" }),
      message({ id: "b", role: "tutor", text: "answer" }),
      message({ id: "c", text: "second" }),
    ];
    expect(lastLearnerQuestion(messages)).toBe("second");
  });
});
