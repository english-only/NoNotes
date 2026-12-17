import { afterEach, describe, expect, it, vi } from "vitest";

import {
  buildSuggestionPrompt,
  matchSuggestions,
  parseSuggestions,
  requestSuggestions,
  type SuggestionCandidate,
} from "./ai-suggestions";

const CANDIDATES: SuggestionCandidate[] = [
  {
    topicId: "t1",
    courseId: "c1",
    courseTitle: "Mathematics Advanced",
    topicTitle: "Series and sequences",
    state: "untouched",
  },
  {
    topicId: "t2",
    courseId: "c1",
    courseTitle: "Mathematics Advanced",
    topicTitle: "Integration",
    state: "studied",
  },
];

describe("parseSuggestions", () => {
  it("reads a plain JSON answer", () => {
    expect(
      parseSuggestions('{"suggestions":[{"topic":"Series and sequences","reason":"Not started."}]}'),
    ).toEqual([{ topic: "Series and sequences", reason: "Not started." }]);
  });

  it("reads a fenced answer", () => {
    const text = '```json\n{"suggestions":[{"topic":"Integration","reason":"Weak."}]}\n```';
    expect(parseSuggestions(text)).toHaveLength(1);
  });

  it("rejects malformed output instead of guessing", () => {
    expect(parseSuggestions("I suggest Integration.")).toEqual([]);
    expect(parseSuggestions('{"suggestions":[{"topic":""}]}')).toEqual([]);
    expect(parseSuggestions("")).toEqual([]);
  });

  it("caps the list at three", () => {
    const many = {
      suggestions: Array.from({ length: 5 }, (_, index) => ({
        topic: `Topic ${index}`,
        reason: "Reason",
      })),
    };
    expect(parseSuggestions(JSON.stringify(many))).toHaveLength(3);
  });
});

describe("matchSuggestions", () => {
  it("keeps only real titles and removes duplicates", () => {
    const matched = matchSuggestions(
      [
        { topic: "series and sequences", reason: "Untouched." },
        { topic: "Series and sequences", reason: "Again." },
        { topic: "A topic the model invented", reason: "No." },
      ],
      CANDIDATES,
    );
    expect(matched).toHaveLength(1);
    expect(matched[0].candidate.topicId).toBe("t1");
  });
});

describe("buildSuggestionPrompt", () => {
  it("names the exam and lists only the learner's titles", () => {
    const prompt = buildSuggestionPrompt(CANDIDATES, {
      courseTitle: "Mathematics Advanced",
      date: "2027-03-01",
      daysLeft: 40,
    });
    expect(prompt).toContain("40 days away");
    expect(prompt).toContain("Series and sequences");
    expect(prompt).not.toContain("NESA");
  });
});

describe("requestSuggestions", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("is locked under BYOK: cross-feature plan actions need hosted credits", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(requestSuggestions(CANDIDATES, null)).rejects.toMatchObject({
      code: "locked",
    });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("returns nothing without candidates without calling the provider", async () => {
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    await expect(requestSuggestions([], null)).resolves.toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
