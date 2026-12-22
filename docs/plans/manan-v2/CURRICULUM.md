# Manan v2 — Curriculum, Syllabus and Cohort Resolution

**Status:** interim v1 own-words catalogue remains shipped for the integrated build (17 December 2026); Phase 4 NESA research/expansion has not started. Catalogue/resolver tests remain green as part of the final Vitest run (142 files / 1073 tests); final gate evidence is in `BUILD-STATE.md`.  
**Authority:** `SPEC.md` §6, §21.5, §24.21, §29 rows 15–16.  
**Implementation:** `src/features/courses/services/curriculum/catalogue.ts`, `src/features/courses/services/curriculum/types.ts`, topic files `topics-english.ts`, `topics-maths.ts`, `topics-science.ts`, `topics-hsie.ts`, `topics-tas.ts`, tests `src/features/courses/services/curriculum/catalogue.test.ts`.

> **Deferred-last rule.** NESA syllabus research, cohort-matrix expansion, official-source verification and the final curriculum seed/import are **deliberately deferred to the last workstream (Phase 4)**. They start only after core app, AI gateway, credits, billing and Phase 3 gates pass. This phase ships the existing v1 catalogue unchanged as interim data. Do not start new NESA research or invent NESA data. Never copy NESA text.

---

## 1 · Interim catalogue counts (current state)

The v1 catalogue is the contract for this phase, asserted by `src/features/courses/services/curriculum/catalogue.test.ts`:

| Count | Value | Meaning |
| --- | ---: | --- |
| Course identities | **24** | One row per HSC course identity, including the future Graphics and Multimedia Technology. |
| Selectable | **23** | A course is selectable when it has a published NESA course number. Only Graphics and Multimedia Technology is not selectable. |
| Syllabus versions | **30** | Current, previous and future documents seeded. |
| `current` | **21** | In force for the current/next cohort. |
| `superseded` | **7** | 2017 English and Mathematics set; final HSC 2026. Out of the default picker, available under "Previous syllabus". |
| `future` | **2** | Engineering Studies 2026 and Graphics and Multimedia Technology 2026. Offered only from the implementation year. |

Rules:
- **Counts are asserted in tests.** Changing any count is a deliberate decision, not casual seed editing.
- **Own words only.** Topic names, summaries, descriptions and content points are written by Manan. No NESA syllabus text, outcomes, or document bodies are shipped.
- **Provenance mandatory.** Every syllabus-version row carries `sourceUrl` (official NESA/NSW curriculum only) and `checkedAt` (`2026-12-13` for the interim seed). A row without both is a defect.
- **Implemented ≠ first HSC.** `implementationYear` (first Year 11 teaching) and `firstHscYear` are separate fields and must never be copied from one another. `firstHscYear >= implementationYear`.
- **Stable slugs.** Course slugs are Manan's own human-readable identifiers (e.g. `software-engineering`), never the NESA course number.

### 1.1 Course identities in the interim seed

English: English Standard, English Advanced, English Extension 1, English Extension 2.  
Mathematics: Mathematics Standard 1, Mathematics Standard 2, Mathematics Advanced, Mathematics Extension 1, Mathematics Extension 2.  
Science: Biology, Chemistry, Physics, Science Extension.  
HSIE: Modern History, History Extension, Legal Studies, Economics, Business Studies.  
TAS: Engineering Studies, Graphics and Multimedia Technology (not selectable), Enterprise Computing, Software Engineering, Food Technology, Industrial Technology.  
Total: 24 identities, 23 selectable.

### 1.2 Syllabus mix

| Group | Documents | Notes |
| --- | --- | --- |
| Current / next | 21 | Includes 2024 English and Mathematics, 2025 Biology/Chemistry/Physics/Modern History/Legal Studies/Economics, 2026 Business Studies, 2022 Enterprise Computing and Software Engineering, and remaining current TAS/Science documents. |
| Superseded | 7 | 2017 English Standard, English Advanced, English Extension (shared Extension 1/2), Mathematics Standard (shared Standard 1/2), Mathematics Advanced, Mathematics Extension 1, Mathematics Extension 2. Final HSC 2026. |
| Future | 2 | Engineering Studies 2026, Graphics and Multimedia Technology 2026. |

---

## 2 · Shared documents

Two syllabus documents are shared by two courses each, expressed through `courseSlugs` in the catalogue and `course_syllabus` in Postgres:

| Shared document | Courses sharing it | Rule |
| --- | --- | --- |
| English Extension 2024 (and 2017) | English Extension 1 and English Extension 2 | One document, shared topics; progress and coverage are recorded **per course**, never per document. |
| Mathematics Standard 2024 (and 2017) | Mathematics Standard 1 and Mathematics Standard 2 | One document, shared Year 11; progress and coverage per course. |

**Not shared:** Enterprise Computing (15175/11175) and Software Engineering (15365/11345) are separate courses with separate 2022 documents and separate exam structures. Never merge them.

---

## 3 · Cohort resolver rules (SPEC §6.3)

A learner is assigned a cohort year (for example 2027, 2028, 2029, 2030) in onboarding. Every added course resolves to the syllabus version that cohort sits. The resolver should be a pure function, unit-tested across every cohort in scope.

