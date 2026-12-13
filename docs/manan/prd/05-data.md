## Part 5 — Data, storage and portability

This part is the storage contract for Manan 1.0 and 1.1. It expands
`DATA_MODEL.md` and the approved decisions A-03 (clean break), D-04 (database
identity) and D-08 (course ↔ syllabus join). Where this part and `SPEC.md`
differ, `SPEC.md` wins; the conflict is listed at the end.

State when this part was written: R-1 did no schema work. The repository
still opens `nonotes` at versions 1–4 (`lib/db/index.ts`), and R-2 replaces it
with `manan` version 1. Every table below is therefore a target, not a fact.

### 5.1 The local-first promise and its limits

Manan is an offline app with a network door, not a cloud app with an offline
mode. All learner data lives in IndexedDB on one device, and the only request
that ever leaves the browser with learner content is a URL fetch the learner
starts by hand.

| Promise | What it means in practice | Where it can break |
| --- | --- | --- |
| Data never leaves the device | No telemetry, no account, no sync, no server write | A learner exports a file and moves it themselves |
| Every change is durable | Write completes inside one IndexedDB transaction before the UI confirms | Browser eviction, private windows, disk full |
| The learner can leave | One export restores the whole database on another device | A file the learner never made |
| Nothing is lost on upgrade | Migrations are additive and tested against a v1 fixture | A broken upgrade function, blocked by another tab |
| No hidden copy | No service worker cache of data, no `localStorage` data mirror | A key vault blob is the one exception (5.7.6) |

**Limits stated in the interface, not just here:**

1. **One device at a time.** Two laptops are two databases. Moving between them
   is export/import (5.10.3). There is no merge in 1.0.
2. **The browser owns the disk.** Without `navigator.storage.persist()`, a
   storage-pressured browser may evict the database. Manan asks for
   persistence on first import and shows the persistence state in Settings.
3. **Private windows lose everything on close.** Settings says so when
   `navigator.storage.persisted()` is false and the profile looks ephemeral.
4. **A profile is the unit of identity.** Clearing site data deletes the
   learner's work. The export reminder (5.7.4) exists for that reason.
5. **No server backup exists.** A lost device with no export is lost data. This
   is the cost of A-03 and it is stated at first run, once, without a nag.

**Acceptance**

- [5.1.1] With the network off, every read path works: Today, Courses, Library,
  Practice, Exams, Review, Tutor history, Plan, Insights, Settings.
- [5.1.2] No request body, URL query or header carries learner content except
  the URL the learner typed into Library import.
- [5.1.3] Settings shows three facts read from the browser, not guessed:
  bytes used, percent of quota, and persisted yes/no.

### 5.2 The Dexie database

#### 5.2.1 Identity and version plan

| Version | Ships in | Contents | Upgrade kind |
| --- | --- | --- | --- |
| `manan` v1 | 1.0 | 26 tables, listed below | Fresh database, no upgrade path from `nonotes` |
| `manan` v2 | 1.1 | Adds 2 tables, 3 indexes, 1 optional field | Additive only; v1 data untouched |

There is **no** path from `nonotes` to `manan`. A learner who installs Manan
starts empty (A-03). The old database is never opened, read, counted or deleted.
Leaving it behind costs disk and is the learner's choice to clear.

The Dexie class is `MananDatabase` in `lib/db/index.ts`, constructed once as
`db`. The name is a constant, `"manan"`, not a literal at a call site.

#### 5.2.2 Conventions used in every table

- `id`: string primary key, `crypto.randomUUID()`.
- `createdAt`, `updatedAt`: numbers, milliseconds UTC.
- `deletedAt`: number or `null`; soft delete on syncable tables.
- `order`: number, explicit; ties break by `createdAt` then `id`.
- Types are TypeScript types in `lib/db/schema.ts`; runtime validation is Zod in
  the repository (5.4).
- Index names in the schema string follow Dexie syntax; `&` is unique, `*` is
  multi-entry, `[a+b]` is compound.

#### 5.2.3 `meta`

Small key–value store. Not synced, not exported except for two keys.

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `key` | string | no | primary | Known keys listed below |
| `value` | JSON-safe unknown | no | | Parsed by key |
| `updatedAt` | number | no | | Last write |

Known keys: `schema` (number), `deviceId` (string), `onboarding`
(`{step, completedAt}`), `dailyGoalMinutes` (number), `studyWindow`
(`{start,end}`), `lastOpenedCourseId` (string), `exportedAt` (number),
`persisted` (boolean), `installPromptDismissedAt` (number).

Index serves: point reads only.

#### 5.2.4 `courses`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `title` | string | no | | Display name, learner may rename |
| `code` | string | no | `code` unique | Manan's internal slug, never the NESA number |
| `nesaCode` | string | yes | `nesaCode` unique | NESA HSC course number; null only for Graphics |
| `preliminaryCode` | string | yes | | NESA Year 11 number, when it differs |
| `color` | enum of 8 tokens | no | | Course chip colour |
| `order` | number | no | | Rail and list order |
| `createdAt` / `updatedAt` / `deletedAt` | number | deletedAt only | `updatedAt`, `deletedAt` | Lifecycle |

Index serves: `order` → course list; `code` → find by NESA code on import;
`updatedAt` → most-recently-touched course; `deletedAt` → live-only queries.

#### 5.2.5 `syllabusVersions`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `title` | string | no | | Document title, Manan's wording |
| `year` | number | no | `year` | Document year in the NESA title |
| `implementationYear` | number | no | `implementationYear` | First Year 11 teaching |
| `implementationNote` | string | yes | | For example "Term 4 2018" |
| `firstHscYear` | number | no | `firstHscYear` | First HSC examination |
| `lastHscYear` | number | yes | | Last year, null if current |
| `status` | `"current" \| "future" \| "superseded"` | no | `status` | A `future` row is documented, not seeded |
| `sourceUrl` | string | no | | Official NESA page the row was checked against |
| `checkedAt` | number | no | | When the row was checked |
| `isDerived` | boolean | no | | Built from a shared document |
| `createdAt` / `updatedAt` | number | no | `updatedAt` | Lifecycle |

Index serves: `year` and `firstHscYear` → pick the version for the current HSC
year; `updatedAt` → export ordering.

The specified names map one-to-one: `nesaCodes.hsc` → `nesaCode`,
`nesaCodes.preliminary` → `preliminaryCode`, `lastVerifiedAt` → `checkedAt`,
official URL field → `sourceUrl`. This is a deliberate storage mapping, not a
Dexie requirement: Dexie can index a dotted key path. The mapping is
`[PROPOSED]` as O-R9.

