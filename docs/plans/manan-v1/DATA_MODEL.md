# Manan — Data Model

Status: **design only** · Target database: **`manan`**, version 1

This document defines every table, index and stored shape. It assumes
`SPEC.md` and `DECISIONS.md`. Nothing here exists in the repository yet: the
current code opens `nonotes` at version 1–4 and is not reused.

---

## 1. Rules

1. **No import from `nonotes`.** `manan` is a new, empty database. [1.1]
2. **String primary keys**, generated with `crypto.randomUUID()`. UUIDv7 is used
   when available, v4 otherwise. No auto-increment. [1.2]
3. **Timestamps are numbers** (milliseconds since the epoch, UTC). No `Date`
   objects are stored, so a record is JSON-safe and sync-safe. [1.3]
4. **Every syncable row** carries `createdAt`, `updatedAt`, and `deletedAt`
   (`null` when live). Deletes are soft. [1.4]
5. **No blob in a row that is queried often.** Images and files live in `blobs`
   and are referenced by id. [1.5]
6. **No derived value is stored** unless it is a snapshot that must not change
   (marks, review log state). Coverage, completion and streaks are computed.
   [1.6]
7. **Validation is in the repository layer**, with Zod. IndexedDB enforces only
   keys and indexes. [1.7]
8. **Order is explicit.** Lists use an `order` number, then `createdAt`, then
   `id`. IndexedDB promises nothing about order. [1.8]

## 2. Identifier and sync strategy

- One `deviceId` (UUID) is created on first run and stored in `meta`.
- Every row written by this device gets `updatedAt` from the injected clock.
- No `outbox` table in 1.0. A later sync compares rows by id and `updatedAt`,
  which is why nothing may be deleted hard and no id may be reused.
- A conflict is resolved by `updatedAt`, then `deviceId` as a tiebreaker. That
  rule is recorded now so a future sync does not need new fields.

## 3. Tables

Dexie schema strings are given as they will appear in `version(1).stores({…})`.
An index in **bold** is part of the primary access path.

### 3.1 `meta`

Single small key–value table. Not synced.

| Field | Type | Index |
| --- | --- | --- |
| `key` | string | **primary** |
| `value` | unknown (JSON-safe) | |
| `updatedAt` | number | |

Keys: `schema`, `deviceId`, `onboarding` (`{step, completedAt}`),
`dailyGoalMinutes`, `studyWindow`, `lastOpenedCourseId`, `exportedAt`.

### 3.2 `courses`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `title` | string | |
| `code` | string — Manan's internal slug, e.g. `english-standard` | `code` (unique) |
| `nesaCode` | string \| null — NESA HSC course number, e.g. `"15130"` | `nesaCode` (unique) |
| `preliminaryCode` | string \| null — NESA Year 11 number, e.g. `"11130"` | |
| `color` | string (one of eight tokens) | |
| `order` | number | |
| `createdAt` / `updatedAt` / `deletedAt` | number / number / number \| null | `updatedAt` |

```
courses: "id, &code, nesaCode, order, updatedAt, deletedAt"
```

`code` is a unique index. `nesaCode` is not: IndexedDB treats `null` as a key,
so two courses without a NESA number would collide. The repository enforces the
unique rule for a non-null `nesaCode`, as rule 7 requires.

`code` is Manan's own stable slug. It is **not** the NESA number and is never
shown as one. `nesaCode` is the official NESA HSC course number, five digits;
`preliminaryCode` is the Year 11 number when it differs. A course keeps its
`nesaCode` when its display title is renamed, so a link, an export and an
imported paper still point at the same course.

`nesaCode` is `null` only for a course NESA has published but not yet numbered.
In 1.0 that is Graphics and Multimedia Technology (2026 syllabus, taught from
2028). A course is selectable when its `nesaCode` is not `null`; this is how the
23 selectable courses are derived from 24 identities.

#### 3.2.1 NESA metadata names

One name is used for each value in `SPEC.md` [19.3b] and here. The mapping to
the earlier specified names is one-to-one:

