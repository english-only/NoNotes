# Manan — repository and documentation map

This is the starting point for finding anything in the Manan repository.

## Documentation

| Path | What it contains |
| --- | --- |
| [`plans/manan-v2/SPEC.md`](plans/manan-v2/SPEC.md) | Approved Manan v2 product specification and build contract. |
| [`plans/manan-v2/SUMMARY.html`](plans/manan-v2/SUMMARY.html) | One-page visual review summary for v2 (Deep Indigo selected). |
| [`plans/manan-v2/README.md`](plans/manan-v2/README.md) | v2 document index and current status. |
| [`plans/manan-v2/BUILD-STATE.md`](plans/manan-v2/BUILD-STATE.md) | Build evidence, gate outputs, audits and open items. |
| [`plans/manan-v2/ARCHITECTURE.md`](plans/manan-v2/ARCHITECTURE.md) | Hosted architecture, routes, data flows, security and fallback mode. |
| [`plans/manan-v2/DATA_MODEL.md`](plans/manan-v2/DATA_MODEL.md) | Postgres schema, RLS policies, RPCs, storage and migration process. |
| [`plans/manan-v2/CURRICULUM.md`](plans/manan-v2/CURRICULUM.md) | Interim course catalogue, cohort resolver and deferred Phase 4 curriculum work. |
| [`plans/manan-v2/PLAN.md`](plans/manan-v2/PLAN.md) | Phased delivery plan and gates. |
| [`plans/manan-v2/DECISIONS.md`](plans/manan-v2/DECISIONS.md) | Decision log and open items. |
| [`plans/manan-v2/TEST_PLAN.md`](plans/manan-v2/TEST_PLAN.md) | Test layers, commands, budgets and evidence rules. |
| [`plans/manan-v2/PRIVACY.md`](plans/manan-v2/PRIVACY.md) | Privacy, children's privacy posture, retention and subprocessors. |
| [`plans/manan-v2/LANDING.md`](plans/manan-v2/LANDING.md) | Landing page structure, copy, motion, SEO/PWA and performance blueprint. |
| [`plans/manan-v1/`](plans/manan-v1/README.md) | Complete v1 planning package (historical reference). |
| [`research/manan-v2-evidence.md`](research/manan-v2-evidence.md) | Research dossier and sources behind the v2 SPEC. |
| [`research/manan-owner-brief.md`](research/manan-owner-brief.md) | Owner's original v2 product brief and improvement thoughts. |
| [`research/ai-provider-browser-direct.md`](research/ai-provider-browser-direct.md) | Browser-direct BYO-key provider design notes. |
| [`research/ai-provider-bff-design.md`](research/ai-provider-bff-design.md) | Historical BFF design for an AI provider. |
| [`research/planning-chat-2026-12-16.md`](research/planning-chat-2026-12-16.md) | Raw planning transcript kept for research traceability. |
| [`database/README.md`](database/README.md) | Index of runtime database code and data-model documents. |
| [`mockups/manan-v2/`](mockups/manan-v2/index.html) | Colour-scheme mockups; Deep Indigo selected as final, others kept for reference. |
| [`evidence/manan-v1/`](evidence/manan-v1/IMPLEMENTATION-STATUS.md) | v1 implementation status and screenshot evidence (history). |
| [`archive/`](archive/) | Historical NoNotes / generational-makeover material. Historical only — not current authority. |

The v1 PRD is generated from its parts. After editing `docs/plans/manan-v1/prd/*.md`, run:

```bash
npm run docs:prd
node scripts/docs/check-prd.mjs
```

## Code layout

Next.js owns the top-level `app/` tree; domain logic is grouped by feature in `lib/`.

```text
app/
  (marketing)/            public landing, pricing, subjects, legal, help + guides, install
  (auth)/, auth/          sign-in/up/reset/verify and PKCE/OTP callback
  (workspace)/            workspace shell and routes; route-local _components/
  api/                    AI gateway/tools/confirm, Stripe, account, uploads, extract-url, health
  offline/                offline fallback page
  fonts/                  self-hosted OFL font files
components/
  ui/                     base-ui + shadcn primitives
  layout/                 shell, sidebar, mobile navigation
  agent/                  persistent agent drawer, thread, composer, mark
  marketing/              landing sections, subject demos, motion links
  editor/                 note editor and image block
  search/                 command palette
  manan/                  Manan-specific shared UI (toast)
lib/
  ai/                     hosted gateway, models, server prompts, BYOK policy/client, legacy vault
  agent/                  tool allowlist, audit, confirmation tokens
  auth/                   Supabase adapters, validation, client helpers, demo mode
  billing/                plans, ledger, hosted ledger/store, Stripe events
  curriculum/             interim NSW HSC course catalogue and own-words topic trees
  db/manan/               Dexie database, repositories, seed, settings (local/demo mode)
  db/hosted/              Supabase clients and row types
  domain/                 topic state, coverage, exams
  exams/                  paper import, timing, marking, results
  fsrs/                   FSRS scheduler and golden tests
  insights/               13 metrics, loaders and detail model
  library/                notes, blocks, PDF/URL import, search
  plan/                   plan generation, fit, forecast, next action
  practice/               question generation, marking, sessions, calibration
  review/                 review queue, sessions, undo, sources
  security/               CSRF, IP, safe-fetch guards
  storage/                upload validation and magic-byte checks
  study/                  study timer rules
  tutor/                  tutor context, basic client prompts and threads
public/                   icons, images, screenshots, manifest and generated service worker
scripts/
  build/                  service-worker generation
  checks/                 contrast and font gates
  marking/                calibration runner
  docs/                   v1 PRD assembly and structural checks
  research/               provider CORS probe
  archive/overnight/      historical redesign capture/perf harness
supabase/                 migration, pgTAP RLS tests, config, seed
tests/
  e2e/                    Playwright journeys (v1 + v2 + production checks)
  fixtures/               versioned test fixtures
  marking/                24-question own-words calibration corpus
```

Unit and component tests live beside the code they test (`*.test.ts` / `*.test.tsx`). Scoped `AGENTS.md` files in `lib/db/`, `lib/ai/`, `app/(workspace)/` and `tests/` carry the rules for those areas.

## Current state

- v2 build is implemented in the working tree on `manan/v1`, integrated and gated; see [`plans/manan-v2/BUILD-STATE.md`](plans/manan-v2/BUILD-STATE.md) for evidence and open items.
- The tree remains uncommitted and undeployed. No commit, push, deployment or spend without explicit owner approval.
- Hosted services have no credentials in this environment; the app runs with an explicit local/demo fallback and hosted paths are covered by mocked tests only.
- Phase 4 (NESA research/expansion and optional landing video) has not started.