#### 5.2.6 `courseSyllabus`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `courseId` | string | no | `courseId` | Course |
| `syllabusVersionId` | string | no | `syllabusVersionId` | Shared document |
| `createdAt` / `updatedAt` | number | no | `updatedAt` | Lifecycle |

Index serves: `courseId` → the course's document; `syllabusVersionId` → which
courses share this document; `&[courseId+syllabusVersionId]` → blocks a double
link (D-08).

#### 5.2.7 `syllabusModules`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `syllabusVersionId` | string | no | `syllabusVersionId` | Parent document |
| `title` | string | no | | Module name |
| `order` | number | no | `[syllabusVersionId+order]` | Position in document |
| `createdAt` / `updatedAt` | number | no | `updatedAt` | Lifecycle |

Index serves: `syllabusVersionId` → modules of a document;
`[syllabusVersionId+order]` → ordered module list in one range read.

#### 5.2.8 `contentPoints`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `moduleId` | string | no | `moduleId` | Parent module |
| `code` | string | no | | Point code, e.g. `MH12-3` |
| `text` | string | no | | Manan's own wording, never NESA text |
| `order` | number | no | `[moduleId+order]` | Position |
| `createdAt` / `updatedAt` | number | no | `updatedAt` | Lifecycle |

Index serves: `moduleId` → points of a module; `[moduleId+order]` → ordered.

#### 5.2.9 `topics`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `courseId` | string | no | `courseId` | Parent course |
| `moduleId` | string | yes | | Syllabus module, if mapped |
| `title` | string | no | | Topic name |
| `summary` | string | no | | One-line promise of the topic |
| `order` | number | no | `[courseId+order]` | Position within course |
| `state` | `untouched` \| `studied` \| `revised` | no | `[courseId+state]` | Learner's claim |
| `archivedAt` | number | yes | `archivedAt` | Hidden from Today |
| `createdAt` / `updatedAt` / `deletedAt` | number | deletedAt only | `updatedAt`, `deletedAt` | Lifecycle |

Index serves: `[courseId+order]` → course outline; `[courseId+state]` → revision
coverage count; `archivedAt` → archive filter.

`state` is stored, not derived. Coverage counts `state !== "untouched"` over
non-archived topics. [5.2.9a]

#### 5.2.10 `progress`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | `${courseId}:${contentPointId}` |
| `courseId` | string | no | `courseId` | Course |
| `contentPointId` | string | no | `contentPointId` | Syllabus point |
| `coveredAt` | number | yes | | When marked covered |
| `createdAt` / `updatedAt` | number | no | `[courseId+updatedAt]` | Lifecycle |

Index serves: `courseId` → coverage rows for one course;
`[courseId+updatedAt]` → incremental updates. The composite id makes the row
unique without a lookup.

#### 5.2.11 `notes`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `courseId` | string | no | `courseId` | Parent course |
| `topicId` | string | yes | `topicId` | Optional topic |
| `title` | string | no | | First heading or learner title |
| `blocks` | `NoteBlock[]` JSON | no | | Editor document |
| `plainText` | string | no | | Derived text for search and prompts |
| `wordCount` | number | no | | Derived count |
| `createdAt` / `updatedAt` / `deletedAt` | number | deletedAt only | `[courseId+updatedAt]`, `updatedAt`, `deletedAt` | Lifecycle |

Index serves: `topicId` → the note behind Today's right pane;
`[courseId+updatedAt]` → note list per course.

#### 5.2.12 `noteRevisions`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `noteId` | string | no | `[noteId+savedAt]` | Parent note |
| `blocks` | JSON | no | | Document snapshot |
| `plainText` | string | no | | Text snapshot |
| `savedAt` | number | no | | When saved |

Index serves: `[noteId+savedAt]` → newest 20 revisions, and prune by the same
range. Oldest are deleted in the same transaction that writes a new one.

#### 5.2.13 `blobs`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id, referenced as `blobId` |
| `blob` | Blob | no | | Bytes |
| `mime` | string | no | | MIME type |
| `byteSize` | number | no | `byteSize` | Size, for quota maths |
| `width` / `height` | number | yes | | Pixels for images |
| `createdAt` | number | no | `createdAt` | Lifecycle |

Index serves: `byteSize` → storage report; `createdAt` → orphan sweep test.

#### 5.2.14 `sources`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `courseId` | string | no | `courseId` | Parent course |
| `topicId` | string | yes | `topicId` | Optional topic |
| `title` | string | no | | Learner-facing title |
| `kind` | `text` \| `markdown` \| `pdf` \| `url` | no | `[courseId+kind]` | Import kind |
| `originalName` | string | yes | | File name as imported |
| `blobId` | string | yes | | Original file, if kept |
| `text` | string | no | | Extracted text |
| `pageAnchors` | `{page,start}[]` | no | | Page → offset map |
| `pageCount` | number | no | | Pages, 0 for text |
| `contentHash` | string | no | `contentHash` | SHA-256 of text |
| `createdAt` / `updatedAt` / `deletedAt` | number | deletedAt only | `[courseId+createdAt]`, `updatedAt` | Lifecycle |

Index serves: `[courseId+kind]` → filter by type; `contentHash` → duplicate
detection (warn, never merge); `[courseId+createdAt]` → newest sources first.

#### 5.2.15 `chunks`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `sourceId` | string | no | `sourceId` | Parent source |
| `ordinal` | number | no | `[sourceId+ordinal]` | Order in source |
| `text` | string | no | | Chunk text |
| `page` | number | yes | | Page, if known |
| `createdAt` | number | no | | Lifecycle |

Index serves: `[sourceId+ordinal]` → ordered chunk read; `sourceId` → cascade
and citation lookup.

#### 5.2.16 `papers`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `courseId` | string | no | `courseId` | Parent course |
| `title` | string | no | | Paper title |
| `year` | number | yes | | Exam year |
| `sourceId` | string | yes | `sourceId` | PDF source |
| `pageCount` | number | no | | Pages |
| `importedAt` | number | no | | When imported |
| `createdAt` / `updatedAt` / `deletedAt` | number | deletedAt only | `[courseId+year]`, `updatedAt` | Lifecycle |

Index serves: `[courseId+year]` → papers by year; `sourceId` → cascade.

#### 5.2.17 `questions`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `courseId` | string | no | `courseId` | Parent course |
| `topicId` | string | yes | `topicId` | Optional topic |
| `paperId` | string | yes | `paperId` | Source paper |
| `prompt` | string | no | | Question text |
| `type` | `mc` \| `short` \| `extended` | no | `[courseId+type]` | Shape |
| `marks` | number | no | `[courseId+marks]` | Total marks |
| `criteria` | `{id,text,marks}[]` | no | | Marking criteria |
| `modelAnswer` | string | yes | | Optional model answer |
| `origin` | `imported` \| `generated` | no | | Provenance |
| `createdAt` / `updatedAt` / `deletedAt` | number | deletedAt only | `updatedAt` | Lifecycle |

