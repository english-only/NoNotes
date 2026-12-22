import { describe, expect, it } from "vitest";

import rawFixture from "../../../../tests/marking/calibration.v1.json";
import rawReferencePredictions from "../../../../tests/marking/predictions.reference.json";
import { ALL_ERROR_KINDS } from "./errors";
import {
  BANNED_SOURCE_TEXT_PATTERNS,
  CALIBRATION_FIXTURE_VERSION,
  CALIBRATION_GATE,
  CALIBRATION_PROVENANCE,
  COURSE_FAMILIES,
  QUESTION_TYPES,
  containsBannedSourceText,
  loadCalibrationFixture,
  parseCalibrationFixture,
  scoreCalibration,
  type CalibrationCase,
  type CalibrationCriterion,
} from "./calibration";

function cloneFixture(): Record<string, unknown> {
  return JSON.parse(JSON.stringify(rawFixture)) as Record<string, unknown>;
}

function makeCase(
  id: string,
  criteria: CalibrationCriterion[],
  questionType: CalibrationCase["questionType"] = "short",
): CalibrationCase {
  return {
    id,
    courseFamily: "English",
    questionType,
    prompt: `Original prompt for ${id}`,
    marks: criteria.reduce((sum, criterion) => sum + criterion.marks, 0),
    criteria,
    studentAnswer: `Original answer for ${id}.`,
    expectedErrorKinds: [],
  };
}

function makePrediction(
  item: CalibrationCase,
  marksById: Record<string, number>,
  overrides: Partial<{
    quoted: string;
    nextStep: string;
    errorKinds: string[];
  }> = {},
) {
  return {
    caseId: item.id,
    criteria: item.criteria.map((criterion) => ({
      criterionId: criterion.id,
      awarded: marksById[criterion.id] ?? 0,
    })),
    quoted: overrides.quoted ?? `Quoted sentence for ${item.id}.`,
    nextStep: overrides.nextStep ?? "Name the cause, then link it to the effect.",
    errorKinds: overrides.errorKinds ?? [],
  };
}

