/**
 * AI topic suggestions for Plan (SPEC [15.6]).
 *
 * Only topic titles the learner already owns, and the nearest exam's dates,
 * leave the browser. The output is a suggestion: it is validated, matched back
 * to a real topic row, and never changes a due date or a block by itself.
 */

import { z } from "zod";

import { chat } from "@/lib/ai/manan-ai";

export const SuggestionSchema = z.object({
  suggestions: z
    .array(
      z.object({
        topic: z.string().min(1).max(160),
        reason: z.string().min(1).max(280),
      }),
    )
    .max(8),
});

export type TopicSuggestion = { topic: string; reason: string };

export type SuggestionCandidate = {
  topicId: string;
  courseId: string;
  courseTitle: string;
  topicTitle: string;
  state: string;
};

const SYSTEM_PROMPT = `You help a NSW HSC student choose what to study next.
You receive a list of their own topic titles, each with a course. Choose at most
three topics that most deserve the next study block.
Rules:
- Use only the titles supplied. Never invent a topic or a course.
- Prefer a topic marked untouched over one already studied.
- Give one short, specific reason per topic, in plain English.
- Return JSON only: {"suggestions":[{"topic":"<exact title>","reason":"..."}]}.`;

export function parseSuggestions(text: string): TopicSuggestion[] {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/, "");
  let parsed: unknown;
  try {
    parsed = JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    if (start < 0 || end <= start) return [];
    try {
      parsed = JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      return [];
    }
  }
  const result = SuggestionSchema.safeParse(parsed);
  if (!result.success) return [];
  return result.data.suggestions.slice(0, 3);
}

/** Keeps a suggestion only when its title is a real topic in the list. */
export function matchSuggestions(
  suggestions: TopicSuggestion[],
  candidates: SuggestionCandidate[],
): Array<TopicSuggestion & { candidate: SuggestionCandidate }> {
  const byTitle = new Map(
    candidates.map((candidate) => [candidate.topicTitle.trim().toLowerCase(), candidate]),
  );
  const seen = new Set<string>();
  const out: Array<TopicSuggestion & { candidate: SuggestionCandidate }> = [];
  for (const suggestion of suggestions) {
    const candidate = byTitle.get(suggestion.topic.trim().toLowerCase());
    if (!candidate || seen.has(candidate.topicId)) continue;
    seen.add(candidate.topicId);
    out.push({ ...suggestion, candidate });
  }
  return out.slice(0, 3);
}

export function buildSuggestionPrompt(
  candidates: SuggestionCandidate[],
  exam: { courseTitle: string; date: string; daysLeft: number } | null,
): string {
  const lines = candidates
    .slice(0, 60)
    .map((candidate) => `- ${candidate.courseTitle} — ${candidate.topicTitle} (${candidate.state})`);
  const examLine = exam
    ? `Nearest exam: ${exam.courseTitle} on ${exam.date}, ${exam.daysLeft} days away.`
    : "No exam date is set.";
  return `${examLine}\n\nTopics the student owns:\n${lines.join("\n")}\n\nReturn the JSON now.`;
}

export async function requestSuggestions(
  candidates: SuggestionCandidate[],
  exam: { courseTitle: string; date: string; daysLeft: number } | null,
  signal?: AbortSignal,
): Promise<Array<TopicSuggestion & { candidate: SuggestionCandidate }>> {
  if (!candidates.length) return [];
  const text = await chat({
    feature: "cross_feature_actions",
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", text: buildSuggestionPrompt(candidates, exam) }],
    json: true,
    temperature: 0.4,
    maxOutputTokens: 700,
    timeoutMs: 30_000,
    signal,
  });
  return matchSuggestions(parseSuggestions(text), candidates);
}
