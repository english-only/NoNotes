"use client";

/**
 * AI marking for one paper question. The prompt and the JSON contract come
 * from Practice, so a mark means the same thing in both places. Nothing here
 * trusts a total the model wrote; `parseMarking` recomputes it from the rubric.
 */

import { chat, describeAiError, AiError } from "@/lib/ai/manan-ai";
import { getByokSystemPrompt } from "@/lib/ai/byok-policy";
import { listCourses, listTopics, saveAiRawResponse } from "@/lib/database/manan/repositories";
import type { Question } from "@/lib/database/manan/schema";
import { parseMarking, type ParsedMarking } from "@/features/practice/services/marking";
import { buildMarkingPrompt } from "@/features/practice/services/prompts";

/**
 * Full-paper marking is a hosted-credits workflow (SPEC §14.5, §14.7). The
 * request is tagged `full_paper_generation`, so the BYOK transport refuses it
 * with a `locked` error before any key is read or network call is made.
 */
const FULL_PAPER_MARKING_SYSTEM = [
  getByokSystemPrompt("basic_marking").system,
  "",
  "Mark only against the supplied rubric criteria. Return JSON only:",
  '{"criteria":[{"criterionId":"string","awarded":number,"comment":"string"}],"quoted":"string","nextStep":"string","summary":"string","errorKinds":["missing-cause"]}',
].join("\n");

export type MarkingRun =
  | { ok: true; marking: ParsedMarking; rawResponseId: string }
  | { ok: false; reason: string; cancelled: boolean };

export async function markQuestionWithAi(input: {
  question: Question;
  answerText: string;
  courseTitle: string;
  topicTitle: string | null;
  signal?: AbortSignal;
}): Promise<MarkingRun> {
  const prompt = buildMarkingPrompt({
    courseTitle: input.courseTitle,
    topicTitle: input.topicTitle,
    question: input.question,
    answer: input.answerText,
  });

  try {
    const raw = await chat({
      feature: "full_paper_generation",
      system: FULL_PAPER_MARKING_SYSTEM,
      messages: [{ role: "user", text: prompt }],
      json: true,
      temperature: 0.1,
      maxOutputTokens: 1200,
      timeoutMs: 45_000,
      signal: input.signal,
    });
    const parsed = parseMarking(raw, input.question, input.answerText);
    if (!parsed.ok) {
      return { ok: false, reason: parsed.reason, cancelled: false };
    }
    const rawResponseId = await saveAiRawResponse({
      kind: "marking",
      model: "provider-default",
      text: raw.slice(0, 20_000),
    });
    return { ok: true, marking: parsed.marking, rawResponseId };
  } catch (error) {
    const cancelled = error instanceof AiError && error.code === "aborted";
    return { ok: false, reason: describeAiError(error), cancelled };
  }
}

/** Course and topic titles for a question, resolved once per attempt. */
export async function markingContext(
  question: Question,
): Promise<{ courseTitle: string; topicTitle: string | null }> {
  const [courses, topics] = await Promise.all([
    listCourses(),
    question.topicId ? listTopics(question.courseId) : Promise.resolve([]),
  ]);
  return {
    courseTitle: courses.find((course) => course.id === question.courseId)?.title ?? "This course",
    topicTitle: topics.find((topic) => topic.id === question.topicId)?.title ?? null,
  };
}
