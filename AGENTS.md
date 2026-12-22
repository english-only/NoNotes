# NoNotes — Project Instructions

NoNotes is a local-first study application: courses → decks → cards, FSRS scheduling,
PDF/URL ingestion, a Feynman-technique study mode, offline PWA support and AI-assisted
generation. User data lives in the browser (IndexedDB via Dexie). The only server route is
an SSRF-guarded URL-to-text proxy.

**Precedence.** This file beats the global OpenCode instructions for anything
project-specific. Global rules apply only where this file is silent. Where this file
conflicts with a skill, a harness template, or generic best practice, this file wins — say
so instead of silently following the other.

> **Next.js 16 has breaking changes.** Read `node_modules/next/dist/docs/` (or the
> installed `next` package's docs) before writing app code. The managed rule block at the
> end of this file is re-added by `next dev`; keep it.

## Current state — read this before planning

- Branch `gen-makeover-phase-5`; last commit `cff4cc4`.
- **The resume point is `docs/archive/generational-makeover/EXECUTION-STATE.md`.** Read it first
  and continue from there. Do not re-run completed work.
- The working tree is intentionally dirty: ~79 modified files, **1,163 deletions** (the
  stripped ECC harness directories), and untracked `docs/`, `scripts/`.
  Never `reset --hard`, `clean`, `restore`, `stash` or overwrite unrelated work. Do not
  stage files you did not change.
- Do not commit, push or deploy unless explicitly asked.

## Stack (verified against `node_modules`)

| Concern | Choice |
|---|---|
| Framework | Next.js **16.4.3**, App Router, React **19.2.8**, TypeScript strict |
| Styling | Tailwind CSS v4 (`@theme inline`), shadcn CLI, `base-nova` style |
| Primitives | `@base-ui/react` (not Radix), `class-variance-authority`, `clsx`, `tailwind-merge` |
| Icons | `lucide-react` |
| Motion | `framer-motion` v13; helpers in `src/lib/motion.ts`; CSS tokens in `src/app/globals.css` |
| Data | Dexie 4 / IndexedDB (`fake-indexeddb` in tests) |
| AI | `@google/genai` + OpenAI-compatible providers; user-supplied keys |
| Scheduling | `ts-fsrs` **5.4.1** (golden-pinned) |
| PDF | `pdfjs-dist` (worker-based extraction) |
| Validation | `zod` v4 |
| Tests | Vitest + Testing Library + jsdom; Playwright for E2E |
| PWA | Hand-written `public/sw.js`, `public/manifest.json` |

## Commands — use these exact ones

```bash
npm run dev            # Next dev server
npm run typecheck      # tsc --noEmit
npm run lint           # eslint over app, components, lib
npm run test           # vitest run
npm run test:coverage  # vitest + coverage ratchet (never lower thresholds)
npm run test:e2e       # Playwright
npm run build          # production build — must pass before "done"
npm run check:contrast # token contrast validation (scripts/checks/check-contrast.mjs)
```

**Package manager: npm only.** `yarn.lock` and `.yarnrc.yml` are legacy leftovers from the
upstream project; CI uses `npm ci`. Never introduce yarn/pnpm commands or lockfiles, and
never regenerate `package-lock.json` with another tool. Node `>=22 <23`.

## Scoped rules

These load with this file and are binding in their area. Read the heading of the one that
matches your change before you edit:

| Area | File |
|---|---|
| IndexedDB, schema, repositories, migrations | `src/lib/database/AGENTS.md` |
| Providers, generation, keys, budgets | `src/lib/ai/AGENTS.md` |
| Workspace UI, components, states, a11y | `src/app/(workspace)/AGENTS.md` |
| Vitest, Playwright, fixtures, golden data | `tests/AGENTS.md` |

## Architecture map

Everything application-owned lives under `src/`. Routes compose features; features own their
components, services and hooks.

| Path | Responsibility |
|---|---|
| `src/app/**` | Routes only: pages, layouts, route handlers, metadata. Route files stay thin |
| `src/app/(marketing)/` | Public pages: landing, pricing, subjects, help, install, legal |
| `src/app/(workspace)/**` | Authenticated shell + the nine areas |
| `src/app/api/**` | Route handlers (AI proxy, uploads, Stripe, account, health, URL extraction) |
| `src/features/<domain>/` | One folder per product capability: `auth`, `billing`, `courses`, `exams`, `insights`, `library`, `marketing`, `plan`, `practice`, `review`, `settings`, `study`, `today`, `tutor`, `welcome`, `account`, `agent`. Each holds `components/` and `services/` |
| `src/components/ui/` | Design-system primitives (Base UI + tokens, source-owned; no shadcn registry) |
| `src/components/layout/` | App shell, navigation rail, page frame |
| `src/components/shared/` | Cross-feature interface pieces (command palette) |
| `src/components/system/` | App-wide runtime registrations: Dexie init, service worker, theme sync, outbox |
| `src/lib/database/` | Dexie schema, client, repositories — all persistence goes through repositories |
| `src/lib/ai/` | Provider registry, generation, evaluation, budgets, key vault |
| `src/lib/auth/`, `src/lib/billing/`, `src/lib/storage/` | Session/CSRF helpers, plan facts and Stripe wiring, hosted asset signing |
| `src/lib/security/`, `src/lib/offline/`, `src/lib/fsrs/`, `src/lib/domain/` | Safe fetch and identity, outbox queueing, the frozen FSRS adapter, shared domain types |
| `src/utils/` | Pure helpers: `cn`, dates, ids, clock |
| `src/hooks/` | Cross-feature React hooks (study timer, AI key form state) |
| `src/styles/` | Stylesheets that are not route-scoped (`ui-variants.css`) |
| `tests/e2e/`, `tests/fixtures/`, `tests/marking/` | Playwright journeys, fixtures, golden marking data |
| `scripts/`, `supabase/`, `public/`, `docs/` | Build/maintenance scripts, migrations and functions, static assets, documentation |

Data flow: UI → repository → Dexie. AI generation runs from the client against
user-supplied keys; the server never sees them. Keep it that way.

## Hard invariants (non-negotiable)

1. **Never write rows in a loop.** One IndexedDB transaction per row is pathological:
   1,000 chunks measured **4,067 ms** per-row vs **76 ms** with a single `bulkAdd` (53×).
   Use `createChunks`, `bulkAdd`/`bulkPut` inside one `db.transaction`. Loop per-row only
   when each row needs its own read-validate-write cycle.
2. **Parallelise independent I/O with bounded concurrency.** Use a worker pool (8 workers
   is the measured-safe value for `pdf.js`) writing into a preallocated array so output
   order is preserved.
3. **Long operations must report progress.** Anything over ~1 s (extraction, chunking,
   generation) must surface progress via callback → state → visible status/bar. Silence
   reads as a hang; this is the most-reported UX bug on the project.
4. **Measure before and after.** No optimisation without a baseline, a variant table and a
   correctness gate (tests + output equivalence). Record the winning measurement next to
   the code.
5. **Server state is not trusted.** Validate every request body with `zod`; never trust
   client-supplied IDs, roles, prices or URLs.
6. **Keys stay client-side and out of bundles.** No `NEXT_PUBLIC_*` secrets. The API route
   never receives provider keys.
7. **Service worker:** bump `CACHE_NAME` whenever shell/identity assets change; never cache
   private API responses; verify offline behaviour by actually going offline.
8. **Multi-row invariants use one transaction.** Deleting a course must cascade to decks,
   cards and reviews (`src/lib/database/manan/repositories.cascades.test.ts`).
9. **Migrations keep user data.** Add a Dexie version + migration test; never destroy or
   silently drop a table/field.
10. **One writer per file.** Do not fan out parallel edits across the same module.

## Design — source-of-truth ladder

When sources disagree, use the **first applicable** one and say which you used. If the
first has no answer, fall to the next; never blend two contradictory directions silently.

1. **`src/app/globals.css`** — shipped semantic tokens, radii, motion layers. Non-negotiable
   and never overridden by a design tool or kit.
2. **`docs/archive/generational-makeover/STYLE-TILE.md`** and the design sections of
   `docs/archive/generational-makeover/PRD-V3.md` — direction, accent, light/dark, glass material.
3. **`docs/archive/generational-makeover/ADR-REGISTER.md`** — structural/UX decisions
   (ADR-07 service worker, ADR-08 route shells, ADR-12 search).
4. **`docs/archive/generational-makeover/STATES-MATRIX.md`** — required states per surface.
5. **Better Design MCP** (`get-ui-principle`, `get-ux-principle`) — only to fill gaps the
   repo docs do not cover. Never let it replace layers 1–4 or import a generic kit.
6. **Better Design review tools** (`get-review-rules`, `check-comprehension`,
   `inspect-spacing`) — verification only, after the build. Always safe to run.
7. **Generic best practice** — last resort. Label it as a judgement call, not a project
   rule.

`~/.agents/skills/nonotes-product-design/SKILL.md` is referenced by `STYLE-TILE.md` but is
**absent** from this machine. Do not invent its contents; treat layer 2 as the record.

## Motion

- Token sources: existing `--motion-instant/micro/short/medium/slow`,
  `--motion-ease-out/-in-out/-in`, plus the registry `--ease-out-quart`, `--ease-out-expo`,
  `--ease-in-out`, `--ease-spring`, `--duration-press/hover/popover/modal/page`.
- Reuse tokens; never hardcode a one-off cubic-bezier or duration.
- Never `transition: all` — name the properties.
- Entrances use `--ease-out-quart` / `--motion-ease-out`; exits run at ~60% of entrance
  duration; never start an entrance at scale 0 (start ≥ 0.95).
- Extend `src/lib/motion.ts` (`INSTANT`, `MICRO`, `SHORT`, `MEDIUM`, `SLOW`, `EXIT`, `fadeUp`,
  `fade`, `scaleFade`, `slideRight`, `slideUp`, `pageTransition`); do not inline variants.
- Keep the global reduced-motion media query intact. No GSAP or second animation library.

## Testing contract

- Coverage ratchet in `vitest.config.ts` over `src/lib/**`, `src/features/**`, `src/components/**`:
  **lines 55, functions 47, branches 47, statements 54**. Never lower a threshold; raise
  it with coverage.
- Repository tests use `fake-indexeddb`; never touch real browser storage.
- FSRS golden outputs are pinned to `ts-fsrs` 5.4.1 — do not update snapshots to make a
  change pass. Change the scheduler only with a deliberate, reviewed decision.
- Every bug fix gets a regression test. Every new critical journey gets a Playwright spec.
- For visual/motion work, drive the real page at 360 px and desktop, including
  reduced-motion, focus, empty and error states; read console and network errors.
- If a check cannot run, say so and give the exact command to run it.

## Definition of done

Run, in order, whatever the change touches — and report the real output:

1. `npm run typecheck`
2. `npm run lint`
3. `npm run test` (plus `npm run test:coverage` for `src/lib/**` or `src/features/**`)
4. `npm run test:e2e` for user-facing journeys
5. `npm run build` (and `npm run check:contrast` for token changes)

Never claim a check passed without running it. "Should work" is not evidence.

## Where the truth lives

| Question | File |
|---|---|
| What are we building, and why? | `docs/archive/generational-makeover/PRD-V3.md` (v1/v2 are history) |
| Where are we right now? | `docs/archive/generational-makeover/EXECUTION-STATE.md` |
| What did we decide, and why? | `docs/archive/generational-makeover/ADR-REGISTER.md` |
| What states must exist? | `docs/archive/generational-makeover/STATES-MATRIX.md` |
| Which findings are open? | `docs/archive/generational-makeover/AUDIT-REGISTER.md` |
| What is proven? | `docs/archive/generational-makeover/M1-EVIDENCE.md`, `COVERAGE-LEDGER.md` |
| What does it look like? | `docs/archive/generational-makeover/STYLE-TILE.md`, `src/app/globals.css` |
| How is the look judged? | `scripts/checks/check-contrast.mjs`, `npm run check:contrast` |
| AI provider design | `docs/research/ai-provider-browser-direct.md`, `docs/research/` |

## Scope discipline

- Do not add harness/agent files (`agents/`, `skills/`, `.claude/skills/`) to this repo.
  Workflow comes from the global Superpowers setup.
- Do not add a dependency when an installed one already solves the problem; check the
  current docs and installed version first.
- Do not refactor beyond the request. If a task reveals an unrelated defect, report it —
  do not fix it in the same diff.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->
