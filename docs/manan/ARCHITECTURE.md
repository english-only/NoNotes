# Manan — Architecture

Status: **design only, nothing built**

This document says how Manan is put together. It assumes `SPEC.md` and
`DECISIONS.md`. It describes the target; the current repository is still
NoNotes and does not match it yet.

---

## 1. Shape

Manan is a **browser application with a local database and no application
server**. Next.js builds and serves the shell. All learner data lives in
IndexedDB. Model calls go from the browser to the provider, with the learner's
key.

```
┌─────────────────────────────────────────────────────────────┐
│ Browser                                                     │
│                                                             │
│  Next.js App Router shell  ──►  React views (9 areas)        │
│         │                          │                        │
│         │                          ▼                        │
│         │                    lib/domain (pure logic)        │
│         │                          │                        │
│         │                          ▼                        │
│         │                    Dexie ──► IndexedDB "manan"    │
│         │                          │                        │
│         │                          ▼                        │
│         │                    lib/ai ──► provider (fetch)    │
│         │                                               │   │
│         └── service worker: app shell, offline           │   │
└─────────────────────────────────────────────────────────────┘
```

- [1.1] No route handler in 1.0 reads or writes learner data. There is no
  `/api` surface for data.
- [1.2] The only network destinations are the provider endpoint chosen by the
  learner, and the static assets of the app itself.
- [1.3] `file://` is not supported: a service worker needs `https` or
  `localhost`, and WebCrypto is missing on `file://`.

## 2. Stack

| Layer | Choice | Version | Note |
| --- | --- | --- | --- |
| Framework | Next.js, App Router | 16.4.3 installed | Keep the App Router. No migration to Vite or React Router. |
| UI runtime | React | 19.2.8 | As installed. |
| Language | TypeScript | 5.x | `strict` on. |
| Styling | Tailwind CSS 4 + token layer in `app/globals.css` | 4.x | Tokens are the contract; utilities are the implementation. |
| Components | Base UI primitives, CVA, `clsx`, `tailwind-merge` | as installed | Already in the repository. |
| Database | Dexie | 4.4.5 | Database `manan`. |
| Scheduling | ts-fsrs | 5.4.1 | Fixed parameters, injected clock. |
| Validation | Zod | 4.6.7 | Every stored blob and every model response is parsed. |
| Maths | KaTeX | to add in R-3 | Rendered, never raw HTML from a model. |
| Editor | Tiptap | to add in R-3 | Blocks, images, maths node. |
| ZIP | fflate | to add in R-3 | Paper-import archives, export bundles. |
| Charts | none | — | Hand-built SVG. |
| Tests | Vitest, Testing Library, Playwright | as installed | `fake-indexeddb` for database tests. |

Rule: a new dependency needs a decision entry, a licence check, and a reason in
`DECISIONS.md`. Version pinning is by lockfile, not by freezing the stack.

## 3. Routes

| Route | Area | Key data |
| --- | --- | --- |
| `/` | Today | goal, today's blocks, current topic |
| `/courses` | Courses | courses, syllabus versions |
| `/courses/[courseId]` | Courses | topics, coverage, syllabus tree |
| `/library` | Library | sources, papers, notes |
| `/library/[sourceId]` | Library | source text, chunks, linked notes |
| `/practice` | Practice | filters, sessions |
| `/practice/[sessionId]` | Practice | questions, answers |
| `/exams` | Exams | papers, attempts, countdowns |
| `/exams/[attemptId]` | Exams | attempt, timer, result |
| `/tutor` | Tutor | threads |
| `/tutor/[threadId]` | Tutor | messages, mode |
| `/plan` | Plan | exams, fit, grid, forecast |
| `/insights` | Insights | 13 metrics |
| `/settings` | Settings | theme, type, goal, key, data |
| `/review` | Flow | queue, current card, rating |

- [3.1] Filter state lives in the query string (`?course=…&topic=…&marks=…`), so
  a reload restores the filter.
- [3.2] Every route has `loading.tsx`, an empty state, and an error boundary
  that offers retry and "back to Today".
- [3.3] Detail routes load by id from IndexedDB. A missing id is an honest
  "not found", not a redirect.

## 4. Module layout

Target layout. Only the folders marked *existing* are present today.

