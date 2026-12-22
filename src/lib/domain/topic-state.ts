/**
 * Topic state (SPEC [9.2], R3-3).
 *
 * Three states are stored — untouched, studied, revised. "Reading" is derived
 * from the material attached to a topic, and "mastered" is the revised state
 * seen from the learner's point of view. Nothing derived is written.
 */

import type { TopicState } from "@/lib/database/manan/schema";

export const TOPIC_STATES: readonly TopicState[] = [
  "untouched",
  "studied",
  "revised",
] as const;

export function isTopicState(value: unknown): value is TopicState {
  return value === "untouched" || value === "studied" || value === "revised";
}

export const TOPIC_STATE_LABEL: Record<TopicState, string> = {
  untouched: "Untouched",
  studied: "Studied",
  revised: "Revised",
};

export const TOPIC_STATE_DESCRIPTION: Record<TopicState, string> = {
  untouched: "No study recorded yet.",
  studied: "Read or explained at least once.",
  revised: "Returned to after the first pass.",
};

/** The state a learner reaches by marking progress forward. */
export function nextTopicState(state: TopicState): TopicState {
  if (state === "untouched") return "studied";
  return "revised";
}

/** The state behind it. Untouched is the floor. */
export function previousTopicState(state: TopicState): TopicState {
  if (state === "revised") return "studied";
  return "untouched";
}

export type TopicMaterial = {
  noteCount: number;
  sourceCount: number;
  questionCount: number;
  cardCount: number;
};

export type DerivedTopicState = {
  /** The label the list shows: Reading, Untouched, Studied or Revised. */
  label: string;
  /** True when material exists but no study state has been recorded. */
  reading: boolean;
  /** True when the topic has been revised. */
  mastered: boolean;
  /** One sentence for the topic header. */
  detail: string;
};

export function deriveTopicState(
  state: TopicState,
  material: TopicMaterial,
  hasCards: boolean = material.cardCount > 0,
): DerivedTopicState {
  const materialCount =
    material.noteCount + material.sourceCount + material.questionCount + material.cardCount;
  const reading = materialCount > 0 && state === "untouched";
  const mastered = state === "revised" || (state === "studied" && hasCards);
  return {
    label: reading ? "Reading" : TOPIC_STATE_LABEL[state],
    reading,
    mastered,
    detail: reading
      ? "There is material here. Mark it studied when you have read it."
      : TOPIC_STATE_DESCRIPTION[state],
  };
}

/** Topics count toward revision coverage once they leave untouched. */
export function countsAsStudied(state: TopicState): boolean {
  return state !== "untouched";
}
