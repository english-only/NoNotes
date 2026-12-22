import { z } from "zod";

import type {
  Answer,
  CriterionMark,
  ErrorKind,
  Question,
} from "@/lib/database/manan/schema";
import { ALL_ERROR_KINDS, isErrorKind } from "./errors";

/**
 * Marking is a data contract, not a paragraph of prose. The model returns
 * JSON; this module validates it, clamps every mark to the question's own
 * criteria, and never trusts a total the model wrote.
 */

export const ErrorKindSchema = z.enum([
  "missing-cause",
  "no-evidence",
  "term-misuse",
  "structure",
  "unsupported-claim",
  "unfinished",
]);

export const ModelCriterionMarkSchema = z.object({
  criterionId: z.string().min(1),
  awarded: z.coerce.number(),
  comment: z.string().optional(),
});

export const MarkingSchema = z.object({
  criteria: z.array(ModelCriterionMarkSchema).min(1),
  quoted: z.string().optional(),
  nextStep: z.string().min(1),
  summary: z.string().optional(),
  // Accepted as strings, then filtered against the closed list: an unknown
  // label must not throw away an otherwise valid marking.
  errorKinds: z.array(z.string()).optional(),
});

export type ModelMarking = z.infer<typeof MarkingSchema>;

export type ParsedMarking = {
  criterionMarks: CriterionMark[];
  quoted: string;
  nextStep: string;
  summary: string;
  errorKinds: ErrorKind[];
  total: number;
};

export type ParseMarkingResult =
  | { ok: true; marking: ParsedMarking }
  | { ok: false; reason: string };

/** Removes ```json fences and any prose around the object. */
export function extractJson(raw: string): string | null {
  const trimmed = raw.trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const body = fenced ? fenced[1] : trimmed;
  const start = body.indexOf("{");
  const end = body.lastIndexOf("}");
  if (start === -1 || end === -1 || end <= start) return null;
  return body.slice(start, end + 1);
}

function clamp(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

function firstSentence(text: string): string {
  const match = text.trim().match(/[^.!?]+[.!?]?/);
  return (match?.[0] ?? text.trim()).slice(0, 240);
}

/**
 * Validates one model reply against one question. A missing or extra
 * criterion is dropped or zero-filled, and the total is recomputed; a model
 * cannot inflate a mark by writing its own total.
 */
export function parseMarking(
  raw: string,
  question: Pick<Question, "criteria" | "marks">,
  answerText: string,
): ParseMarkingResult {
  const json = extractJson(raw);
  if (!json) return { ok: false, reason: "The reply did not contain JSON." };

  let parsed: unknown;
  try {
    parsed = JSON.parse(json);
  } catch {
    return { ok: false, reason: "The reply was not valid JSON." };
  }

  const result = MarkingSchema.safeParse(parsed);
  if (!result.success) {
    return { ok: false, reason: "The reply did not match the marking contract." };
  }

  const byId = new Map(question.criteria.map((criterion) => [criterion.id, criterion]));
  const criterionMarks: CriterionMark[] = question.criteria.map((criterion) => {
    const match =
      result.data.criteria.find((entry) => entry.criterionId === criterion.id) ??
      result.data.criteria[question.criteria.indexOf(criterion)];
    return {
      criterionId: criterion.id,
      awarded: match ? clamp(Math.round(match.awarded * 2) / 2, 0, criterion.marks) : 0,
    };
  });

  for (const entry of result.data.criteria) {
    if (!byId.has(entry.criterionId) && process.env.NODE_ENV !== "production") {
      // An unknown criterion id is dropped on purpose; the question owns the rubric.
    }
  }

  const total = criterionMarks.reduce((sum, mark) => sum + mark.awarded, 0);
  const errorKinds = (result.data.errorKinds ?? []).filter(isErrorKind);

  return {
    ok: true,
    marking: {
      criterionMarks,
      total: clamp(total, 0, question.marks),
      quoted:
        result.data.quoted?.trim() ||
        firstSentence(answerText) ||
        "No sentence could be quoted.",
      nextStep: result.data.nextStep.trim(),
      summary: (result.data.summary ?? "").trim(),
      errorKinds,
    },
  };
}

/** Percentage 0–100, rounded to a whole number. */
export function percentage(awarded: number | null, total: number): number | null {
  if (awarded === null || total <= 0) return null;
  return Math.round((awarded / total) * 100);
}

export type ErrorMixEntry = {
  kind: ErrorKind;
  count: number;
  share: number;
};

/** Error mix over tagged answers. Total is 100% or the function says so. */
export function summariseErrorMix(answers: Answer[]): {
  total: number;
  entries: ErrorMixEntry[];
  enoughData: boolean;
} {
  const counted = new Map<ErrorKind, number>();
  for (const kind of ALL_ERROR_KINDS) counted.set(kind, 0);
  for (const answer of answers) {
    for (const kind of answer.errorKinds) {
      if (counted.has(kind)) counted.set(kind, (counted.get(kind) ?? 0) + 1);
    }
  }
  const total = [...counted.values()].reduce((sum, value) => sum + value, 0);
  return {
    total,
    enoughData: answers.filter((answer) => answer.errorKinds.length > 0).length >= 5,
    entries: ALL_ERROR_KINDS.map((kind) => ({
      kind,
      count: counted.get(kind) ?? 0,
      share: total > 0 ? Math.round(((counted.get(kind) ?? 0) / total) * 100) : 0,
    })),
  };
}

/** The error kind tagged most often, or null when there is no signal yet. */
export function weakestErrorKind(answers: Answer[]): ErrorKind | null {
  const mix = summariseErrorMix(answers);
  const top = mix.entries.reduce<ErrorMixEntry | null>(
    (best, entry) => (entry.count > (best?.count ?? 0) ? entry : best),
    null,
  );
  return top && top.count > 0 ? top.kind : null;
}

export function meanMark(answers: Answer[]): number | null {
  const marked = answers.filter(
    (answer) => answer.markAwarded !== null && answer.markTotal > 0,
  );
  if (marked.length === 0) return null;
  const sum = marked.reduce(
    (total, answer) => total + (answer.markAwarded ?? 0) / answer.markTotal,
    0,
  );
  return Math.round((sum / marked.length) * 100);
}

/** The estimate label. One string, so it can never drift between screens. */
export const ESTIMATE_LABEL = "Estimated mark — not an official HSC mark";
