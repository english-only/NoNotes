/**
 * The curriculum catalogue contract (SPEC §19, D-08, R3-11).
 *
 * Manan ships its own words: topic names, summaries and content points are
 * written from scratch, never copied from a NESA document. The catalogue
 * module implements this contract; nothing else defines course data.
 */

export type SyllabusStatus = "current" | "future" | "superseded";

export type KeyLearningArea =
  | "English"
  | "Mathematics"
  | "Science"
  | "HSIE"
  | "TAS"
  | "Creative Arts"
  | "PDHPE"
  | "Languages";

export type CatalogueContentPoint = {
  /** Manan's own short label, e.g. "SE-1". Never a NESA outcome code. */
  code: string;
  text: string;
};

export type CatalogueTopic = {
  slug: string;
  title: string;
  summary: string;
  module: string;
  points: CatalogueContentPoint[];
};

export type CatalogueCourse = {
  /** Stable Manan slug, e.g. "mathematics-advanced". */
  slug: string;
  title: string;
  kla: KeyLearningArea;
  /** NESA HSC course number, or null when NESA has not published one. */
  nesaCode: string | null;
  preliminaryCode: string | null;
  /** One of the eight identity tints, as a token name. */
  color: string;
  /** False only for a course with no published number in 1.0. */
  selectable: boolean;
  /** Version ids this course can use, current first. */
  syllabusVersionIds: string[];
  description: string;
  topics: CatalogueTopic[];
};

export type CatalogueSyllabusVersion = {
  id: string;
  /** Course slugs this document serves. Two for a shared document. */
  courseSlugs: string[];
  title: string;
  year: number;
  implementationYear: number;
  implementationNote: string | null;
  firstHscYear: number;
  lastHscYear: number | null;
  status: SyllabusStatus;
  sourceUrl: string;
  /** ISO date the row was checked against the source. */
  checkedAt: string;
  isDerived: boolean;
};

export type CatalogueStats = {
  courseIdentities: number;
  selectable: number;
  syllabusVersions: number;
  current: number;
  superseded: number;
  future: number;
};

/** Course identity tints, all measured against paper and cream. */
export const COURSE_TINTS = [
  "indigo",
  "saffron",
  "moss",
  "plum",
  "clay",
  "slate",
  "rose",
  "teal",
] as const;

export type CourseTint = (typeof COURSE_TINTS)[number];
