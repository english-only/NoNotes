import { describe, expect, it } from "vitest";

import {
  allQuestions,
  criteriaForQuestion,
  emptyStructure,
  normalizeStructure,
  parsePaperStructure,
  sectionRanges,
  suggestedPaperTitle,
} from "./paper";

const PAPER = `Mathematics Advanced
2024 Trial Examination
Reading time: 5 minutes
Working time: 2 hours
Total marks: 12

Section I
Multiple Choice Questions

1. Which expression is equivalent to 2x + 3x?
A. 5x
B. 6x
C. 5x²
D. 6x²
(2 marks)

Section II
Short Answer Questions

2. Solve 2x + 4 = 10. (3 marks)

3. Explain why the derivative of x² is 2x. (7 marks)`;

describe("parsePaperStructure", () => {
  it("reads the heading, year, times and declared marks", () => {
    const result = parsePaperStructure([PAPER], "paper.pdf");
    expect(result.title).toBe("Mathematics Advanced");
    expect(result.year).toBe(2024);
    expect(result.durationMinutes).toBe(120);
    expect(result.readingMinutes).toBe(5);
    expect(result.totalMarks).toBe(12);
    expect(result.confidence).toBe("high");
    expect(result.warnings).toEqual([]);
  });

  it("builds sections and questions in order", () => {
    const result = parsePaperStructure([PAPER]);
    const questions = allQuestions(result);
    expect(questions).toHaveLength(3);
    expect(questions.map((question) => question.number)).toEqual(["1", "2", "3"]);
    expect(questions.map((question) => question.marks)).toEqual([2, 3, 7]);
    expect(result.sections.map((section) => section.title)).toEqual([
      "Section I",
      "Section II",
    ]);
    expect(result.sections[0].instructions).toContain("Multiple Choice");
  });

  it("detects multiple choice and extended response types", () => {
    const [mc, , extended] = allQuestions(parsePaperStructure([PAPER]));
    expect(mc.type).toBe("mc");
    expect(extended.type).toBe("extended");
  });

  it("keeps the marks line out of the question prompt", () => {
    const [, short] = allQuestions(parsePaperStructure([PAPER]));
    expect(short.prompt).toBe("Solve 2x + 4 = 10.");
  });

  it("falls back to one editable question and warns when numbering is absent", () => {
    const result = parsePaperStructure(
      ["A paper with no question numbers but a lot of prose.\n\nMore prose.\n"],
      "Scan.pdf",
    );
    expect(allQuestions(result)).toHaveLength(1);
    expect(result.confidence).toBe("low");
    expect(result.warnings.length).toBeGreaterThan(0);
    expect(result.durationMinutes).toBe(0);
  });

  it("warns when the declared total does not match the questions", () => {
    const result = parsePaperStructure([
      "Chemistry\nTotal marks: 40\n\n1. Define an acid. (3 marks)\n2. Explain titration. (5 marks)",
    ]);
    expect(result.warnings.some((warning) => warning.includes("40"))).toBe(true);
  });

  it("uses the file name as the title when the page has no heading", () => {
    const result = parsePaperStructure(["1. Define an acid. (3 marks)"], "Chemistry_Trial_2023.pdf");
    expect(result.title).toBe("Chemistry Trial 2023");
  });
});

describe("criteriaForQuestion", () => {
  it("always adds back to the question marks", () => {
    for (const marks of [1, 2, 3, 4, 5, 6, 8, 10, 15, 25]) {
      const criteria = criteriaForQuestion(marks, "Explain the process.");
      expect(criteria.reduce((sum, criterion) => sum + criterion.marks, 0)).toBe(marks);
    }
  });
});

describe("normalizeStructure", () => {
  it("recomputes the total and clamps bad values", () => {
    const structure = emptyStructure("Paper");
    structure.sections[0].questions = [
      { ...structure.sections[0].questions[0], marks: 999, prompt: "  Question  " },
      { ...structure.sections[0].questions[0], marks: 0, prompt: "Second" },
    ];
    const normalized = normalizeStructure(structure);
    expect(normalized.totalMarks).toBe(51);
    expect(normalized.sections[0].questions[0].prompt).toBe("Question");
    expect(normalized.durationMinutes).toBe(120);
  });

  it("keeps the duration inside 5–360 minutes", () => {
    const structure = emptyStructure("Paper");
    expect(normalizeStructure({ ...structure, durationMinutes: 1 }).durationMinutes).toBe(5);
    expect(normalizeStructure({ ...structure, durationMinutes: 900 }).durationMinutes).toBe(360);
  });
});

describe("sections and titles", () => {
  it("maps sections to question ranges", () => {
    const structure = parsePaperStructure([PAPER]);
    expect(sectionRanges(structure)).toEqual([
      { title: "Section I", start: 0, end: 1 },
      { title: "Section II", start: 1, end: 3 },
    ]);
  });

  it("suggests a readable title from a file name", () => {
    expect(suggestedPaperTitle("2019_HSC_Physics.pdf")).toBe("2019 HSC Physics");
    expect(suggestedPaperTitle("paper.docx")).toBe("paper");
  });
});