describe("calibration fixture validity", () => {
  it("loads a versioned Manan-original fixture with 24 unique cases", () => {
    const fixture = loadCalibrationFixture();
    expect(fixture.version).toBe(CALIBRATION_FIXTURE_VERSION);
    expect(fixture.provenance).toBe(CALIBRATION_PROVENANCE);
    expect(fixture.cases).toHaveLength(24);
    expect(new Set(fixture.cases.map((item) => item.id)).size).toBe(24);
  });

  it("covers every question type, course family and error kind", () => {
    const { cases } = loadCalibrationFixture();

    for (const type of QUESTION_TYPES) {
      expect(cases.some((item) => item.questionType === type)).toBe(true);
    }
    for (const family of COURSE_FAMILIES) {
      expect(cases.some((item) => item.courseFamily === family)).toBe(true);
    }

    expect(cases.filter((item) => item.questionType === "mc")).toHaveLength(5);
    expect(cases.filter((item) => item.questionType === "short")).toHaveLength(11);
    expect(cases.filter((item) => item.questionType === "extended")).toHaveLength(8);
    expect(cases.filter((item) => item.courseFamily === "English")).toHaveLength(5);
    expect(cases.filter((item) => item.courseFamily === "Mathematics")).toHaveLength(5);
    expect(cases.filter((item) => item.courseFamily === "Science")).toHaveLength(5);
    expect(cases.filter((item) => item.courseFamily === "HSIE")).toHaveLength(5);
    expect(cases.filter((item) => item.courseFamily === "TAS")).toHaveLength(4);

    const errorCounts = new Map<string, number>();
    for (const kind of ALL_ERROR_KINDS) errorCounts.set(kind, 0);
    for (const item of cases) {
      for (const kind of item.expectedErrorKinds) {
        expect(ALL_ERROR_KINDS).toContain(kind);
        errorCounts.set(kind, (errorCounts.get(kind) ?? 0) + 1);
      }
    }
    for (const kind of ALL_ERROR_KINDS) {
      expect(errorCounts.get(kind) ?? 0).toBeGreaterThanOrEqual(2);
    }
  });

  it("keeps marks, criteria and reference marks consistent", () => {
    const { cases } = loadCalibrationFixture();
    for (const item of cases) {
      expect(item.criteria.length).toBeGreaterThanOrEqual(2);
      expect(new Set(item.criteria.map((criterion) => criterion.id)).size).toBe(
        item.criteria.length,
      );
      const criteriaSum = item.criteria.reduce((sum, criterion) => sum + criterion.marks, 0);
      expect(criteriaSum).toBe(item.marks);
      for (const criterion of item.criteria) {
        expect(criterion.marks).toBeGreaterThan(0);
        expect(criterion.referenceMark).toBeGreaterThanOrEqual(0);
        expect(criterion.referenceMark).toBeLessThanOrEqual(criterion.marks);
      }
    }
  });

  it("contains no NESA, past-paper or Board of Studies wording", () => {
    const { cases } = loadCalibrationFixture();
    const textFields = (item: CalibrationCase) => [
      item.prompt,
      item.studentAnswer,
      ...item.criteria.map((criterion) => criterion.text),
    ];
    for (const item of cases) {
      for (const text of textFields(item)) {
        expect(containsBannedSourceText(text)).toBe(false);
        for (const { pattern } of BANNED_SOURCE_TEXT_PATTERNS) {
          expect(pattern.test(text)).toBe(false);
        }
      }
    }
    expect(containsBannedSourceText("Source: NESA 2024 paper")).toBe(true);
    expect(containsBannedSourceText("A past paper question")).toBe(true);
    expect(containsBannedSourceText("Board of Studies rubric")).toBe(true);
  });

  it("rejects tampered fixtures with clear validation errors", () => {
    const badProvenance = cloneFixture();
    badProvenance.provenance = "copied-external";
    expect(() => parseCalibrationFixture(badProvenance)).toThrow(/provenance/i);

    const badMarks = cloneFixture();
    (badMarks.cases as { marks: number }[])[0].marks = 99;
    expect(() => parseCalibrationFixture(badMarks)).toThrow(/add up to question marks/i);

    const badReference = cloneFixture();
    (badReference.cases as { criteria: { referenceMark: number }[] }[])[0].criteria[0].referenceMark = 50;
    expect(() => parseCalibrationFixture(badReference)).toThrow(/referenceMark/i);

    const duplicateId = cloneFixture();
    const cases = duplicateId.cases as { id: string }[];
    cases[1].id = cases[0].id;
    expect(() => parseCalibrationFixture(duplicateId)).toThrow(/Duplicate case id/i);

    const tooFewCases = cloneFixture();
    (tooFewCases.cases as unknown[]).pop();
    expect(() => parseCalibrationFixture(tooFewCases)).toThrow(/exactly 24 cases/i);

    const missingErrorKind = cloneFixture();
    for (const item of missingErrorKind.cases as { expectedErrorKinds: string[] }[]) {
      item.expectedErrorKinds = item.expectedErrorKinds.filter((kind) => kind !== "unfinished");
    }
    expect(() => parseCalibrationFixture(missingErrorKind)).toThrow(/error kind "unfinished"/i);

    const unknownErrorKind = cloneFixture();
    (unknownErrorKind.cases as { expectedErrorKinds: string[] }[])[0].expectedErrorKinds = [
      "made-up-kind",
    ];
    expect(() => parseCalibrationFixture(unknownErrorKind)).toThrow(/Unknown error kind/i);

    const bannedPrompt = cloneFixture();
    (bannedPrompt.cases as { prompt: string }[])[0].prompt = "This is a NESA past paper question.";
    expect(() => parseCalibrationFixture(bannedPrompt)).toThrow(/NESA\/past-paper/i);

    const tooFewCriteria = cloneFixture();
    (tooFewCriteria.cases as { criteria: unknown[]; marks: number }[])[0].criteria = [
      { id: "c1", text: "Only one criterion", marks: 4, referenceMark: 2 },
    ];
    (tooFewCriteria.cases as { marks: number }[])[0].marks = 4;
    expect(() => parseCalibrationFixture(tooFewCriteria)).toThrow();
  });

  it("loads via parseCalibrationFixture and rejects non-objects", () => {
    expect(parseCalibrationFixture(cloneFixture()).cases).toHaveLength(24);
    expect(() => loadCalibrationFixture({ version: "calibration.v1" })).toThrow(
      /Invalid calibration fixture/i,
    );
  });
});