Index serves: `[courseId+type]` → practice filter; `[courseId+marks]` → marks
filter; `paperId` → cascade.

#### 5.2.18 `answers`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `questionId` | string | no | `questionId` | Question answered |
| `courseId` | string | no | `courseId` | Denormalised for metrics |
| `sessionId` | string | yes | `sessionId` | Practice session |
| `attemptId` | string | yes | `attemptId` | Exam attempt |
| `text` | string | no | | Learner's answer |
| `wordCount` | number | no | | Derived |
| `seconds` | number | no | | Time on question |
| `markedBy` | `ai` \| `self` \| `none` | no | | Who marked |
| `markAwarded` | number | yes | | Marks given |
| `markTotal` | number | no | | Marks available |
| `criterionMarks` | `{criterionId,awarded}[]` | no | | Per-criterion split |
| `feedback` | `{summary,quoted,nextStep}` | yes | | Marking feedback |
| `errorKinds` | `ErrorKind[]` | no | `*errorKinds` | Multi-entry |
| `isEstimate` | boolean | no | | Always true for AI marks |
| `rawResponseId` | string | yes | | Points at raw transcript |
| `createdAt` / `updatedAt` | number | no | `[courseId+createdAt]`, `createdAt` | Lifecycle |

Index serves: `sessionId` and `attemptId` → session review; `*errorKinds` →
error-mix metric in one query; `[courseId+createdAt]` → activity feed.

#### 5.2.19 `aiRawResponses`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `kind` | `marking` \| `generation` \| `tutor` | no | `kind` | Origin |
| `model` | string | no | | Model id, no key |
| `text` | string | no | | Raw text |
| `createdAt` | number | no | `createdAt` | Lifecycle |

Index serves: `kind` → audit filter; `createdAt` → prune and export ordering.
Never contains a key or a header.

#### 5.2.20 `errorOverrides`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `answerId` | string | no | `answerId` | Answer |
| `kind` | `ErrorKind` | no | | Error corrected |
| `action` | `add` \| `remove` | no | | Direction |
| `createdAt` | number | no | `[answerId+createdAt]` | Lifecycle |

Index serves: `[answerId+createdAt]` → overrides in order. `answers.errorKinds`
is never edited, so the AI's judgement stays auditable.

#### 5.2.21 `practiceSessions`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `courseId` | string | yes | `courseId` | Course filter, null = mixed |
| `filter` | JSON | no | | The filter used |
| `questionIds` | string[] | no | | Frozen question list |
| `startedAt` / `endedAt` | number | endedAt yes | `startedAt` | Lifecycle |

Index serves: `courseId` → sessions per course; `startedAt` → recent sessions.

#### 5.2.22 `examAttempts`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `paperId` | string | no | `paperId` | Paper |
| `courseId` | string | no | `courseId` | Course |
| `startedAt` | number | no | `[courseId+startedAt]` | Start |
| `durationMinutes` | number | no | | Allowed time |
| `submittedAt` | number | yes | | Submit time |
| `markAwarded` / `markTotal` | number | awarded yes | | Result |
| `markedBy` | `ai` \| `self` \| `none` | no | | Who marked |
| `createdAt` / `updatedAt` | number | no | `updatedAt` | Lifecycle |

Index serves: `paperId` → attempts per paper; `[courseId+startedAt]` → history.
The countdown is computed from `startedAt + durationMinutes`, never stored.

#### 5.2.23 `cards`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `courseId` | string | no | `courseId` | Course |
| `topicId` | string | yes | `topicId` | Optional topic |
| `front` / `back` | string | no | | Card text |
| `sourceChunkIds` | string[] | no | `*sourceChunkIds` | Backing sources |
| `fsrs` | `FsrsState` | no | | Scheduler state |
| `dueAt` | number | no | `dueAt`, `[courseId+dueAt]` | Mirrors `fsrs.due` |
| `suspendedAt` | number | yes | | Leech suspension |
| `createdAt` / `updatedAt` / `deletedAt` | number | deletedAt only | `updatedAt` | Lifecycle |

Index serves: `[courseId+dueAt]` → the review queue; `dueAt` → "next due"
badge; `*sourceChunkIds` → cards citing a chunk. `dueAt` must equal `fsrs.due`;
the repository asserts it.

#### 5.2.24 `reviewLogs`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `cardId` | string | no | `cardId` | Card |
| `rating` | 1 \| 2 \| 3 \| 4 | no | `rating` | Learner grade |
| `reviewedAt` | number | no | `reviewedAt`, `[cardId+reviewedAt]` | Time |
| `elapsedMs` | number | no | | Answer-to-grade time |
| `state`, `stability`, `difficulty` | snapshot | no | | Pre-review values |
| `due`, `scheduled_days`, `elapsed_days`, `last_elapsed_days`, `learning_steps` | snapshot | no | | Pre-review values |

Index serves: `[cardId+reviewedAt]` → card history; `reviewedAt` → retention
over a period. The snapshot is the state **before** the review, as ts-fsrs
provides it.

#### 5.2.25 `studySessions`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `courseId` | string | yes | `courseId` | Course, null = mixed |
| `kind` | `review` \| `practice` \| `note` \| `paper` \| `tutor` | no | `[kind+startedAt]` | Session type |
| `startedAt` / `endedAt` | number | endedAt yes | `[courseId+startedAt]`, `startedAt` | Lifecycle |
| `minutes` | number | no | | Whole minutes, min 1 |
| `endedReason` | `idle` \| `navigate` \| `cap` \| `manual` | no | | Why it ended |

Index serves: `[kind+startedAt]` → minutes per activity; `startedAt` → streaks.
Written on end, so a crash loses at most one session.

#### 5.2.26 `tutorThreads` and `tutorMessages`

`tutorThreads`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `courseId` | string | no | `courseId` | Course |
| `topicId` | string | yes | | Optional topic |
| `title` | string | no | | Generated from the first question |
| `mode` | `grounded` \| `socratic` | no | | Default mode |
| `createdAt` / `updatedAt` / `deletedAt` | number | deletedAt only | `[courseId+updatedAt]` | Lifecycle |

`tutorMessages`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `threadId` | string | no | `[threadId+createdAt]` | Parent thread |
| `role` | `learner` \| `tutor` | no | | Author |
| `mode` | `grounded` \| `socratic` | no | | Mode at send time |
| `text` | string | no | | Message |
| `citations` | `{noteId?,sourceId?,title}[]` | no | | Sources shown |
| `createdAt` | number | no | | Send time |

Index serves: `[threadId+createdAt]` → thread in order; `[courseId+updatedAt]` →
recent threads.

