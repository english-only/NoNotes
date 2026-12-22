import { z } from "zod";

import type { ErrorKind } from "@/lib/database/manan/schema";
import calibrationV1 from "../../../../tests/marking/calibration.v1.json";
import { ALL_ERROR_KINDS, isErrorKind } from "./errors";

/**
 * L10 marking calibration harness (SPEC §14.8, §20.1).
 *
 * Pure validation and scoring for the Manan-authored calibration corpus.
 * No network access and no provider key handling here: live model runs belong
 * to `scripts/marking/run-calibration.mjs`.
 *
 * Agreement interpretation (stated explicitly so it cannot drift):
 * - A criterion mark is "within ±1" when |awarded - referenceMark| <= 1.
 * - Overall agreement = (criterion marks within ±1) / (total criterion marks),
 *   weighted by each criterion's `marks`.
 * - Per-question agreement uses the same weighted calculation inside one case.
 * - The gate passes when overall agreement >= 80% and every question >= 50%.
 */

export const CALIBRATION_FIXTURE_VERSION = "calibration.v1" as const;
export const CALIBRATION_PROVENANCE = "manan-original" as const;

export const COURSE_FAMILIES = [
  "English",
  "Mathematics",
  "Science",
  "HSIE",
  "TAS",
] as const;
export const QUESTION_TYPES = ["mc", "short", "extended"] as const;

export const CALIBRATION_CASE_COUNT = 24;

export const BANNED_SOURCE_TEXT_PATTERNS: readonly { label: string; pattern: RegExp }[] = [
  { label: "NESA", pattern: /\bnesa\b/i },
  { label: "past paper", pattern: /\bpast[\s-]+papers?\b/i },
  { label: "Board of Studies", pattern: /\bboard\s+of\s+studies\b/i },
];

export function containsBannedSourceText(text: string): boolean {
  return BANNED_SOURCE_TEXT_PATTERNS.some(({ pattern }) => pattern.test(text));
}

export const CalibrationErrorKindSchema = z.custom<ErrorKind>(
  (value) => isErrorKind(value),
  { message: "Unknown error kind" },
);

export const CalibrationCriterionSchema = z
  .object({
    id: z.string().min(1),
    text: z.string().min(1),
    marks: z.number().int().positive(),
    referenceMark: z.number().min(0),
  })
  .superRefine((criterion, ctx) => {
    if (criterion.referenceMark > criterion.marks) {
      ctx.addIssue({
        code: "custom",
        path: ["referenceMark"],
        message: "referenceMark must be between 0 and criterion marks",
      });
    }
    if (containsBannedSourceText(criterion.text)) {
      ctx.addIssue({
        code: "custom",
        path: ["text"],
        message: "Criterion text must not contain NESA/past-paper source wording",
      });
    }
  });

export const CalibrationCaseSchema = z
  .object({
    id: z.string().min(1),
    courseFamily: z.enum(COURSE_FAMILIES),
    questionType: z.enum(QUESTION_TYPES),
    prompt: z.string().min(1),
    marks: z.number().int().positive(),
    criteria: z.array(CalibrationCriterionSchema).min(2),
    studentAnswer: z.string().min(1),
    expectedErrorKinds: z.array(CalibrationErrorKindSchema),
  })
  .superRefine((item, ctx) => {
    if (containsBannedSourceText(item.prompt)) {
      ctx.addIssue({
        code: "custom",
        path: ["prompt"],
        message: "Prompt must be Manan-original and must not cite NESA/past-paper wording",
      });
    }
    if (containsBannedSourceText(item.studentAnswer)) {
      ctx.addIssue({
        code: "custom",
        path: ["studentAnswer"],
        message: "Student answer must not cite NESA/past-paper wording",
      });
    }
    const criteriaSum = item.criteria.reduce((sum, criterion) => sum + criterion.marks, 0);
    if (criteriaSum !== item.marks) {
      ctx.addIssue({
        code: "custom",
        path: ["criteria"],
        message: `Criteria marks (${criteriaSum}) must add up to question marks (${item.marks})`,
      });
    }
    const ids = new Set<string>();
    for (const criterion of item.criteria) {
      if (ids.has(criterion.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["criteria"],
          message: `Duplicate criterion id "${criterion.id}"`,
        });
      }
      ids.add(criterion.id);
    }
  });

