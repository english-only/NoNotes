import type { ErrorKind } from "@/lib/database/manan/schema";

/**
 * The six error kinds are a closed list (A-10). One name, one description and
 * one next action each, so the error-mix metric means the same thing forever.
 */
export type ErrorKindMeta = {
  kind: ErrorKind;
  label: string;
  short: string;
  description: string;
  nextAction: string;
};

export const ERROR_KIND_META: readonly ErrorKindMeta[] = [
  {
    kind: "missing-cause",
    label: "Missing cause",
    short: "Cause",
    description: "Says what happened, but not why it happened.",
    nextAction: "Name the mechanism, then link it to the effect.",
  },
  {
    kind: "no-evidence",
    label: "No evidence",
    short: "Evidence",
    description: "A claim without a quotation, figure or worked example.",
    nextAction: "Add one piece of evidence and say what it proves.",
  },
  {
    kind: "term-misuse",
    label: "Term misused",
    short: "Term",
    description: "A syllabus term is used with a different meaning.",
    nextAction: "Write the definition first, then use the term.",
  },
  {
    kind: "structure",
    label: "Structure",
    short: "Structure",
    description: "The answer does not follow the parts of the question.",
    nextAction: "Split the answer into one paragraph per question part.",
  },
  {
    kind: "unsupported-claim",
    label: "Unsupported claim",
    short: "Claim",
    description: "A judgement or generalisation with nothing behind it.",
    nextAction: "Qualify the claim or support it with the text.",
  },
  {
    kind: "unfinished",
    label: "Unfinished",
    short: "Unfinished",
    description: "The answer stops before the question is fully answered.",
    nextAction: "Write the last sentence the question asks for.",
  },
] as const;

export const ERROR_KIND_LABELS: Record<ErrorKind, string> = Object.fromEntries(
  ERROR_KIND_META.map((meta) => [meta.kind, meta.label]),
) as Record<ErrorKind, string>;

export const ERROR_KIND_BY_KIND = Object.fromEntries(
  ERROR_KIND_META.map((meta) => [meta.kind, meta]),
) as Record<ErrorKind, ErrorKindMeta>;

export const ALL_ERROR_KINDS = ERROR_KIND_META.map((meta) => meta.kind);

export function isErrorKind(value: unknown): value is ErrorKind {
  return typeof value === "string" && ALL_ERROR_KINDS.includes(value as ErrorKind);
}