#### 5.2.27 `planBlocks`

| Field | Type | Null | Index | Meaning |
| --- | --- | --- | --- | --- |
| `id` | string | no | primary | Row id |
| `date` | string `YYYY-MM-DD` | no | `[date+order]` | Local calendar date |
| `kind` | `review` \| `practice` \| `study` \| `paper` | no | | Block type |
| `courseId` / `topicId` | string | yes | | Target |
| `minutes` | number | no | | Estimate |
| `state` | `planned` \| `done` \| `skipped` | no | | Status |
| `movedFrom` | string | yes | | Block that was moved |
| `order` | number | no | | Position in day |
| `createdAt` / `updatedAt` | number | no | `updatedAt` | Lifecycle |

Index serves: `[date+order]` → a day, ordered; `date` → week view. `date` is a
string so a timezone change cannot move a block.

#### 5.2.28 Version 1 schema string

```ts
db.version(1).stores({
  meta: "key, updatedAt",
  courses: "id, code, order, updatedAt, deletedAt",
  syllabusVersions: "id, year, firstHscYear, updatedAt",
  courseSyllabus: "id, courseId, syllabusVersionId, &[courseId+syllabusVersionId], updatedAt",
  syllabusModules: "id, syllabusVersionId, [syllabusVersionId+order], updatedAt",
  contentPoints: "id, moduleId, [moduleId+order], updatedAt",
  topics: "id, courseId, moduleId, [courseId+order], [courseId+state], archivedAt, updatedAt, deletedAt",
  progress: "id, courseId, contentPointId, [courseId+updatedAt]",
  notes: "id, courseId, topicId, [courseId+updatedAt], updatedAt, deletedAt",
  noteRevisions: "id, noteId, [noteId+savedAt]",
  blobs: "id, byteSize, createdAt",
  sources: "id, courseId, topicId, [courseId+kind], contentHash, [courseId+createdAt], updatedAt, deletedAt",
  chunks: "id, sourceId, [sourceId+ordinal]",
  papers: "id, courseId, sourceId, [courseId+year], updatedAt, deletedAt",
  questions: "id, courseId, topicId, paperId, [courseId+type], [courseId+marks], updatedAt, deletedAt",
  answers: "id, questionId, courseId, sessionId, attemptId, *errorKinds, [courseId+createdAt], createdAt, updatedAt",
  aiRawResponses: "id, kind, createdAt",
  errorOverrides: "id, answerId, [answerId+createdAt]",
  practiceSessions: "id, courseId, startedAt",
  examAttempts: "id, paperId, courseId, [courseId+startedAt], updatedAt",
  cards: "id, courseId, topicId, *sourceChunkIds, dueAt, [courseId+dueAt], updatedAt, deletedAt",
  reviewLogs: "id, cardId, rating, [cardId+reviewedAt], reviewedAt",
  studySessions: "id, courseId, kind, [kind+startedAt], [courseId+startedAt], startedAt",
  tutorThreads: "id, courseId, updatedAt, deletedAt",
  tutorMessages: "id, threadId, [threadId+createdAt]",
  planBlocks: "id, date, kind, [date+order], updatedAt",
});
```

Count: 26 stores.

#### 5.2.29 Version 2 additions for 1.1 `[PROPOSED]`

1.1 is the app-credit release and the first round with enough history to need
two small tables. Nothing here is approved; it is the shape a v2 bump would
take.

| Table | Field | Type | Index | Why |
| --- | --- | --- | --- | --- |
| `aiUsage` | `id` | string | primary | `${date}:${kind}` |
| | `date` | string | `date` | Local day |
| | `kind` | `mark` \| `generate` \| `tutor` | `[date+kind]` | Request type |
| | `requests` / `tokensIn` / `tokensOut` | number | | Counters, no prompt text |
| | `creditSpent` | number | | App credit path only |
| | `updatedAt` | number | | Lifecycle |
| `sourceProgress` | `id` | string | primary | Source id |
| | `lastPage` / `lastOffset` | number | | Resume point |
| | `updatedAt` | number | | Lifecycle |

Added indexes, all on existing tables and all additive:
`answers.[sessionId+createdAt]`, `studySessions.[endedAt]`,
`sources.[topicId+createdAt]`.

Added optional field: `sources.lastOpenedAt` (number, nullable).

`aiUsage` stores counters only. It never stores a prompt, an answer or a key.

**Acceptance**

- [5.2.1] A fresh profile creates `manan` v1 and no other database.
- [5.2.2] Every index above appears in `db.table(...).schema.indexes` in a test.
- [5.2.3] No table has a stored derived value except the FSRS snapshot, marks
  and review-log state.

### 5.3 Identifiers, timestamps, soft delete and sync readiness

| Rule | Detail | Check |
| --- | --- | --- |
| Id shape | UUID string, v7 when `crypto.randomUUID` yields it, v4 otherwise | Regex test over 1,000 generated ids |
| No reuse | An id is never reused after delete | Audit test |
| Timestamps | Milliseconds UTC, from an injected clock | Clock test, no `Date.now()` in a repository signature |
| Soft delete | `deletedAt` set; row stays; queries filter | Live-only test per repository |
| Hard delete | Only cascades from "delete permanently" and orphan prune of blobs | Cascade test |
| Order | `order`, then `createdAt`, then `id` | Ordering test |
| Device | One `deviceId` in `meta`, created on first run | First-run test |
| Conflict rule | `updatedAt`, then `deviceId` | Documented, no code in 1.0 |

Sync is **not** in 1.0 or 1.1. The shape above exists so a later sync does not
need new fields or a re-key. No `outbox` table is created before a sync
decision.

**Acceptance**

- [5.3.1] Deleting a topic hides it everywhere and keeps its cards readable by
  id until the cascade runs.
- [5.3.2] Two devices can create rows offline with no id collision (test with
  two seeded device ids).

### 5.4 The repository layer

UI never touches a table. Every read and write goes through a named function in
`lib/db/repositories/`, and every function has a Zod boundary plus a test.

Base path: `lib/db/repositories/`.