export const CalibrationFixtureSchema = z
  .object({
    version: z.literal(CALIBRATION_FIXTURE_VERSION),
    provenance: z.literal(CALIBRATION_PROVENANCE),
    description: z.string().optional(),
    cases: z.array(CalibrationCaseSchema),
  })
  .superRefine((fixture, ctx) => {
    if (fixture.cases.length !== CALIBRATION_CASE_COUNT) {
      ctx.addIssue({
        code: "custom",
        path: ["cases"],
        message: `Fixture must contain exactly ${CALIBRATION_CASE_COUNT} cases`,
      });
    }
    const ids = new Set<string>();
    for (const item of fixture.cases) {
      if (ids.has(item.id)) {
        ctx.addIssue({
          code: "custom",
          path: ["cases"],
          message: `Duplicate case id "${item.id}"`,
        });
      }
      ids.add(item.id);
    }
    const types = new Set(fixture.cases.map((item) => item.questionType));
    for (const type of QUESTION_TYPES) {
      if (!types.has(type)) {
        ctx.addIssue({
          code: "custom",
          path: ["cases"],
          message: `Fixture must include question type "${type}"`,
        });
      }
    }
    const families = new Set(fixture.cases.map((item) => item.courseFamily));
    for (const family of COURSE_FAMILIES) {
      if (!families.has(family)) {
        ctx.addIssue({
          code: "custom",
          path: ["cases"],
          message: `Fixture must include course family "${family}"`,
        });
      }
    }
    const represented = new Set(
      fixture.cases.flatMap((item) => item.expectedErrorKinds),
    );
    for (const kind of ALL_ERROR_KINDS) {
      if (!represented.has(kind)) {
        ctx.addIssue({
          code: "custom",
          path: ["cases"],
          message: `Fixture must represent error kind "${kind}"`,
        });
      }
    }
  });

export const CalibrationCriterionPredictionSchema = z.object({
  criterionId: z.string().min(1),
  awarded: z.number().min(0),
});

export const CalibrationPredictionSchema = z.object({
  caseId: z.string().min(1),
  criteria: z.array(CalibrationCriterionPredictionSchema).min(1),
  quoted: z.string().min(1),
  nextStep: z.string().min(1),
  errorKinds: z.array(CalibrationErrorKindSchema),
  summary: z.string().optional(),
});

export type CalibrationCriterion = z.infer<typeof CalibrationCriterionSchema>;
export type CalibrationCase = z.infer<typeof CalibrationCaseSchema>;
export type CalibrationFixture = z.infer<typeof CalibrationFixtureSchema>;
export type CalibrationCriterionPrediction = z.infer<
  typeof CalibrationCriterionPredictionSchema
>;
export type CalibrationPrediction = z.infer<typeof CalibrationPredictionSchema>;

export function parseCalibrationFixture(raw: unknown): CalibrationFixture {
  const result = CalibrationFixtureSchema.safeParse(raw);
  if (!result.success) {
    const detail = result.error.issues
      .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
      .join("; ");
    throw new Error(`Invalid calibration fixture: ${detail}`);
  }
  return result.data;
}

/**
 * Loads the versioned v1 corpus, or parses a supplied fixture object/JSON.
 * Pure: no filesystem access at call time (the v1 JSON is bundled statically).
 */
export function loadCalibrationFixture(raw?: unknown): CalibrationFixture {
  return parseCalibrationFixture(raw ?? calibrationV1);
}

export const CALIBRATION_GATE = {
  tolerance: 1,
  overallMinAgreement: 0.8,
  perQuestionMinAgreement: 0.5,
} as const;

export type CalibrationMismatch = {
  caseId: string;
  criterionId: string;
  criterionMarks: number;
  referenceMark: number;
  awarded: number | null;
  delta: number | null;
  reason: "outside-tolerance" | "missing-prediction" | "missing-criterion";
};

export type CalibrationQuestionScore = {
  caseId: string;
  courseFamily: CalibrationCase["courseFamily"];
  questionType: CalibrationCase["questionType"];
  criterionMarksTotal: number;
  criterionMarksWithinOne: number;
  agreement: number;
  criteriaTotal: number;
  criteriaWithinOne: number;
  passed: boolean;
};

export type CalibrationScore = {
  passed: boolean;
  overallAgreement: number;
  overallCriterionMarksWithinOne: number;
  overallCriterionMarksTotal: number;
  questions: CalibrationQuestionScore[];
  counts: {
    cases: number;
    criteria: number;
    criteriaWithinOne: number;
    criterionMarks: number;
    criterionMarksWithinOne: number;
    questionsPassed: number;
    questionsFailed: number;
  };
  mismatches: CalibrationMismatch[];
  gate: typeof CALIBRATION_GATE;
};