| Situation | Rule | Result |
| --- | --- | --- |
| Exact cohort document exists | Use it. | Selected version. |
| No exact document | Use the latest `current`/`superseded` document where `first_hsc_year <= cohort_year` and (`last_hsc_year` is null or `cohort_year <= last_hsc_year`). | Selected version. |
| No exact document and no earlier version | Offer a `future` version with a clear **provisional** label. | Provisional warning shown. |
| Course not offered for that cohort | Show `Available from HSC {year}` and block selection. | Not selectable yet. |
| Graphics and Multimedia Technology | No NESA course number. | Blocked; listed as not available. |
| `current` vs `superseded` vs `future` | Picker offers `current`; `superseded` only under "Previous syllabus"; `future` only from its implementation year. A superseded row is never a new learner's default. | Explicit picker grouping. |

Design rules:
- Any cohort without a document for a selectable course is a **data defect**, not a UI bug.
- Future syllabuses are seeded only where NESA has published them and are clearly labelled provisional/future.
- Cohort tags are stored on notes, questions, cards and papers so a 2027 cohort never silently receives 2026 content.

### 3.1 Current implementation helpers

`src/features/courses/services/curriculum/catalogue.ts` exports the interim resolver used by the picker and landing:

- `currentSyllabusForCourse(slug, cohortYear)` returns the version a course uses; English/Mathematics cohorts at or before 2026 resolve to the superseded 2017 document, forward cohorts select the latest non-superseded row whose `firstHscYear <= cohortYear`, and a course whose document starts later returns that future document so the UI can say when it starts.
- `cohortSupport(slug, cohortYear)` returns `{ supported, availableFrom, message }`: unknown course fails, unselectable Graphics blocks, a document starting after the cohort returns `Available from HSC {year}`, otherwise the version summary.
- `courseSeed(slug, cohortYear)` composes the seed for a user course.

**Verification note:** the SPEC prescribes the general rule in §6.3. The interim catalogue and resolver remain shipped and tested (`src/features/courses/services/curriculum/catalogue.test.ts` asserts counts, provenance and cohort resolver behaviour). Before the final curriculum workstream, audit the interim resolver against every cohort in scope (especially English/Mathematics 2026 and later, Biology 2028, Chemistry 2029, Engineering Studies 2029 and Graphics); add table-driven tests for every combination as needed and do not assume the interim helper is the final cohort matrix. Phase 4 NESA research, cohort-matrix expansion, official-source re-verification and final seed/import are **deferred and not started** (see §6).

---

## 4 · Curriculum content system and research workflow

- **Catalog tables:** courses, syllabus versions, join, modules, topics, content-point summaries (see `DATA_MODEL.md`).
- **Own-words summaries:** produced by agents, then reviewed by a human before considered final. Approved content becomes the published catalogue.
- **Cohort tags:** stored on user-created notes, questions, cards and papers.
- **No NESA text:** if a syllabus surface needs an official title or code, link out to the official NESA/NSW curriculum page. Never embed the syllabus PDF or reproduce outcome text.
- **Official links only:** `sourceUrl` must point to official NESA/NSW curriculum pages (`curriculum.nsw.edu.au`, `educationstandards.nsw.edu.au`, `nsw.gov.au` education pages). No mirrors, blogs or third-party copies.
- **AI research limits:** a Curriculum Agent may research official pages and draft Manan-authored summaries. It must never reproduce NESA text, ship a syllabus PDF, present AI output as official, or bypass human review.
- **Human review:** draft includes source URL and `checkedAt`; a human approves before publication.
- **Shared-document leakage:** never let coverage or progress recorded for one course appear under the other course sharing a document.
- **Student content vs Manan content:** student notes, sources, papers and cards belong to the student. Manan-authored summaries are Manan work product, not official syllabus material. Uploaded files stay per user and are never redistributed.

### 4.1 Content-point and topic rules

- Topic summaries and content points are short, concise Manan wording (tests cap summary length and point length).
- Manan labels/codes (e.g. `SE-1`) are internal labels, not NESA outcome codes. Never present them as official NESA codes.
- No authored question bank; questions are generated from student material or syllabus topics or imported by the learner.

---

## 5 · Syllabus parsing (optional, dark-ship allowed)

- Syllabus parsing is optional and may stay out of the release if it misses the accuracy bar.
- Bar: a human can correct a parse in under two minutes per course.
- Never trust a parser blindly; always show a review UI before saving.
- A failed parse keeps the original file and tells the user exactly what failed.
- Parsing is of the learner's own uploaded file for their own use; it does not license redistribution or shipping NESA content.

---

## 6 · Phase 4 NESA workstream (deferred last)

Starts only after core gates pass:

1. Research official NESA/NSW curriculum pages for every course identity and cohort in scope.
2. Expand and version the cohort matrix; verify implementation year, first HSC year, last HSC year, status and shared-document mapping from official sources.
3. Write Manan-authored summaries and content points; human review each; never copy NESA text.
4. Populate final `supabase/seed` from an explicit reviewed data file; validate counts, provenance (`source_url`, `checked_at`), unique slugs/ids, no shared-document leakage.
5. Update `CURRICULUM.md` and tests with final verified counts; record source URLs and review dates.

If Phase 4 slips, ship the core app with this interim v1 catalogue. Never invent NESA data and never block core delivery on curriculum expansion.