| Specified name | Stored name | Table | Why the stored name |
| --- | --- | --- | --- |
| `nesaCodes.hsc` | `nesaCode` | `courses` | Deliberate flattening; Dexie can index `nesaCodes.hsc` |
| `nesaCodes.preliminary` | `preliminaryCode` | `courses` | Same choice; not indexed |
| `lastVerifiedAt` | `checkedAt` | `syllabusVersions` | Row-level check date; one value |
| official URL field | `sourceUrl` | `syllabusVersions` | The official NESA page; one value |

No value is stored twice. The flattening is a storage choice, not a Dexie
requirement. The owner confirmed it on 13 December 2026 (O-R9), so it is
`[DECIDED]`. The alternative, storing `nesaCodes` as an object and indexing
`nesaCodes.hsc`, is not used.

### 3.3 `syllabusVersions`

One row per NESA syllabus document.

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `title` | string | |
| `year` | number — document year in the NESA title, e.g. 2024 | `year` |
| `implementationYear` | number — first Year 11 teaching | `implementationYear` |
| `implementationNote` | string \| null — e.g. `"Term 4 2018"`, `"Year 12 only"` | |
| `firstHscYear` | number — first HSC examination | `firstHscYear` |
| `lastHscYear` | number \| null | |
| `status` | `"current" \| "future" \| "superseded"` | `status` |
| `sourceUrl` | string | |
| `checkedAt` | number | |
| `isDerived` | boolean | |
| `createdAt` / `updatedAt` | number | `updatedAt` |

```
syllabusVersions: "id, year, implementationYear, firstHscYear, status, updatedAt"
```

`year` is the document year only. `implementationYear` and `firstHscYear` are
different facts and are often different years: the English Standard 2024
syllabus is taught from 2026 and first examined in 2027; the Enterprise
Computing 2022 syllabus is taught from 2024 and first examined in 2025. Neither
number may be copied from the other, and `firstHscYear < implementationYear` is
a data defect.

`implementationNote` carries the exception that a single number cannot: a Year
12-only course is implemented in Term 4, and a course that starts mid-year
needs the term. `status` separates a document in force (`current`) from one
published for a later cohort (`future`) and one NESA has replaced
(`superseded`).

Rule: a row without `sourceUrl` and `checkedAt` is a defect (SPEC [19.3]). Every
row is seeded, and `status` decides what the picker offers: `current` for its
cohorts, `superseded` only under "Previous syllabus", `future` only from its
implementation year. A `future` row is never the default for a cohort before
that year, and a `superseded` row is never the default for a new learner.

### 3.4 `courseSyllabus` — the join

Many-to-many, per decision D-08.

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `courseId` | string | `courseId` |
| `syllabusVersionId` | string | `syllabusVersionId` |
| `createdAt` / `updatedAt` | number | |

```
courseSyllabus: "id, courseId, syllabusVersionId, &[courseId+syllabusVersionId], updatedAt"
```

The compound unique index stops the same link being written twice. Two courses
may point at one syllabus version; one course has one active version in 1.0.

### 3.4.1 The counts

| Count | Value | Why |
| --- | --- | --- |
| Course identities | 24 | One row in `courses` per NESA course, including the future Graphics and Multimedia Technology |
| Selectable in 1.0 | 23 | A course is selectable when `nesaCode` is not `null`; Graphics has no number yet |
| Documented syllabus versions | 30 | 22 current-and-next documents + 7 previous-cohort documents (2017 English and Mathematics) + 1 published future replacement (Engineering Studies 2026). Graphics 2026 is inside the 22 |
| Seeded syllabus versions | 30 | Every documented row is seeded; `status` decides whether the picker offers it |
| Current | 21 | In force for the current or next cohort |
| Superseded | 7 | The 2017 English and Mathematics set; final HSC 2026 |
| Future | 2 | Engineering Studies 2026 and Graphics 2026 |

The seed test asserts 24 identities, 23 selectable courses, 30 seeded versions
and the 21 / 7 / 2 status split. The 23 selectable courses map to the seeded
documents, two of which each serve two selectable courses.

Engineering Studies has two seeded versions: the 2011 document is `current` and
the 2026 replacement is `future`, offered from 2028.

