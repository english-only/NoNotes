import Dexie, { type Table } from "dexie";

import {
  MANAN_STORES,
  type AiRawResponse,
  type Answer,
  type BlobRow,
  type Card,
  type Chunk,
  type ContentPoint,
  type Course,
  type CourseSyllabus,
  type ErrorOverride,
  type ExamAttempt,
  type MetaRow,
  type Note,
  type NoteRevision,
  type Paper,
  type PlanBlock,
  type PracticeSession,
  type Progress,
  type Question,
  type ReviewLog,
  type Source,
  type StudySession,
  type SyllabusModule,
  type SyllabusVersion,
  type Topic,
  type TutorMessage,
  type TutorThread,
} from "./schema";

export const MANAN_DATABASE_NAME = "manan";
export const MANAN_SCHEMA_VERSION = 1;

/**
 * The `manan` database. It is a clean break from `nonotes`: this class never
 * opens, reads or upgrades the old database (DECISIONS.md A-03).
 */
export class MananDatabase extends Dexie {
  meta!: Table<MetaRow, string>;
  courses!: Table<Course, string>;
  syllabusVersions!: Table<SyllabusVersion, string>;
  courseSyllabus!: Table<CourseSyllabus, string>;
  syllabusModules!: Table<SyllabusModule, string>;
  contentPoints!: Table<ContentPoint, string>;
  topics!: Table<Topic, string>;
  progress!: Table<Progress, string>;
  notes!: Table<Note, string>;
  noteRevisions!: Table<NoteRevision, string>;
  blobs!: Table<BlobRow, string>;
  sources!: Table<Source, string>;
  chunks!: Table<Chunk, string>;
  papers!: Table<Paper, string>;
  questions!: Table<Question, string>;
  answers!: Table<Answer, string>;
  aiRawResponses!: Table<AiRawResponse, string>;
  errorOverrides!: Table<ErrorOverride, string>;
  practiceSessions!: Table<PracticeSession, string>;
  examAttempts!: Table<ExamAttempt, string>;
  cards!: Table<Card, string>;
  reviewLogs!: Table<ReviewLog, string>;
  studySessions!: Table<StudySession, string>;
  tutorThreads!: Table<TutorThread, string>;
  tutorMessages!: Table<TutorMessage, string>;
  planBlocks!: Table<PlanBlock, string>;

  constructor(name: string = MANAN_DATABASE_NAME) {
    super(name);
    this.version(MANAN_SCHEMA_VERSION).stores({ ...MANAN_STORES });
  }
}

let singleton: MananDatabase | null = null;

/** The app's database. Lazily created so tests can use their own instance. */
export function getMananDatabase(): MananDatabase {
  if (!singleton) singleton = new MananDatabase();
  return singleton;
}