describe("calibration scoring math", () => {
  it("passes reference predictions at 100% with no mismatches", () => {
    const fixture = loadCalibrationFixture();
    const score = scoreCalibration(fixture.cases, rawReferencePredictions.predictions);
    expect(score.passed).toBe(true);
    expect(score.overallAgreement).toBe(1);
    expect(score.overallCriterionMarksWithinOne).toBe(score.overallCriterionMarksTotal);
    expect(score.counts.cases).toBe(24);
    expect(score.counts.questionsPassed).toBe(24);
    expect(score.counts.questionsFailed).toBe(0);
    expect(score.counts.criteria).toBe(49);
    expect(score.mismatches).toEqual([]);
    expect(score.questions.every((question) => question.agreement === 1)).toBe(true);
  });

  it("counts ±1 as within tolerance and rejects a delta of 2", () => {
    const item = makeCase("q1", [
      { id: "c1", text: "First", marks: 5, referenceMark: 5 },
      { id: "c2", text: "Second", marks: 5, referenceMark: 5 },
    ]);
    const within = scoreCalibration([item], [makePrediction(item, { c1: 4, c2: 6 })]);
    expect(within.overallAgreement).toBe(1);
    expect(within.mismatches).toEqual([]);

    const outside = scoreCalibration([item], [makePrediction(item, { c1: 5, c2: 3 })]);
    expect(outside.passed).toBe(false);
    expect(outside.overallAgreement).toBe(0.5);
    expect(outside.mismatches).toHaveLength(1);
    expect(outside.mismatches[0]).toMatchObject({
      caseId: "q1",
      criterionId: "c2",
      referenceMark: 5,
      awarded: 3,
      delta: -2,
      reason: "outside-tolerance",
    });
  });

  it("passes exactly at 80% overall and fails below it", () => {
    const item = makeCase("q1", [
      { id: "c1", text: "First", marks: 4, referenceMark: 4 },
      { id: "c2", text: "Second", marks: 4, referenceMark: 4 },
      { id: "c3", text: "Third", marks: 2, referenceMark: 2 },
    ]);
    const borderline = scoreCalibration([item], [makePrediction(item, { c1: 4, c2: 4, c3: 0 })]);
    expect(borderline.overallAgreement).toBe(0.8);
    expect(borderline.overallAgreement).toBe(CALIBRATION_GATE.overallMinAgreement);
    expect(borderline.passed).toBe(true);

    const below = scoreCalibration([item], [makePrediction(item, { c1: 2, c2: 4, c3: 2 })]);
    expect(below.overallAgreement).toBe(0.6);
    expect(below.passed).toBe(false);
  });

  it("fails when one question is below 50% even if overall is above 80%", () => {
    const strong = makeCase("q1", [
      { id: "c1", text: "First", marks: 10, referenceMark: 10 },
      { id: "c2", text: "Second", marks: 10, referenceMark: 10 },
    ]);
    const weak = makeCase("q2", [
      { id: "c1", text: "First", marks: 2, referenceMark: 2 },
      { id: "c2", text: "Second", marks: 2, referenceMark: 2 },
    ]);
    const score = scoreCalibration(
      [strong, weak],
      [makePrediction(strong, { c1: 10, c2: 10 }), makePrediction(weak, { c1: 0, c2: 0 })],
    );
    expect(score.overallAgreement).toBeCloseTo(20 / 24, 10);
    expect(score.overallAgreement).toBeGreaterThanOrEqual(CALIBRATION_GATE.overallMinAgreement);
    expect(score.questions.find((question) => question.caseId === "q2")?.passed).toBe(false);
    expect(score.counts.questionsFailed).toBe(1);
    expect(score.passed).toBe(false);
  });

  it("weights agreement by criterion marks", () => {
    const item = makeCase("q1", [
      { id: "c1", text: "Heavy", marks: 4, referenceMark: 4 },
      { id: "c2", text: "Light", marks: 1, referenceMark: 1 },
    ]);
    const score = scoreCalibration([item], [makePrediction(item, { c1: 2, c2: 1 })]);
    expect(score.overallAgreement).toBe(0.2);
    expect(score.questions[0].criterionMarksWithinOne).toBe(1);
    expect(score.questions[0].criterionMarksTotal).toBe(5);
  });

  it("records missing predictions and missing criteria as failures", () => {
    const first = makeCase("q1", [
      { id: "c1", text: "First", marks: 2, referenceMark: 2 },
      { id: "c2", text: "Second", marks: 2, referenceMark: 2 },
    ]);
    const second = makeCase("q2", [
      { id: "c1", text: "First", marks: 2, referenceMark: 2 },
      { id: "c2", text: "Second", marks: 2, referenceMark: 2 },
    ]);
    const partialPrediction = {
      ...makePrediction(first, { c1: 2 }),
      criteria: [{ criterionId: "c1", awarded: 2 }],
    };
    const score = scoreCalibration([first, second], [partialPrediction]);
    expect(score.mismatches).toHaveLength(3);
    expect(score.mismatches.find((m) => m.caseId === "q1" && m.criterionId === "c2")).toMatchObject({
      awarded: null,
      reason: "missing-criterion",
    });
    expect(
      score.mismatches.filter((m) => m.caseId === "q2").every((m) => m.reason === "missing-prediction"),
    ).toBe(true);
    expect(score.passed).toBe(false);
  });

  it("validates prediction shape and the closed error-kind list", () => {
    const item = makeCase("q1", [
      { id: "c1", text: "First", marks: 2, referenceMark: 2 },
      { id: "c2", text: "Second", marks: 2, referenceMark: 2 },
    ]);
    expect(() =>
      scoreCalibration([item], [makePrediction(item, { c1: 2, c2: 2 }, { errorKinds: ["made-up"] })]),
    ).toThrow(/Unknown error kind/i);

    expect(() =>
      scoreCalibration([item], [makePrediction(item, { c1: 2, c2: 2 }, { quoted: "" })]),
    ).toThrow(/quoted/i);

    expect(() =>
      scoreCalibration([item], [makePrediction(item, { c1: 2, c2: 2 }, { nextStep: "" })]),
    ).toThrow(/nextStep/i);

    expect(() =>
      scoreCalibration([item], [{ ...makePrediction(item, { c1: 2, c2: 2 }), caseId: "unknown" }]),
    ).toThrow(/unknown case/i);

    expect(() =>
      scoreCalibration([item], [
        makePrediction(item, { c1: 2, c2: 2 }),
        makePrediction(item, { c1: 2, c2: 2 }),
      ]),
    ).toThrow(/Duplicate prediction/i);

    const acceptsAllKinds = scoreCalibration([item], [
      makePrediction(item, { c1: 2, c2: 2 }, { errorKinds: [...ALL_ERROR_KINDS] }),
    ]);
    expect(acceptsAllKinds.passed).toBe(true);
  });
});