**Enterprise Computing and Software Engineering are not a shared pair.** NESA
publishes two separate 2022 documents for them, they have two separate HSC
exams, and they get two separate `syllabusVersions` rows: Enterprise Computing
`11175`/`15175`, Software Engineering `11345`/`15365`.

Only two pairs share a document: **English Extension 1 and English Extension
2**, and **Mathematics Standard 1 and Mathematics Standard 2**. Those are the
two subtractions above. If NESA splits either pair, the count rises to 23 and
the seed test fails until it is updated.

### 3.5 `syllabusModules`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `syllabusVersionId` | string | `syllabusVersionId` |
| `title` | string | |
| `order` | number | `[syllabusVersionId+order]` |
| `createdAt` / `updatedAt` | number | |

```
syllabusModules: "id, syllabusVersionId, [syllabusVersionId+order], updatedAt"
```

### 3.6 `contentPoints`

The unit of syllabus completion. Text is Manan's own wording, never NESA's.
[3.6.1]

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `moduleId` | string | `moduleId` |
| `code` | string | |
| `text` | string | |
| `order` | number | `[moduleId+order]` |
| `createdAt` / `updatedAt` | number | |

```
contentPoints: "id, moduleId, [moduleId+order], updatedAt"
```

### 3.7 `topics`

A learner-facing unit inside a course.

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `courseId` | string | `courseId` |
| `moduleId` | string \| null | |
| `title` | string | |
| `summary` | string | |
| `order` | number | `[courseId+order]` |
| `state` | `"untouched" \| "studied" \| "revised"` | `[courseId+state]` |
| `archivedAt` | number \| null | |
| `createdAt` / `updatedAt` / `deletedAt` | number | `updatedAt` |

```
topics: "id, courseId, moduleId, [courseId+order], [courseId+state], archivedAt, updatedAt, deletedAt"
```

`state` is stored, not derived: "studied" is a claim the learner made by opening
the topic and marking it studied. Revision coverage counts `state !== 'untouched'`
over non-archived topics.

### 3.8 `progress` — per course, per content point

Because one syllabus document can serve two courses, coverage cannot live on the
content point.

| Field | Type | Index |
| --- | --- | --- |
| `id` | string — `${courseId}:${contentPointId}` | **primary** |
| `courseId` | string | `courseId` |
| `contentPointId` | string | `contentPointId` |
| `coveredAt` | number \| null | |
| `createdAt` / `updatedAt` | number | `[courseId+updatedAt]` |

```
progress: "id, courseId, contentPointId, [courseId+updatedAt]"
```

The composite id makes the row unique without a second lookup. Marking a point
in one course does not mark it in the other; that is the D-08 acceptance check.

### 3.9 `notes`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `courseId` | string | `courseId` |
| `topicId` | string \| null | `topicId` |
| `title` | string | |
| `blocks` | `NoteBlock[]` (JSON) | |
| `plainText` | string | |
| `wordCount` | number | |
| `createdAt` / `updatedAt` / `deletedAt` | number | `[courseId+updatedAt]`, `updatedAt` |

```
notes: "id, courseId, topicId, [courseId+updatedAt], updatedAt, deletedAt"
```

`plainText` exists for search and for prompt context. It is derived at write
time, never edited directly.

### 3.10 `noteRevisions`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `noteId` | string | `[noteId+savedAt]` |
| `blocks` | JSON | |
| `plainText` | string | |
| `savedAt` | number | |

```
noteRevisions: "id, noteId, [noteId+savedAt]"
```

The last 20 per note are kept; older rows are deleted in the same transaction
that writes a new one. [3.10.1]

### 3.11 `blobs`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `blob` | Blob | |
| `mime` | string | |
| `byteSize` | number | `byteSize` |
| `width` / `height` | number \| null | |
| `createdAt` | number | |

```
blobs: "id, byteSize, createdAt"
```

Images are downscaled to a 1600 px long edge before they reach this table.

