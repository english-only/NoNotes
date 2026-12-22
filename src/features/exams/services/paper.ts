/**
 * Turns the text of a past paper into an editable structure.
 *
 * The parser is deliberately conservative: it reports `warnings` and a
 * `confidence` level, and the learner confirms or corrects every question in
 * the import dialog before anything is written. A wrong structure is worse
 * than an empty one, so it never guesses silently.
 */

import type { Criterion, QuestionType } from "@/lib/database/manan/schema";

export type PaperQuestionDraft = {
  /** Local id, stable while editing. */
  id: string;
  number: string;
  prompt: string;
  marks: number;
  type: QuestionType;
  sectionTitle: string;
  modelAnswer: string | null;
};

export type PaperSectionDraft = {
  id: string;
  title: string;
  instructions: string;
  questions: PaperQuestionDraft[];
};

export type PaperStructure = {
  title: string;
  year: number | null;
  durationMinutes: number;
  readingMinutes: number;
  totalMarks: number;
  sections: PaperSectionDraft[];
  /** How the parse went. Low confidence gets a visible warning in the dialog. */
  confidence: "high" | "low";
  warnings: string[];
};

const SECTION_PATTERNS = [
  /^\s*section\s+(?:i|ii|iii|iv|v|[a-e])\b.*$/i,
  /^\s*(?:multiple choice|short answer|extended response|extended answer)(?: questions?)?\s*$/i,
];

const QUESTION_START = /^\s*(?:question\s+)?(\d{1,2})\s*[.):]\s+/i;
const MARKS_PATTERN = /\(?\s*(\d{1,2})\s*marks?\s*\)?/i;
const DURATION_PATTERN =
  /(?:working\s+time|time\s+allowed)\s*[:\-]?\s*(\d+)\s*(hours?|hrs?|h|minutes?|mins?|m)\b/i;
const READING_PATTERN = /reading\s+time\s*[:\-]?\s*(\d+)\s*(?:minutes?|mins?|m)\b/i;
const TOTAL_MARKS_PATTERN = /total\s*(?:marks?)?\s*[:\-]\s*(\d{1,3})/i;