```
app/
  globals.css                 existing — becomes the Manan token layer
  layout.tsx                  existing — fonts, metadata, theme bootstrap
  (app)/
    layout.tsx                rail + mobile bar
    page.tsx                  Today
    courses/…  library/…  practice/…  exams/…
    tutor/…    plan/…      insights/…  settings/…
  review/page.tsx             full-height flow, outside the rail
components/
  shell/                      rail, mobile bar, page frame, command palette
  today/                      session proposal, next action, blocks
  library/                    source list, note editor, image handling
  practice/                   question, answer editor, mark panel
  exams/                      timer, paper view, result
  tutor/                      thread, mode switch, citations
  plan/                       countdown, fit, week grid, forecast
  insights/                   metric cards, SVG charts, data table fallback
  ui/                         primitives, existing
lib/
  db/                         existing — becomes schema.ts + repositories
  scheduler/                  existing — becomes a thin ts-fsrs adapter
  domain/                     pure rules: coverage, completion, error kinds
  metrics/                    13 pure metric functions
  ai/                         client, prompts, response schemas
  import/                     pdf, zip, html, syllabus
  time/                       study timer, clock clamp
  theme.ts                    existing — Manan key, light default
styles/fonts/                 WOFF2 + OFL licence files
tests/
  marking/                    24 calibration questions
  unit/  components/  e2e/
```

Rules:

- [4.1] `lib/domain` and `lib/metrics` are pure. No Dexie, no `fetch`, no
  `Date.now()`; time is an argument.
- [4.2] Components do not import Dexie. They call repository functions from
  `lib/db`.
- [4.3] A repository returns a plain object, not a Dexie collection, so a later
  sync can change the storage without touching views.
- [4.4] No barrel files in `lib/`; explicit imports keep the bundle honest.

## 5. Data flow

**Read.** A view subscribes to a query through Dexie's own `liveQuery`, wrapped
in a small hook built on `useSyncExternalStore`. No new dependency is needed.
The hook returns `{ status, data, error }`; `status` is `loading`, `ready`, or
`error`, so an empty list and a failed read cannot look the same.

**Write.** A view calls a repository action. The action validates input with
Zod, writes inside one Dexie transaction, and touches `updatedAt`. If it needs
several tables (for example a course plus its topics), it is one transaction so
a crash cannot leave half a course.

**Schedule.** A rating is one transaction: read the card, call the scheduler
with the injected clock, write the new `FsrsState` and a `ReviewLog`. If the log
write fails, the transaction rolls back; the card must never move without a log.

**Derive.** Insights, revision coverage, syllabus completion and the 14-day
forecast are functions of stored records. Nothing is cached that cannot be
recomputed; no counter is incremented by a view.

- [5.1] No optimistic update is used for data that a later read will contradict.
- [5.2] Every list has a stable sort: explicit `order` field, then `createdAt`,
  then `id`. IndexedDB does not promise order.

## 6. Theme and type

- [6.1] Tokens live in `app/globals.css`. `:root` is light; `.dark` overrides.
  This matches how `scripts/check-contrast.mjs` parses the file (see D-02).
- [6.2] The theme bootstrap script in `lib/theme.ts` runs in `<head>` before
  paint. It stays a string, and it reads the `manan-theme` key. It must stay in
  step with the module functions; a mismatch is a flash of the wrong theme.
- [6.3] `document.documentElement` carries `data-theme="light|dark"` and the
  `dark` class, and `color-scheme` is set, so native controls follow.
- [6.4] `viewport.themeColor` and the web manifest `theme_color` both use the
  paper value in light and the ink value in dark, and are checked by the
  contrast script's identity section.
- [6.5] Fonts are self-hosted WOFF2 loaded with `next/font/local` and exposed as
  `--font-fraunces`, `--font-public-sans`, `--font-mono`, `--font-devanagari`.
  The token layer maps them to `--font-display`, `--font-ui`, `--font-numeral`,
  `--font-wordmark`.
- [6.6] The Devanagari face is subset to the wordmark and does not load on
  routes without the wordmark; `preload` is off for it.
- [6.7] Numbers use `font-variant-numeric: tabular-nums slashed-zero`.

## 7. The AI boundary

```
lib/ai/
  client.ts        one interface: complete(request) -> response
  key.ts           memory store, optional encrypted store, forget
  prompts/         marking, generation, tutor-grounded, tutor-socratic
  schemas.ts       Zod schemas for each structured response
  errors.ts        typed failures: no-key, refused, rate-limited, network, bad-json
```

- [7.1] One interface, `AiClient`. 1.0 implements `DirectProviderClient`; 1.1
  adds a `CreditProxyClient` behind the same interface.
- [7.2] The key is read from the in-memory store at call time. No module-level
  copy, no `window` global, no React context value that could be serialised.
- [7.3] Structured responses are requested as JSON and parsed with Zod. A parse
  failure is a first-class error; the raw text is kept for the retry screen, and
  the learner's answer is never lost.
