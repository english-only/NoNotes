# Manan — मनन

**Learn. Reflect. Master.**

Manan is a local-first study platform for the NSW Higher School Certificate. It
is a successor to NoNotes, not a redesign of it.

This folder holds the planning documents for **Manan 1.0.0**. They are the
source of truth for the build. There is no application code in this folder and
no application code in this change.

- Status: **planning complete, build not started**
- Target release: **1.0.0**
- Database name: **`manan`** (new, empty, no import from NoNotes)
- Branch of record: `manan/v1`

## Why a successor

NoNotes was built around one loop: material in, flashcards out, schedule them,
review them. That loop works, but it is only one part of studying for the HSC.
A learner also has to read the syllabus, write notes by hand, sit timed papers,
answer extended responses, and hold a plan across many weeks. NoNotes has no
place for those jobs, so the learner leaves the app to do them and comes back to
a study record with holes in it.

Manan keeps the whole study day in one place: what to do today, the material,
the practice, the paper, the tutor, the plan, and the evidence afterwards.

## What is different

| Area | NoNotes | Manan |
| --- | --- | --- |
| Shape | One review queue | Nine areas, one daily workspace |
| Theme | Dark first, teal | Light first, manuscript indigo and saffron |
| Type | Geist, Geist Mono, Space Grotesk | Fraunces, Public Sans, JetBrains Mono, Tiro Devanagari Hindi |
| Content | Cards only | Courses, topics, notes, sources, papers, questions |
| Practice | Flashcard recall | HSC-style questions with marking and error kinds |
| Plan | Due cards | Exams, dates, week grid, 14-day forecast |
| Evidence | Review counts | 13 defined metrics, including revision coverage and syllabus completion |
| Keys | Stored provider key | Session-only by default, optional encrypted remember |

## The documents

Read them in this order.

1. **[SPEC.md](SPEC.md)** — what Manan is and must do. Twenty-one sections,
   from the promise to the build tools. This is the product.
2. **[REVIEW.md](REVIEW.md)** — the audit of that specification. It records
   what was wrong, what changed, and what is still open.
3. **[DECISIONS.md](DECISIONS.md)** — the decision log. One entry per choice
   that constrains the build, with the reason and the cost.
4. **[ARCHITECTURE.md](ARCHITECTURE.md)** — how the app is put together:
   routes, modules, data flow, the AI boundary, the offline shell, the
   file-level reuse map, and the tools the build uses.
5. **[DATA_MODEL.md](DATA_MODEL.md)** — the `manan` database, table by table,
   with indexes, identifiers, and migration rules.
6. **[TEST_PLAN.md](TEST_PLAN.md)** — how each requirement is checked, and the
   automated gates that must pass before a release.
7. **README.md** — this page.

## How to read the labels

- **`[DECIDED]`** — the owner said yes. Build it this way.
- **`[PENDING OWNER]`** — the agent recommends it, the owner has not approved
  it. Do not build it yet.
- **`[OPEN]`** — a real question with no answer yet. Name it, do not guess it.
- **`[DERIVED]`** — a value worked out from a source rather than copied from
  it. Say so wherever it is shown.

The agent recommends. The owner approves. The agent does not approve its own
recommendations.

## Precedence

When two documents disagree, the later one wins, in this order:

1. `DECISIONS.md` (newest entry at the top of its section)
2. `SPEC.md`
3. `DATA_MODEL.md` and `ARCHITECTURE.md`
4. `REVIEW.md`
5. `TEST_PLAN.md`

A disagreement is a defect. Fix the older document, do not explain it away.

## Words used in these documents

| Term | Meaning |
| --- | --- |
| **Course** | One HSC course a learner selects, for example Mathematics Advanced. |
| **Topic** | A unit inside a course, for example "Series and sequences". |
| **Syllabus version** | A dated NESA syllabus document, identified by year. |
| **Revision coverage** | Share of a course's topics that have been studied at least once. |
| **Syllabus completion** | Share of syllabus content points marked as covered. |
| **Spread** | How far a day's suggested work may move to another day. |
| **Error kind** | One of six fixed labels for a mistake in an answer. |
| **Grounded** | Tutor mode that answers only from the learner's own material. |
| **Socratic** | Tutor mode that asks questions instead of giving the answer. |
| **R-\*** | A build round. R-1 is the first. |

## Ownership and licensing

The design, words, and code of Manan are the owner's. NESA syllabus documents
are **all rights reserved**. Manan does not ship NESA text. It ships its own
words, links out to the official documents, and parses documents the learner
imports, on the learner's own device. See SPEC.md §19.

## What this folder is not

- Not a migration plan. Manan starts empty.
- Not a promise of cloud sync. Sync is designed for, not built in 1.0.
- Not a paid service. The budget is A$0 for hosting and AI.