### 3.12 `sources`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `courseId` | string | `courseId` |
| `topicId` | string \| null | `topicId` |
| `title` | string | |
| `kind` | `"text" \| "markdown" \| "pdf" \| "url"` | `[courseId+kind]` |
| `originalName` | string \| null | |
| `blobId` | string \| null | |
| `text` | string | |
| `pageAnchors` | `{page:number, start:number}[]` | |
| `pageCount` | number | |
| `contentHash` | string | `contentHash` |
| `createdAt` / `updatedAt` / `deletedAt` | number | `[courseId+createdAt]` |

```
sources: "id, courseId, topicId, [courseId+kind], contentHash, [courseId+createdAt], updatedAt, deletedAt"
```

`contentHash` is SHA-256 of the extracted text, used for duplicate detection
only. Duplicates are kept, not merged (SPEC [10.10]).

### 3.13 `chunks`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `sourceId` | string | `sourceId` |
| `ordinal` | number | `[sourceId+ordinal]` |
| `text` | string | |
| `page` | number \| null | |
| `createdAt` | number | |

```
chunks: "id, sourceId, [sourceId+ordinal]"
```

Chunks are what a grounded tutor cites and what a card points back to.

### 3.14 `papers`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `courseId` | string | `courseId` |
| `title` | string | |
| `year` | number \| null | |
| `sourceId` | string \| null | |
| `pageCount` | number | |
| `importedAt` | number | |
| `createdAt` / `updatedAt` / `deletedAt` | number | `[courseId+year]` |

```
papers: "id, courseId, sourceId, [courseId+year], updatedAt, deletedAt"
```

### 3.15 `questions`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `courseId` | string | `courseId` |
| `topicId` | string \| null | `topicId` |
| `paperId` | string \| null | `paperId` |
| `prompt` | string | |
| `type` | `"mc" \| "short" \| "extended"` | `[courseId+type]` |
| `marks` | number | `[courseId+marks]` |
| `criteria` | `{id:string, text:string, marks:number}[]` | |
| `modelAnswer` | string \| null | |
| `origin` | `"imported" \| "generated"` | |
| `createdAt` / `updatedAt` / `deletedAt` | number | `updatedAt` |

```
questions: "id, courseId, topicId, paperId, [courseId+type], [courseId+marks], updatedAt, deletedAt"
```

Criteria are required for AI marking and optional for self-marking. A generated
question must be reviewed by the learner before it is stored.

### 3.16 `answers`

One row per attempt at a question. Practice and exam answers share this shape.
[3.16.1]

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `questionId` | string | `questionId` |
| `courseId` | string | `courseId` |
| `sessionId` | string \| null | `sessionId` |
| `attemptId` | string \| null | `attemptId` |
| `text` | string | |
| `wordCount` | number | |
| `seconds` | number | |
| `markedBy` | `"ai" \| "self" \| "none"` | |
| `markAwarded` | number \| null | |
| `markTotal` | number | |
| `criterionMarks` | `{criterionId:string, awarded:number}[]` | |
| `feedback` | `{summary, quoted, nextStep}` \| null | |
| `errorKinds` | `ErrorKind[]` | `*errorKinds` |
| `isEstimate` | boolean | |
| `rawResponseId` | string \| null | |
| `createdAt` / `updatedAt` | number | `[courseId+createdAt]`, `createdAt` |

```
answers: "id, questionId, courseId, sessionId, attemptId, *errorKinds, [courseId+createdAt], createdAt, updatedAt"
```

`*errorKinds` is a multi-entry index, so the error-mix metric is one query.

`ErrorKind` is a closed union: `missing-cause`, `no-evidence`, `term-misuse`,
`structure`, `unsupported-claim`, `unfinished`.

`rawResponseId` points at `aiRawResponses`, so the learner can delete the
transcript without deleting the mark.

### 3.17 `aiRawResponses`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `kind` | `"marking" \| "generation" \| "tutor"` | |
| `model` | string | |
| `text` | string | |
| `createdAt` | number | `createdAt` |

```
aiRawResponses: "id, kind, createdAt"
```

Never contains the key. Deleted with the answer on request.