| Repository | Methods | Invariant it owns | Tests |
| --- | --- | --- | --- |
| `meta-repository` | `getMeta<T>(key)`, `setMeta<T>(key, value)`, `ensureDeviceId()` | One device id, never regenerated | device id stability |
| `course-repository` | `listCourses()`, `getCourse(id)`, `getCourseByCode(code)`, `createCourse(input)`, `updateCourse(id, patch)`, `archiveCourse(id)`, `deleteCourse(id)` | `code` unique; delete runs the full cascade | unique code, cascade, archive |
| `syllabus-repository` | `listVersions()`, `getVersion(id)`, `getVersionsForCourse(courseId)`, `createVersion(input)`, `markChecked(id, at)`, `listModules(versionId)`, `listPoints(moduleId)` | A version without `sourceUrl` and `checkedAt` is refused | missing provenance, ordering |
| `course-syllabus-repository` | `linkCourseToVersion(courseId, versionId)`, `getVersionForCourse(courseId)`, `listCoursesForVersion(versionId)`, `unlink(courseId, versionId)` | No double link; deleting a course never deletes the document | unique join, D-08 shared document |
| `progress-repository` | `getProgress(courseId)`, `markCovered(courseId, pointId, at)`, `markUncovered(courseId, pointId)`, `countCovered(courseId)` | Composite id; per-course only | per-course isolation |
| `topic-repository` | `listTopics(courseId, opts)`, `getTopic(id)`, `createTopic(input)`, `updateTopic(id, patch)`, `setState(id, state)`, `archiveTopic(id)`, `deleteTopic(id)` | State is one of three; delete cascades notes and cards | state filter, cascade |
| `note-repository` | `listNotes(courseId)`, `getNote(id)`, `getNoteForTopic(topicId)`, `createNote(input)`, `updateNote(id, blocks)`, `deleteNote(id)`, `listRevisions(noteId)` | `plainText` and `wordCount` derived on write; 20 revisions kept | derivation, prune in same transaction |
| `blob-repository` | `putBlob(blob, meta)`, `getBlob(id)`, `deleteBlob(id)`, `totalBytes()`, `pruneOrphans()` | Image downscaled before write; delete refuses while referenced | downscale, referenced-refusal |
| `source-repository` | `listSources(courseId, filter)`, `getSource(id)`, `createSource(input)`, `createSourceWithChunks(input, chunks)`, `deleteSource(id)`, `findByHash(hash)` | Source and chunks in one transaction; duplicates kept | bulk write timing, duplicate warn |
| `chunk-repository` | `createChunk(input)`, `createChunks(inputs)`, `listChunks(sourceId)`, `deleteChunks(sourceId)` | One existence check, one `bulkAdd` | 1,000 chunks < 150 ms |
| `paper-repository` | `listPapers(courseId)`, `getPaper(id)`, `createPaper(input)`, `deletePaper(id)` | Paper delete cascades questions and attempts | cascade |
| `question-repository` | `listQuestions(filter)`, `getQuestion(id)`, `createQuestion(input)`, `createQuestions(inputs)`, `updateQuestion(id, patch)`, `deleteQuestion(id)` | Generated questions need `origin`; criteria sum ≤ marks | criteria sum, generated origin |
| `answer-repository` | `saveAnswer(input)`, `getAnswer(id)`, `listAnswers(sessionId)`, `listAnswers(attemptId)`, `applyOverride(answerId, kind, action)`, `effectiveErrorKinds(answerId)` | `answers.errorKinds` immutable; overrides additive | override math, immutability |
| `practice-repository` | `startSession(filter)`, `getSession(id)`, `endSession(id, at)`, `listSessions(courseId)` | Question list frozen at start | frozen list |
| `exam-repository` | `startAttempt(paperId, minutes)`, `getAttempt(id)`, `submitAttempt(id, answers)`, `markAttempt(id, result)`, `listAttempts(courseId)` | One submit per attempt; timer computed | double submit refused |
| `card-repository` | `listCards(filter)`, `getCard(id)`, `createCard(input)`, `createCards(inputs)`, `updateCard(id, patch)`, `deleteCard(id)`, `suspendCard(id)`, `dueQueue(courseId, now)` | `dueAt === fsrs.due`; new cards enter as New | mirror assert, queue order |
| `review-repository` | `recordReview(cardId, rating, now)`, `listLogs(cardId)`, `retention(period)` | Card update and log insert in one transaction | atomicity, rollback on throw |
| `study-session-repository` | `startSession(kind, courseId)`, `endSession(id, reason)`, `minutesBetween(from, to)` | Written on end; minutes ≥ 1 | idle/cap reasons |
| `tutor-repository` | `listThreads(courseId)`, `getThread(id)`, `createThread(input)`, `appendMessage(threadId, message)`, `deleteThread(id)` | Message order by `createdAt`; delete cascades messages | thread order, cascade |
| `plan-repository` | `listDay(date)`, `listWeek(from)`, `createBlock(input)`, `moveBlock(id, date, order)`, `setState(id, state)` | Date is local string; moved block keeps `movedFrom` | move across DST, order |
| `export-repository` | `exportAll(onProgress)`, `exportCounts()` | Read-only; never writes | count parity |
| `import-repository` | `validate(file)`, `dryRun(file)`, `apply(file, mode)` | One transaction; rollback on any error | rollback test |
| `maintenance-repository` | `integrityReport()`, `pruneBlobs()`, `clearAll()` | Report never deletes | orphan report, clear |

**Shared invariants**

1. **One transaction per logical operation.** A cascade, a review, an import and
   a source-with-chunks write each run inside `db.transaction("rw", …)`.
2. **No row loop.** Bulk writes use `bulkAdd`/`bulkPut`/`createChunks`. The
   measured baseline is 4,067 ms per-row against 76 ms for 1,000 chunks.
3. **Read before write only where the rule needs it.** Uniqueness, parent
   existence and cascade checks read inside the same transaction.
4. **Typed errors.** `NotFound`, `Conflict`, `QuotaExceeded`, `SchemaTooNew`,
   `Validation`. The UI maps each to copy; no raw Dexie error reaches a
   component.
5. **Progress callbacks.** Anything over about one second reports
   `(done, total, label)`; the export and import repos are the main users.

**Acceptance**

- [5.4.1] `git grep "db\\." -- app components` returns no table access outside
  `lib/db`.
- [5.4.2] Every repository file has a sibling `.test.ts` covering happy path,
  empty result and its own invariant.
- [5.4.3] A thrown error inside a cascade leaves zero partial rows.

### 5.5 Cascades and referential rules

IndexedDB enforces no foreign keys, so the repository does. The table below is
the complete contract.

| Delete this | Removes | Refuses when | Runs in |
| --- | --- | --- | --- |
| Course (permanent) | topics, notes + revisions, cards, review logs, sources + chunks + blobs, papers, questions, answers, error overrides, raw responses, practice sessions, exam attempts, tutor threads + messages, study sessions, progress rows, plan blocks for the course, `courseSyllabus` rows | Anything belongs to another course (should be impossible) | One transaction |
| Course (archive) | Nothing; sets `deletedAt` | — | One write |
| Topic | notes (soft), cards (soft), plan blocks for the topic, `progress` untouched | A card is mid-review in an open session and the session is not ended | One transaction |
| Note | revisions (hard), source links untouched | — | One transaction |
| Source | chunks (hard), `blobs` row if no other source uses it, citations in cards are left as dangling ids and shown as "source removed" | A paper references the source | One transaction |
| Paper | questions (soft), attempts (soft), answers stay readable | — | One transaction |
| Question | answers (kept, question soft-deleted), error overrides stay | — | One transaction |
| Practice session | Nothing; answers keep `sessionId` | — | One write |
| Exam attempt | Nothing; answers keep `attemptId` | Submitted attempt is kept for history | One write |
| Card | review logs (hard) | — | One transaction |
| Tutor thread | messages (hard) | — | One transaction |
| Syllabus version | nothing if courses link to it | Any `courseSyllabus` row exists | Refused, not cascade |
| Syllabus module / content point | points (hard) if unreferenced | `progress` rows exist for it | Refused with count |