let localCounter = 0;
function localId(prefix: string): string {
  localCounter += 1;
  return `${prefix}-${localCounter.toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
}

function cleanLines(text: string): string[] {
  return text
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/\s+$/g, ""));
}

function firstMeaningfulLine(lines: string[], fallback: string): string {
  for (const line of lines.slice(0, 40)) {
    const trimmed = line.trim();
    if (trimmed.length < 4 || trimmed.length > 110) continue;
    if (QUESTION_START.test(trimmed)) continue;
    if (SECTION_PATTERNS.some((pattern) => pattern.test(trimmed))) continue;
    if (/^(reading time|working time|time allowed|total marks?)/i.test(trimmed)) continue;
    return trimmed;
  }
  return fallback;
}

function detectMinutes(text: string, pattern: RegExp): number | null {
  const match = pattern.exec(text);
  if (!match) return null;
  const value = Number(match[1]);
  if (!Number.isFinite(value)) return null;
  return /^(hours?|hrs?|h)$/i.test(match[2]) ? value * 60 : value;
}

function isSectionHeading(line: string): boolean {
  return SECTION_PATTERNS.some((pattern) => pattern.test(line.trim()));
}

function questionType(prompt: string, marks: number): QuestionType {
  if (
    /(?:^|\n)\s*(?:A|B|C|D)[.)]\s+\S/.test(prompt) ||
    /multiple[- ]choice/i.test(prompt)
  ) {
    return "mc";
  }
  if (marks >= 6) return "extended";
  return "short";
}

function stripMarksLine(prompt: string): { prompt: string; marks: number | null } {
  const lines = prompt.split("\n");
  let marks: number | null = null;
  // Look at the tail first: the mark value usually closes the question.
  for (let index = lines.length - 1; index >= Math.max(0, lines.length - 4); index -= 1) {
    const match = MARKS_PATTERN.exec(lines[index]);
    if (match) {
      marks = Number(match[1]);
      const rest = lines[index].replace(MARKS_PATTERN, "").trim();
      if (/^[\s(]*\d{1,2}\s*marks?[\s)]*$/i.test(lines[index]) || rest === "") {
        lines.splice(index, 1);
      } else {
        lines[index] = rest;
      }
      break;
    }
  }
  return { prompt: lines.join("\n").trim(), marks };
}

/** Criteria whose marks always add back to the question's mark total. */
export function criteriaForQuestion(marks: number, prompt: string): Criterion[] {
  const safe = Math.max(1, Math.round(marks));
  if (safe < 6) {
    return [{ id: localId("criterion"), text: "Answers the question and supports the response", marks: safe }];
  }
  const first = Math.ceil(safe * 0.6);
  const second = safe - first;
  return [
    {
      id: localId("criterion"),
      text: /calculate|solve|find|evaluate/i.test(prompt)
        ? "Uses the correct method and shows working"
        : "Explains the key ideas accurately",
      marks: first,
    },
    {
      id: localId("criterion"),
      text: /calculate|solve|find|evaluate/i.test(prompt)
        ? "States the answer with correct units and reasoning"
        : "Supports the answer with evidence and clear structure",
      marks: second,
    },
  ];
}

/**
 * Parses page text into sections and questions. `fallbackTitle` is usually the
 * file name; it is only used when the page has no usable heading.
 */
export function parsePaperStructure(
  pages: ReadonlyArray<string>,
  fallbackTitle = "Untitled paper",
): PaperStructure {
  const text = pages.join("\n\n");
  const lines = cleanLines(text);
  const warnings: string[] = [];

  const title = firstMeaningfulLine(lines, suggestedPaperTitle(fallbackTitle));
  const yearMatch = /\b(19|20)\d{2}\b/.exec(title) ?? /\b(19|20)\d{2}\b/.exec(text.slice(0, 600));
  const year = yearMatch ? Number(yearMatch[0]) : null;

  const durationMinutes = detectMinutes(text, DURATION_PATTERN) ?? 0;
  const readingMinutes = detectMinutes(text, READING_PATTERN) ?? 0;
  if (!durationMinutes) warnings.push("No working time was found. Set the duration before you start.");

  const declaredTotal = TOTAL_MARKS_PATTERN.exec(text)?.[1];

  type RawQuestion = { number: string; lines: string[]; sectionTitle: string };
  type RawSection = { title: string; instructions: string[]; questions: RawQuestion[] };
  const sections: RawSection[] = [];
  let currentSection: RawSection = {
    title: "Section",
    instructions: [],
    questions: [],
  };
  sections.push(currentSection);
  let currentQuestion: RawQuestion | null = null;
  let instructions: string[] = [];

  for (const line of lines) {
    if (isSectionHeading(line)) {
      const heading = line.trim();
      if (currentSection.questions.length === 0) {
        if (currentSection.title === "Section") {
          currentSection.title = heading;
          // The lines before the first section are paper metadata, not
          // instructions for that section.
          instructions = [];
          currentSection.instructions = instructions;
        } else {
          // A second heading before any question ("Section I" then "Multiple
          // choice questions") is a sub-heading, not a new section.
          instructions = [...instructions, heading].filter(
            (entry) => entry.trim().length > 0,
          );
          currentSection.instructions = instructions;
        }
      } else {
        currentSection = {
          title: heading,
          instructions: [],
          questions: [],
        };
        sections.push(currentSection);
        instructions = [];
      }
      currentQuestion = null;
      continue;
    }

    const start = QUESTION_START.exec(line);
    if (start) {
      const number = start[1];
      const rest = line.slice(start[0].length).trim();
      currentQuestion = { number, lines: rest ? [rest] : [], sectionTitle: currentSection.title };
      currentSection.questions.push(currentQuestion);
      continue;
    }

    if (currentQuestion) {
      currentQuestion.lines.push(line);
    } else {
      instructions.push(line);
      if (currentSection.questions.length === 0) {
        currentSection.instructions = instructions;
      }
    }
  }

  const builtSections: PaperSectionDraft[] = [];
  for (const section of sections) {
    if (!section.questions.length) {
      if (section.instructions.join(" ").trim() && builtSections.length === 0) {
        // The opening preamble belongs to the paper, not a section.
        continue;
      }
      continue;
    }
    const questions: PaperQuestionDraft[] = section.questions.map((raw) => {
      const rawPrompt = raw.lines.join("\n").trim();
      const stripped = stripMarksLine(rawPrompt);
      const marks = stripped.marks ?? 1;
      return {
        id: localId("question"),
        number: raw.number,
        prompt: stripped.prompt || rawPrompt,
        marks: Math.min(50, Math.max(1, marks)),
        type: questionType(stripped.prompt, marks),
        sectionTitle: section.title,
        modelAnswer: null,
      };
    });
    const instructions = section.instructions.join("\n").trim();
    builtSections.push({
      id: localId("section"),
      title: section.title === "Section" ? `Section ${builtSections.length + 1}` : section.title,
      instructions: instructions.length > 400 ? "" : instructions,
      questions,
    });
  }

  let allSections = builtSections;
  if (!allSections.length && text.trim()) {
    const stripped = stripMarksLine(text.trim().slice(0, 4000));
    allSections = [
      {
        id: localId("section"),
        title: "Section 1",
        instructions: "",
        questions: [
          {
            id: localId("question"),
            number: "1",
            prompt: stripped.prompt,
            marks: Math.min(50, Math.max(1, stripped.marks ?? 1)),
            type: questionType(stripped.prompt, stripped.marks ?? 1),
            sectionTitle: "Section 1",
            modelAnswer: null,
          },
        ],
      },
    ];
    warnings.push(
      "Question numbers could not be detected. The paper is one editable question; split it before you create it.",
    );
  }

  const computedTotal = allSections
    .flatMap((section) => section.questions)
    .reduce((sum, question) => sum + question.marks, 0);
  const totalMarks = Number(declaredTotal) > 0 ? Number(declaredTotal) : computedTotal;

  if (Number(declaredTotal) > 0 && Number(declaredTotal) !== computedTotal) {
    warnings.push(
      `The paper says ${declaredTotal} marks; the questions add to ${computedTotal}. Check the question marks.`,
    );
  }
  if (!allSections.some((section) => section.questions.length)) {
    warnings.push("No questions were found. Add questions manually.");
  }

  return {
    title: title.slice(0, 160),
    year,
    durationMinutes,
    readingMinutes,
    totalMarks,
    sections: allSections,
    confidence: warnings.length === 0 ? "high" : "low",
    warnings,
  };
}

/** An empty, editable structure for a manual paper. */
export function emptyStructure(title = "Untitled paper"): PaperStructure {
  return {
    title,
    year: null,
    durationMinutes: 120,
    readingMinutes: 5,
    totalMarks: 1,
    sections: [
      {
        id: localId("section"),
        title: "Section 1",
        instructions: "",
        questions: [
          {
            id: localId("question"),
            number: "1",
            prompt: "",
            marks: 1,
            type: "short",
            sectionTitle: "Section 1",
            modelAnswer: null,
          },
        ],
      },
    ],
    confidence: "low",
    warnings: ["Add the questions exactly as the paper states them."],
  };
}

/** Recomputes totals after an edit and clamps every value the learner can type. */
export function normalizeStructure(structure: PaperStructure): PaperStructure {
  const sections = structure.sections.map((section) => ({
    ...section,
    questions: section.questions.map((question) => ({
      ...question,
      marks: Math.min(50, Math.max(1, Math.round(question.marks) || 1)),
      prompt: question.prompt.trim(),
    })),
  }));
  const totalMarks = sections
    .flatMap((section) => section.questions)
    .reduce((sum, question) => sum + question.marks, 0);
  return {
    ...structure,
    title: structure.title.trim() || "Untitled paper",
    sections,
    totalMarks,
    durationMinutes: Math.min(360, Math.max(5, Math.round(structure.durationMinutes) || 120)),
    readingMinutes: Math.min(60, Math.max(0, Math.round(structure.readingMinutes) || 0)),
    warnings: [],
    confidence: structure.confidence,
  };
}

export function allQuestions(structure: PaperStructure): PaperQuestionDraft[] {
  return structure.sections.flatMap((section) => section.questions);
}

export function questionCount(structure: PaperStructure): number {
  return allQuestions(structure).length;
}

/** The section each question belongs to, by position. Used for section timing. */
export function sectionRanges(
  structure: PaperStructure,
): Array<{ title: string; start: number; end: number }> {
  const ranges: Array<{ title: string; start: number; end: number }> = [];
  let cursor = 0;
  for (const section of structure.sections) {
    if (!section.questions.length) continue;
    ranges.push({
      title: section.title,
      start: cursor,
      end: cursor + section.questions.length,
    });
    cursor += section.questions.length;
  }
  return ranges;
}

/** Suggested file name for an export or a print. */
export function suggestedPaperTitle(fileName: string): string {
  return fileName
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}