### 3.18 `errorOverrides`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `answerId` | string | `answerId` |
| `kind` | `ErrorKind` | |
| `action` | `"add" \| "remove"` | |
| `createdAt` | number | `[answerId+createdAt]` |

```
errorOverrides: "id, answerId, [answerId+createdAt]"
```

An override never edits `answers.errorKinds`. The effective set is the stored
set plus overrides, computed in `lib/domain`. That keeps the AI's original
judgement auditable.

### 3.19 `practiceSessions`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `courseId` | string \| null | `courseId` |
| `filter` | JSON (course, topic, marks, source, weak) | |
| `questionIds` | string[] | |
| `startedAt` / `endedAt` | number | `startedAt` |

```
practiceSessions: "id, courseId, startedAt"
```

### 3.20 `examAttempts`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `paperId` | string | `paperId` |
| `courseId` | string | `courseId` |
| `startedAt` | number | `[courseId+startedAt]` |
| `durationMinutes` | number | |
| `submittedAt` | number \| null | |
| `markAwarded` | number \| null | |
| `markTotal` | number | |
| `markedBy` | `"ai" \| "self" \| "none"` | |
| `createdAt` / `updatedAt` | number | `updatedAt` |

```
examAttempts: "id, paperId, courseId, [courseId+startedAt], updatedAt"
```

The timer is `startedAt + durationMinutes`, recomputed on load. A stored
countdown value would drift across a reload.

### 3.21 `cards`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `courseId` | string | `courseId` |
| `topicId` | string \| null | `topicId` |
| `front` / `back` | string | |
| `sourceChunkIds` | string[] | `*sourceChunkIds` |
| `fsrs` | `FsrsState` | |
| `dueAt` | number | `[courseId+dueAt]`, `dueAt` |
| `suspendedAt` | number \| null | |
| `createdAt` / `updatedAt` / `deletedAt` | number | `updatedAt` |

```
cards: "id, courseId, topicId, *sourceChunkIds, dueAt, [courseId+dueAt], updatedAt, deletedAt"
```

`FsrsState` keeps the existing version-1 shape: `version, due, stability,
difficulty, elapsed_days, scheduled_days, reps, lapses, learning_steps, state,
last_review`, with dates as numbers. `dueAt` must equal `fsrs.due`; a repository
assertion enforces it. [3.21.1]

### 3.22 `reviewLogs`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `cardId` | string | `cardId` |
| `rating` | 1 \| 2 \| 3 \| 4 | `rating` |
| `reviewedAt` | number | `[cardId+reviewedAt]`, `reviewedAt` |
| `elapsedMs` | number | |
| `state` / `stability` / `difficulty` | snapshot | |
| `due` / `scheduled_days` / `elapsed_days` / `last_elapsed_days` / `learning_steps` | snapshot | |

```
reviewLogs: "id, cardId, rating, [cardId+reviewedAt], reviewedAt"
```

The snapshot is the card state **before** the review, as ts-fsrs provides it.
It is the only place retention can be recomputed honestly.

### 3.23 `studySessions`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `courseId` | string \| null | `courseId` |
| `kind` | `"review" \| "practice" \| "note" \| "paper" \| "tutor"` | `[kind+startedAt]` |
| `startedAt` / `endedAt` | number | `[courseId+startedAt]`, `startedAt` |
| `minutes` | number | |
| `endedReason` | `"idle" \| "navigate" \| "cap" \| "manual"` | |

```
studySessions: "id, courseId, kind, [kind+startedAt], [courseId+startedAt], startedAt"
```

`minutes` is whole minutes, rounded down, minimum 1. The end reasons are the
three from SPEC [17.5] plus a manual stop. A session is written on end, not on
start, so a crash loses at most one session.

### 3.24 `tutorThreads`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `courseId` | string | `courseId` |
| `topicId` | string \| null | |
| `title` | string | |
| `mode` | `"grounded" \| "socratic"` | |
| `createdAt` / `updatedAt` / `deletedAt` | number | `[courseId+updatedAt]` |

```
tutorThreads: "id, courseId, updatedAt, deletedAt"
```