Rules that are not a cascade:

- A child write checks that its parent exists and is not soft-deleted.
- Dangling `sourceChunkIds` are tolerated: the card renders, the citation says
  "source removed". A later integrity pass reports the count; it never deletes
  the card.
- Deleting a shared syllabus document is refused while any course links to it
  (D-08 check). The shared document outlives every course.
- `blobs` are pruned only by explicit maintenance, never by a background timer.

**Acceptance**

- [5.5.1] `cascades.test.ts` deletes one course and asserts zero rows remain in
  17 dependent tables.
- [5.5.2] Deleting a source leaves cards readable and the citation marked.
- [5.5.3] Unlinking the last course frees the syllabus document for deletion.

### 5.6 Migrations

| Version | Release | Upgrade function | Data touched |
| --- | --- | --- | --- |
| v1 | 1.0 | None; fresh database | None |
| v2 | 1.1 | Backfill `aiUsage` from nothing; add indexes; set `lastOpenedAt` null | No destructive change |

**Rules**

1. **Additive only.** New table, new index, new optional field. A rename is
   add + backfill + keep the old field for one release.
2. **Nothing is dropped.** No `deleteTable` before a full export has been
   offered and confirmed. This is a review gate, not a preference.
3. **One upgrade function per version**, small and deterministic, with an
   injected clock.
4. **Test against a real v1 fixture.** `db-migration.test.ts` opens a copy of
   the 1.0 fixture, runs the upgrade, and asserts row counts and a sample row
   per table are byte-identical apart from the new fields.
5. **Newer schema is refused.** If `indexedDB.databases()` reports `manan`
   above the code's version, the app shows "This profile was used by a newer
   Manan" with the export path, and never writes.
6. **Failure is safe.** An upgrade function that throws aborts the Dexie
   transaction, so the database stays at the old version. The app then shows a
   blocking screen with three actions: retry, export what is readable, open
   help. No automatic retry loop.
7. **Prompt before upgrade.** Before the first write of a new version, if the
   learner has rows, Manan offers "Save a copy first" (5.10.2). Declining is
   allowed and remembered for that version.
8. **Never lower a threshold or a version** to make a test pass.

**Recovery table**

| Failure | What the learner sees | What the code does |
| --- | --- | --- |
| Upgrade throws | "Manan could not update your data" + retry/export | Transaction aborted, old version intact |
| Another tab holds the old version | "Update needs a reload" | `blocked` event → prompt → `db.close()` |
| Disk full during upgrade | "Not enough space to update" | Aborted; old version intact; free-space advice |
| Schema newer than app | "This profile was used by a newer version" | Read-only mode, export only |

**Acceptance**

- [5.6.1] A v1 fixture upgrades to v2 with every row present and readable.
- [5.6.2] A throwing upgrade leaves the v1 data intact (test with a planted
  error).
- [5.6.3] A v3 database is refused with the newer-schema screen, not a crash.

### 5.7 Storage lifecycle

#### 5.7.1 Estimate and report