- [7.4] Marking responses carry `isEstimate: true` in the record and a visible
  label in the interface. The schema requires a quoted span from the answer, or
  the response is rejected.
- [7.5] Prompt context is assembled per request from: the course's own notes and
  sources, the question, the criteria, and the answer. Nothing else. The
  assembly is one function so it can be tested for leakage.
- [7.6] No retry storm: at most two attempts, with backoff, then a typed error
  and the manual path.
- [7.7] Nothing about the key or the prompt is logged. Development logging is
  behind an explicit flag that prints lengths, not content.

## 8. Import pipeline

**PDF** → `pdfjs-dist` in a worker → text per page → normalized text → chunks
with page anchors. A page that yields no text is flagged as scanned, not
silently emptied.

**ZIP** → `fflate` → file list → each PDF through the same path. A bad entry
fails alone; the rest import.

**Syllabus** → the learner's own file → text → structure extraction → a
**review screen** where the learner confirms modules and content points before
anything is stored. Nothing is auto-committed.

**Images** → canvas downscale to 1600 px long edge, WebP where supported,
stored as a Blob with width, height and byte size.

- [8.1] All parsing is on device. No file is uploaded.
- [8.2] An import is a transaction per item, so one failure does not roll back
  the batch.
- [8.3] Imported HTML is sanitised before storage; only an allow-list of tags
  survives.
- [8.4] A content hash is stored for duplicate *detection* only. 1.0 does not
  merge duplicates.

## 9. Offline

- [9.1] `scripts/build-sw.mjs` precaches the app shell, fonts and static assets
  after `next build`. It never caches a provider response.
- [9.2] A new service worker waits; the app shows "Update ready — reload" and
  does not force a reload mid-answer.
- [9.3] A route that needs the network (Tutor, marking, generation) checks
  `navigator.onLine` and the key first, and offers the offline path in one tap.
- [9.4] The database survives a deploy. Dexie schema changes are additive and
  versioned; no version deletes a table in 1.0.

## 10. Export and restore

One JSON file plus a ZIP of blobs, produced with `fflate`:

```
manifest.json        app version, schema version, exportedAt, counts, checksums
tables/*.jsonl       one record per line, stable key order
blobs/<id>.<ext>     note images, imported files, page renders
```

- [10.1] Restore validates the manifest and every record with Zod before it
  writes anything. A bad file changes nothing.
- [10.2] Restore into a non-empty database requires an explicit choice: merge
  or replace. Merge wins on `updatedAt`.
- [10.3] The export contains no key material and no raw model responses unless
  the learner ticks "include AI transcripts".
- [10.4] A round trip (export, wipe, restore) must produce identical records
  apart from `updatedAt` on restored rows. This is an automated test.

## 11. Performance and size

- [11.1] First load JS for `/` under 200 KB gzipped. AI, editor, KaTeX and PDF
  code are split and loaded on the route that needs them.
- [11.2] PDF parsing runs in a worker and never blocks typing.
- [11.3] A 5,000-card database opens and renders Today in under 300 ms on a
  2020 laptop. If it does not, the metric is the bug.
- [11.4] Images are the only large blobs. A source file over 25 MB is refused
  with a reason, not silently truncated.

## 12. Security and privacy

- [12.1] No analytics, no telemetry, no error reporting service, no third-party
  script in 1.0.
- [12.2] A CSP that allows only self, the provider endpoint, and `data:` for
  images. `unsafe-inline` is avoided; the theme bootstrap uses a nonce, as the
  current layout already does.
- [12.3] No learner text in a URL, a log, or a `title` attribute built from raw
  input.
- [12.4] Every destructive action is confirmed by typing a word, and offers
  export first.
- [12.5] The app works with storage disabled, degraded: it says so and does not
  pretend to save.

## 13. Accessibility

- [13.1] Landmarks: one `main`, one `nav`, labelled. The rail is a list of
  links, not buttons.
- [13.2] Focus order follows the visual order; the split panes are reachable by
  keyboard; the review flow traps focus by design and releases it on exit.
- [13.3] Live regions announce timer changes at most once per minute, marks
  after marking, and save state on debounce end.
- [13.4] Every SVG chart has a text summary and a data table, reachable without
  a pointer.
- [13.5] Contrast is gated by script, not by review. Reduced motion removes all
  transitions over 1 frame.

## 14. What does not change

- The App Router stays.
- Tailwind 4 stays.
- Dexie, Zod, Vitest, Playwright, ESLint stay.
- `scripts/check-contrast.mjs` stays and is extended, not replaced.
- The `postbuild` service-worker step stays.
- Branch and history stay; no rewrite, no force push.
