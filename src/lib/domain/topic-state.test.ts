import { describe, expect, it } from "vitest";

import {
  countsAsStudied,
  deriveTopicState,
  isTopicState,
  nextTopicState,
  previousTopicState,
  TOPIC_STATES,
} from "./topic-state";

describe("topic state", () => {
  it("stores exactly three states", () => {
    expect(TOPIC_STATES).toEqual(["untouched", "studied", "revised"]);
  });

  it("recognises only the three states", () => {
    expect(isTopicState("studied")).toBe(true);
    expect(isTopicState("reading")).toBe(false);
    expect(isTopicState(null)).toBe(false);
  });

  it("moves forward one step at a time and stops at revised", () => {
    expect(nextTopicState("untouched")).toBe("studied");
    expect(nextTopicState("studied")).toBe("revised");
    expect(nextTopicState("revised")).toBe("revised");
  });

  it("moves back one step and stops at untouched", () => {
    expect(previousTopicState("revised")).toBe("studied");
    expect(previousTopicState("studied")).toBe("untouched");
    expect(previousTopicState("untouched")).toBe("untouched");
  });

  it("derives reading when material exists but no study state does", () => {
    const derived = deriveTopicState("untouched", {
      noteCount: 2,
      sourceCount: 0,
      questionCount: 0,
      cardCount: 0,
    });
    expect(derived.reading).toBe(true);
    expect(derived.mastered).toBe(false);
    expect(derived.label).toBe("Reading");
  });

  it("does not call an empty topic reading", () => {
    const derived = deriveTopicState("untouched", {
      noteCount: 0,
      sourceCount: 0,
      questionCount: 0,
      cardCount: 0,
    });
    expect(derived.reading).toBe(false);
    expect(derived.label).toBe("Untouched");
  });

  it("calls a revised topic mastered and a studied topic with cards mastered", () => {
    const empty = { noteCount: 0, sourceCount: 0, questionCount: 0, cardCount: 0 };
    expect(deriveTopicState("revised", empty).mastered).toBe(true);
    expect(
      deriveTopicState("studied", { ...empty, cardCount: 2 }).mastered,
    ).toBe(true);
    expect(deriveTopicState("studied", empty).mastered).toBe(false);
  });

  it("counts anything past untouched as studied", () => {
    expect(countsAsStudied("untouched")).toBe(false);
    expect(countsAsStudied("studied")).toBe(true);
    expect(countsAsStudied("revised")).toBe(true);
  });
});