/**
 * Scores model predictions against the reference marks. Every prediction is
 * validated with zod, including the closed error-kind list. Missing cases or
 * criteria count as failures rather than being silently skipped.
 */
export function scoreCalibration(
  cases: readonly CalibrationCase[],
  predictions: readonly unknown[],
): CalibrationScore {
  const parsedPredictions: CalibrationPrediction[] = predictions.map((raw, index) => {
    const result = CalibrationPredictionSchema.safeParse(raw);
    if (!result.success) {
      const detail = result.error.issues
        .map((issue) => `${issue.path.join(".") || "(root)"}: ${issue.message}`)
        .join("; ");
      throw new Error(`Invalid calibration prediction at index ${index}: ${detail}`);
    }
    return result.data;
  });

  const caseIds = new Set(cases.map((item) => item.id));
  const byCaseId = new Map<string, CalibrationPrediction>();
  for (const prediction of parsedPredictions) {
    if (!caseIds.has(prediction.caseId)) {
      throw new Error(`Prediction references unknown case "${prediction.caseId}"`);
    }
    if (byCaseId.has(prediction.caseId)) {
      throw new Error(`Duplicate prediction for case "${prediction.caseId}"`);
    }
    byCaseId.set(prediction.caseId, prediction);
  }

  let overallCriterionMarksTotal = 0;
  let overallCriterionMarksWithinOne = 0;
  let criteriaTotal = 0;
  let criteriaWithinOne = 0;
  const mismatches: CalibrationMismatch[] = [];
  const questions: CalibrationQuestionScore[] = [];

  for (const item of cases) {
    const prediction = byCaseId.get(item.id);
    let questionMarksTotal = 0;
    let questionMarksWithinOne = 0;
    let questionCriteriaTotal = 0;
    let questionCriteriaWithinOne = 0;

    for (const criterion of item.criteria) {
      const predictedCriterion = prediction?.criteria.find(
        (entry) => entry.criterionId === criterion.id,
      );
      const awarded = predictedCriterion ? predictedCriterion.awarded : null;
      const withinOne =
        awarded !== null &&
        Math.abs(awarded - criterion.referenceMark) <= CALIBRATION_GATE.tolerance;

      questionMarksTotal += criterion.marks;
      questionCriteriaTotal += 1;
      overallCriterionMarksTotal += criterion.marks;
      criteriaTotal += 1;

      if (withinOne) {
        questionMarksWithinOne += criterion.marks;
        questionCriteriaWithinOne += 1;
        overallCriterionMarksWithinOne += criterion.marks;
        criteriaWithinOne += 1;
      } else {
        mismatches.push({
          caseId: item.id,
          criterionId: criterion.id,
          criterionMarks: criterion.marks,
          referenceMark: criterion.referenceMark,
          awarded,
          delta: awarded === null ? null : awarded - criterion.referenceMark,
          reason:
            awarded === null
              ? prediction
                ? "missing-criterion"
                : "missing-prediction"
              : "outside-tolerance",
        });
      }
    }

    const questionAgreement =
      questionMarksTotal > 0 ? questionMarksWithinOne / questionMarksTotal : 0;

    questions.push({
      caseId: item.id,
      courseFamily: item.courseFamily,
      questionType: item.questionType,
      criterionMarksTotal: questionMarksTotal,
      criterionMarksWithinOne: questionMarksWithinOne,
      agreement: questionAgreement,
      criteriaTotal: questionCriteriaTotal,
      criteriaWithinOne: questionCriteriaWithinOne,
      passed: questionAgreement >= CALIBRATION_GATE.perQuestionMinAgreement,
    });
  }

  const overallAgreement =
    overallCriterionMarksTotal > 0
      ? overallCriterionMarksWithinOne / overallCriterionMarksTotal
      : 0;
  const questionsPassed = questions.filter((question) => question.passed).length;
  const questionsFailed = questions.length - questionsPassed;
  const passed =
    questions.length > 0 &&
    overallAgreement >= CALIBRATION_GATE.overallMinAgreement &&
    questionsFailed === 0;

  return {
    passed,
    overallAgreement,
    overallCriterionMarksWithinOne,
    overallCriterionMarksTotal,
    questions,
    counts: {
      cases: questions.length,
      criteria: criteriaTotal,
      criteriaWithinOne,
      criterionMarks: overallCriterionMarksTotal,
      criterionMarksWithinOne: overallCriterionMarksWithinOne,
      questionsPassed,
      questionsFailed,
    },
    mismatches,
    gate: CALIBRATION_GATE,
  };
}