### 3.25 `tutorMessages`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `threadId` | string | `[threadId+createdAt]` |
| `role` | `"learner" \| "tutor"` | |
| `mode` | `"grounded" \| "socratic"` | |
| `text` | string | |
| `citations` | `{noteId?, sourceId?, title}[]` | |
| `createdAt` | number | |

```
tutorMessages: "id, threadId, [threadId+createdAt]"
```

The mode is stored per message, so a thread that switched modes still reads
correctly.

### 3.26 `planBlocks`

| Field | Type | Index |
| --- | --- | --- |
| `id` | string | **primary** |
| `date` | string (`YYYY-MM-DD`, local) | `[date+order]` |
| `kind` | `"review" \| "practice" \| "study" \| "paper"` | |
| `courseId` / `topicId` | string \| null | |
| `minutes` | number | |
| `state` | `"planned" \| "done" \| "skipped"` | |
| `movedFrom` | string \| null | |
| `order` | number | |
| `createdAt` / `updatedAt` | number | `[date+order]`, `updatedAt` |

```
planBlocks: "id, date, kind, [date+order], updatedAt"
```

`date` is a local calendar date string, not a timestamp, so a timezone change
does not move a block to another day. A skipped block keeps its row with
`state: "skipped"` and a destination recorded in `movedFrom` of the new block.

## 4. Relationships

```
courses ──< courseSyllabus >── syllabusVersions ──< syllabusModules ──< contentPoints
   │                                   │
   │                                   └──< progress >── courses   (per-course coverage)
   ├──< topics ──< notes ──< noteRevisions
   │        └──< cards ──< reviewLogs
   ├──< sources ──< chunks
   ├──< papers ──< questions ──< answers ──< errorOverrides
   ├──< practiceSessions
   ├──< examAttempts >── papers
   ├──< tutorThreads ──< tutorMessages
   └──< studySessions
```

No foreign key is enforced by IndexedDB. The repository checks that a parent
exists and that a course is not deleted before writing a child. A weekly
integrity check (test only) reports orphans; it never deletes them.

## 5. Version 1 statement

```ts
db.version(1).stores({
  meta: "key, updatedAt",
  courses: "id, code, nesaCode, order, updatedAt, deletedAt",
  syllabusVersions: "id, year, implementationYear, firstHscYear, status, updatedAt",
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

## 6. Migration rules

1. Additive only: add a table, add an index, add an optional field.
2. Never rename a field in place; add the new field and backfill in an
   `upgrade` function.
3. Never hard-delete a table before a full export has been offered.
4. Every new version has a test that opens a v1 fixture and reads every row
   after upgrade. [6.4]
5. A downgrade is not supported. A newer schema opened by an older app must be
   refused with a clear message, not a crash. [6.5]

## 7. Size expectations

| Data | Typical row | 1 year of use |
| --- | --- | --- |
| Course, topic, content point | 200–600 B | under 2 MB |
| Note (text) | 2–20 KB | 5–20 MB |
| Note revision | 2–20 KB × 20 | counted above |
| Source text | 50–500 KB | 20–100 MB |
| Image after downscale | 150–600 KB | 20–80 MB |
| Answer + feedback | 1–4 KB | 1–2 MB |
| Card + review log | 400 B + 250 B | 1–3 MB |

A normal learner stays under 150 MB. The Library is the only unbounded part, so
it has the clearest delete and export path.

## 8. Open items

- `[DECIDED]` D-08: the join table is the only place a course is linked to a
  syllabus version. The owner confirmed the corrected entry (O-R10), so R-3 may
  create `courseSyllabus`.
- `[DECIDED]` The previous cohort is seeded. Seven 2017 English and Mathematics
  documents are stored with `status: "superseded"` (D-12) and offered only under
  "Previous syllabus". SPEC [19.1c] states the supported cohorts.
- `[OPEN]` Whether `progress` should record who marked a point covered (self or
  imported) for audit. Recommendation: yes, add `source: "self" | "import"`,
  because an imported syllabus may pre-mark points.
- `[OPEN]` Whether card creation in 1.0 comes from notes only, or also from a
  generated set. Data model supports both; the UI decision is in SPEC §11.