- `navigator.storage.estimate()` on Settings open and after each import.
- Report: bytes used, quota, percent, and a plain sentence ("Using 38 MB of
  about 4 GB").
- Per-table breakdown in Settings → Storage, from `count()` plus `byteSize`
  sums, not from a full read.

#### 5.7.2 Persistence

- Ask `navigator.storage.persist()` after the first successful import or the
  first card, whichever comes first. Not on first load: a prompt before value
  reads as spam.
- Store the result in `meta.persisted`.
- If refused, Settings shows "Your browser may clear this data" with the export
  button next to it.

#### 5.7.3 Eviction and warnings

- `navigator.storage.persisted() === false` plus usage above 70% shows a
  one-line banner on Today: "Storage is nearly full. Export a copy."
- Dismissal is per session, not permanent; the state is real and can change.
- On `QuotaExceededError`, the failed action keeps its input, shows what failed
  and offers export + delete.

#### 5.7.4 Quota-full behaviour

| Action | On quota error |
| --- | --- |
| Import PDF/URL | Source not saved; text kept in the form; "Not enough space" |
| Save note | Edit stays in the editor; nothing partial is written |
| Create card | Card not created; the note stays open |
| Review grade | Grade not recorded; the card stays due; copy says so |
| Export | Export needs no extra space until download; if the download fails, the file is not claimed |

#### 5.7.5 Low-space mode

Below 10% free, Manan turns off non-essential writes and says so once:

- note revisions stop (last 20 kept as they are);
- new image blobs are refused with "Images are paused while storage is low";
- PDF originals are not kept, only extracted text;
- the export button is pinned on Today.

Low-space mode is computed at each write; it is not a stored flag.

#### 5.7.6 Delete all data

Typed confirmation (`delete`), then: close the database, delete `manan`, clear
the cache storage used by the service worker, remove the key vault entry (see
the AI part for the vault), and reload to a first run. The old `nonotes`
database is never touched: it is not Manan's.

**Acceptance**

- [5.7.1] After delete-all, `indexedDB.databases()` shows no `manan` row.
- [5.7.2] A full disk does not corrupt an in-progress note.
- [5.7.3] The persistence state shown matches `navigator.storage.persisted()`.

### 5.8 Export format

#### 5.8.1 Envelope

One file, JSON, UTF-8, no BOM. Name:
`manan-export-YYYY-MM-DD-HHmm.json`.

```ts
type MananExport = {
  format: "manan-export";
  version: 1;
  app: { version: string };
  exportedAt: number;
  device: { id: string };
  counts: Record<string, number>;
  data: {
    meta: MetaRow[];            // only schema, deviceId, onboarding, goal, window
    courses: CourseRow[];
    syllabusVersions: SyllabusVersionRow[];
    courseSyllabus: CourseSyllabusRow[];
    syllabusModules: SyllabusModuleRow[];
    contentPoints: ContentPointRow[];
    topics: TopicRow[];
    progress: ProgressRow[];
    notes: NoteRow[];
    noteRevisions: NoteRevisionRow[];
    blobs: BlobRow[];           // base64 in `bytes`, mime, size
    sources: SourceRow[];
    chunks: ChunkRow[];
    papers: PaperRow[];
    questions: QuestionRow[];
    answers: AnswerRow[];
    aiRawResponses: AiRawResponseRow[]; // opt-out
    errorOverrides: ErrorOverrideRow[];
    practiceSessions: PracticeSessionRow[];
    examAttempts: ExamAttemptRow[];
    cards: CardRow[];
    reviewLogs: ReviewLogRow[];
    studySessions: StudySessionRow[];
    tutorThreads: TutorThreadRow[];
    tutorMessages: TutorMessageRow[];
    planBlocks: PlanBlockRow[];
  };
};
```

Field rules:

- Every row keeps all fields from 5.2, including `deletedAt` rows, so a restore
  is faithful. Tombsstone rows are exported on purpose.
- `blobs.bytes` is base64. On restore it is decoded to a `Blob` with `mime`.
- `meta` is filtered to the keys listed; `persisted` and `exportedAt` travel,
  device-specific cache keys do not.
- `aiRawResponses` is excluded when the learner unticks "Include AI transcripts"
  (default on, because the mark points at it).

#### 5.8.2 Exclusions

| Excluded | Why |
| --- | --- |
| Provider API keys, key vault ciphertext | Keys never leave the device, even in a backup |
| `deviceId` history beyond the current one | Not needed to restore |
| Service worker caches | Rebuilt from the app |
| `nonotes` data | Not Manan's |

#### 5.8.3 Size and streaming

- Typical export: 5–80 MB. The Library dominates.
- Above 25 MB, the export writes through a `FileSystemWritableFileStream` when
  `showSaveFilePicker` exists, table by table, so memory stays flat. Elsewhere,
  it builds a `Blob` from an array of JSON parts and warns above 150 MB.
- Base64 inflates blobs by about 33%. Settings shows the estimated file size
  before the save dialog.
- ZIP mode is `[OPEN]`: a `.manan` container with `data.json` plus a `library/`
  folder would cut size, but `SPEC.md` [20] promises one file that restores the
  database, and one JSON does that today.

#### 5.8.4 Progress

`exportAll(onProgress)` reports `(table, rowsDone, rowsTotal)`; the UI shows a
bar with the table name. Cancelling leaves no file.

**Acceptance**

- [5.8.1] A project with one image, one PDF source and one formula exports and
  re-imports byte-identical `plainText` and the same `counts`.
- [5.8.2] An export with 5,000 chunks finishes under 3 s on the reference laptop.
- [5.8.3] No key material appears in the file (grep test on a fixture export).

### 5.9 Import

#### 5.9.1 Pipeline

1. **Parse** the file with `JSON.parse` inside a try; size cap 400 MB.
2. **Shape-check** with Zod schemas generated from the TypeScript types.
3. **Version-check**: `format === "manan-export"`; `version` ≤ 1; else refuse
   with a clear message.
4. **Referential check**: every `courseId`, `topicId`, `sourceId`,
   `questionId`, `threadId`, `noteId` resolves inside the file.
5. **Dry run**: counts per table, conflicts, orphan ids, estimated bytes,
   largest source. Shown before any write.
6. **Apply** in one transaction, with progress.
7. **Report**: imported, skipped, replaced, refused.

#### 5.9.2 Merge vs replace

| Mode | Behaviour | Refused when |
| --- | --- | --- |
| **Replace** | Delete `manan` content, then insert the file. Offered only after an export | The learner has not confirmed the export prompt |
| **Merge** | For each row: absent → insert; same `id` and newer `updatedAt` → replace; same id and equal or older → skip; different id, same `courses.code` → keep both, warn | The file looks like another app's |

Merge never deletes a local row that the file does not contain. That is the
rule that makes a merge safe to abort.

#### 5.9.3 Conflict rules

- Identity is `id`. Never title, never file name.
- `updatedAt` newer wins. Equal `updatedAt` keeps the local row and reports it.
- Soft-deleted local vs live imported: live wins, `deletedAt` cleared, reported.
- Course `code` collision is a warning, not a merge: two rows with the same
  code mean two syllabi versions, and the UI shows both.
- Blobs are content-addressed by imported `id`; a duplicate id is skipped.

#### 5.9.4 Refusals

| Case | Message |
| --- | --- |
| Not JSON | "This file is not a Manan export" |
| Wrong `format` | "This file is not a Manan export" |
| `version` newer | "This export came from a newer Manan" |
| Missing parent row | "This export is incomplete: N links point to missing records" |
| Over size cap | "This file is too large to open here" |

#### 5.9.5 Rollback

The apply step is one Dexie transaction. A throw at any point leaves the database
exactly as it was; the UI reports "Nothing was imported" and offers the dry-run
report. There is no partial import mode.

**Acceptance**

- [5.9.1] Importing the same file twice in merge mode changes no counts.
- [5.9.2] A file with one missing parent is refused before any write.
- [5.9.3] Killing the tab during apply leaves the database unchanged.

### 5.10 Backup, restore and device move

#### 5.10.1 Manual backup

Export is the backup. Settings keeps `meta.exportedAt` and shows "Last backup:
12 days ago" in a neutral tone, never red.

#### 5.10.2 Backup before risk

Three moments offer a copy instead of forcing one: first import of a new schema
version, delete-all, and replace-import. The offer is one button; declining is
recorded for that action only.

#### 5.10.3 Scheduled backup to file `[PROPOSED]`

1.1 candidate: a weekly prompt, not a background job. With the File System
Access API, Manan can keep a file handle in `meta`, but permission must be
re-granted after a restart, so the "automatic" part is a one-tap confirmation.
Outside Chromium, the fallback is the normal download. This is a convenience,
not a guarantee, and the UI says so.

#### 5.10.4 Device-to-device

1. Export on device A.
2. Open device B on the same app version or newer.
3. Import in replace mode.
4. Check counts on the dry-run screen against the export summary.

No pairing, no QR, no network. A cable or a shared folder is the transport.

**Acceptance**

- [5.10.1] A move to a fresh profile restores all 26 tables and one image opens.
- [5.10.2] The dry-run counts equal the exported counts.

### 5.11 Multi-tab and worker safety

| Concern | Rule |
| --- | --- |
| Two tabs, one database | Dexie handles it; Manan listens for `versionchange` and `blocked` and shows one prompt |
| Writes from two tabs | A `navigator.locks` lock named `manan-write` wraps import, replace and delete-all. Ordinary writes use Dexie's transaction queue |
| Live updates | `BroadcastChannel("manan")` messages: `{type:"changed", tables:[...], at}`. The other tab invalidates its search index and re-reads the visible list |
| Duplicate sessions | A tab claims a `sessionId` in `sessionStorage`; a second tab opening the same practice session shows "This session is open in another tab" and offers read-only |
| Worker writes | The PDF worker sends extracted text to the main thread; only the main thread writes, through repositories |
| Closing mid-write | Transactions are atomic; the next open sees either the old or the new state |
| Upgrade with a stale tab | `blocked` → "Reload to finish updating" → `db.close()` |

**Acceptance**

- [5.11.1] Two tabs reviewing at once never double-record a review.
- [5.11.2] A tab opened during an import sees the new rows after one change
  message, without a reload.
- [5.11.3] Blocking an upgrade shows the reload prompt, not a frozen skeleton.

### 5.12 Seeding and fixtures

| Seed | Contents | Used by |
| --- | --- | --- |
| `seed:catalog` | 24 course identities, 23 selectable courses, 30 seeded syllabus versions (21 current, 7 superseded, 2 future) with NESA codes, modules, content points | First run, tests |
| `seed:progress` | A course with 40% coverage | Insights tests |
| `seed:review` | 200 cards, 30 days of logs | Retention and queue tests |
| `seed:library` | 1 note, 1 PDF source (3 pages), 1 URL source, 1 image | Export/import tests |
| `seed:exam` | 1 paper, 12 questions, 1 submitted attempt | Marking and exam tests |
| `seed:tutor` | 1 thread, 6 messages, 2 citations | Tutor tests |

Fixture rules:

- Seeds are plain TypeScript data, no network, no randomness beyond fixed ids.
- Every seed id is a stable UUID literal, so snapshots and counts are stable.
- `fake-indexeddb` only; each test opens a named database and deletes it after.
- The FSRS golden set stays pinned to ts-fsrs 5.4.1 (10 cards, known ratings,
  known due dates).

**Acceptance**

- [5.12.1] Seeding twice is idempotent (bulkPut by fixed id).
- [5.12.2] Test files never touch real browser storage.

### 5.13 Data dictionary

Shared fields first, then the fields that exist once.

| Field | Appears in | Plain-English meaning |
| --- | --- | --- |
| `id` | every table | Unique row name; never reused |
| `createdAt` | most | When the row was first written |
| `updatedAt` | most | When it last changed; decides merge winners |
| `deletedAt` | courses, topics, notes, sources, papers, questions, cards, tutorThreads | When it was removed; `null` means live |
| `order` | courses, modules, points, topics, planBlocks | Learner-visible position |
| `courseId` | most | Which course owns this row |
| `topicId` | topics' children | Which topic, if any |
| `title` | courses, versions, modules, notes, sources, papers, threads | Name shown in lists |
| `text` | points, sources, chunks, answers, messages, raw responses | Main prose field |
| `code` | courses, contentPoints | Stable code, never a display name |
| `year` | versions, papers | Document or exam year |
| `marks` / `markTotal` | questions, answers, attempts | Available marks |
| `markAwarded` | answers, attempts | Marks given; `null` if unmarked |
| `markedBy` | answers, attempts | `ai`, `self` or `none` |
| `isEstimate` | answers | True whenever an AI gave the mark |
| `errorKinds` | answers | Which mistakes the answer shows |
| `plainText` | notes, revisions | Text for search and prompts, derived |
| `blocks` | notes, revisions | The editor's document |
| `blobId` | sources, blobs | Pointer to bytes |
| `contentHash` | sources | Fingerprint for duplicate warning |
| `ordinal` | chunks | Position inside a source |
| `page` | chunks, sources' anchors | Page number, if known |
| `dueAt` | cards | When the card is next due |
| `fsrs` | cards | Scheduler state |
| `rating` | reviewLogs | 1 Again, 2 Hard, 3 Good, 4 Easy |
| `reviewedAt` | reviewLogs | When the card was graded |
| `state` | topics, cards' fsrs, planBlocks | Current lifecycle value |
| `kind` | sources, sessions, raw responses, planBlocks | What sort of row |
| `minutes` | planBlocks, sessions | Time budget or time spent |
| `date` | planBlocks | Local day, `YYYY-MM-DD` |
| `startedAt` / `endedAt` | sessions, attempts | Start and end |
| `durationMinutes` | examAttempts | Allowed time |
| `submittedAt` | examAttempts | One-way submit marker |
| `mode` | threads, messages, import | Behaviour variant |
| `citations` | tutorMessages | Sources the tutor used |
| `filter` | practiceSessions | The choice frozen at start |
| `questionIds` | practiceSessions | The frozen list |
| `criteria` | questions | Marking points and their marks |
| `criterionMarks` | answers | Marks per criterion |
| `feedback` | answers | Summary, quote, next step |
| `rawResponseId` | answers | Audit link to the AI text |
| `suspendedAt` | cards | Leech pause time |
| `archivedAt` | topics | Hidden-from-Today time |
| `sourceChunkIds` | cards | Sources behind the card |
| `byteSize` | blobs | Size for quota maths |
| `mime` | blobs | File type |
| `isDerived` | syllabusVersions | Built from a shared document |
| `firstHscYear` / `lastHscYear` | syllabusVersions | Which HSC years it covers |
| `sourceUrl` / `checkedAt` | syllabusVersions | Provenance of the structure |
| `coveredAt` | progress | When a point was marked |
| `deviceId` | meta | Which device wrote the rows |

**Acceptance**

- [5.13.1] Every field in 5.2 has a row here, or shares a row by name.
- [5.13.2] No field name means two different things in two tables.

### 5.14 Conflicts with older documents

| Source | Says | This part says | Resolution |
| --- | --- | --- | --- |
| `DATA_MODEL.md` §8 | D-08 is `[PROPOSED]` | D-08 is `[PROPOSED]` | Agree; owner confirmation is O-R10 |
| `DATA_MODEL.md` §8 | `progress.source` may be added | Not added in v1 | Keep for v2 if audit needs it |
| `SPEC.md` [20.7] | "one file that restores the whole database" | JSON with base64 blobs | Matches; ZIP is deferred |
| `SPEC.md` [17.4] | "one JSON file plus a Library folder" | One JSON file | JSON wins for 1.0; folder export deferred |
| `lib/db/index.ts` today | Opens `nonotes` v1–v4 | `manan` v1 | R-2 replaces it; no data is read |

### 5.15 Open questions for the reviewer

1. Is base64-in-JSON acceptable for a 300 MB Library, or does 1.0 need the ZIP
   container from day one?
2. Should `progress` record whether a point was marked by the learner or by an
   imported syllabus? The audit value is real; the field is cheap.
3. Is a 400 MB import cap right, or should it be the smaller of that and the
   browser's remaining quota?
4. Merge mode keeps both rows on a course `code` clash. Is a picker better?
5. Should low-space mode stop PDF originals before note revisions?
