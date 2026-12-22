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
| [`research/manan-v2-evidence.md`](research/manan-v2-evidence.md) | Research dossier and sources behind the v2 SPEC. |
| [`research/manan-owner-brief.md`](research/manan-owner-brief.md) | Owner's original v2 product brief and improvement thoughts. |
| [`research/ai-provider-browser-direct.md`](research/ai-provider-browser-direct.md) | Browser-direct BYO-key provider design notes. |
| [`research/ai-provider-bff-design.md`](research/ai-provider-bff-design.md) | Historical BFF design for an AI provider. |
| [`research/planning-chat-2026-12-16.md`](research/planning-chat-2026-12-16.md) | Raw planning transcript kept for research traceability. |
| [`database/README.md`](database/README.md) | Index of runtime database code and data-model documents. |
| [`mockups/manan-v2/`](mockups/manan-v2/index.html) | Colour-scheme mockups; Deep Indigo selected as final, others kept for reference. |
| [`evidence/manan-v1/`](evidence/manan-v1/IMPLEMENTATION-STATUS.md) | v1 implementation status and screenshot evidence (history). |
| [`archive/`](archive/) | Historical NoNotes / generational-makeover material. Historical only — not current authority. |

The v1 planning package was removed on 19 Dec 2026. `docs/plans/manan-v2/` is the only
planning authority; `docs/evidence/manan-v1/` keeps the v1 implementation screenshots.

## Code layout

All application source lives under `src/`. Routes stay thin and compose features; each
product capability owns its components and services beside each other.

```text
src/app/                  routes only: pages, layouts, handlers, metadata
  (marketing)/            public landing, pricing, subjects, legal, help + guides, install
  (auth)/, auth/          sign-in/up/reset/verify and PKCE/OTP callback
  (workspace)/            workspace shell and the nine areas
  api/                    AI gateway/tools/confirm, Stripe, account, uploads, extract-url, health
  offline/                offline fallback page
  fonts/                  self-hosted OFL font files
src/features/<domain>/    account agent auth billing courses exams insights library
                          marketing plan practice review settings study today tutor welcome
  components/             UI for that capability
  services/               domain logic, loaders, stores, schemas for that capability
src/components/
  ui/                     Base UI primitives + tokens (source-owned, no registry)
  layout/                 shell, rail, mobile navigation, page frame
  shared/                 cross-feature UI (command palette)
  system/                 Dexie init, service worker registration, theme sync, offline outbox
src/lib/                  infrastructure, never React
  ai/                     hosted gateway, models, server prompts, BYOK policy/client
  auth/                   Supabase adapters, validation, client helpers, demo mode
  billing/                plans, ledger, hosted ledger/store, Stripe events
  database/               Dexie schema + repositories (manan/), hosted clients (hosted/)
  domain/                 shared topic state and coverage types
  fsrs/                   FSRS scheduler and golden tests
  offline/                durable outbox and review replay
  security/               CSRF, IP, safe-fetch guards
  storage/                upload validation, magic-byte checks, browser blobs
src/hooks/                cross-feature React hooks
src/utils/                cn, dates, ids, clock
src/styles/               ui-variants.css (Base UI state variants)
src/proxy.ts              proxy/middleware entry
public/                   icons, images, screenshots, manifest and generated service worker
scripts/
  build/                  service-worker generation
  checks/                 contrast, font, pgTAP and Docker harnesses
  marking/                calibration runner
  research/               provider CORS probe
  archive/overnight/      historical redesign capture/perf harness
supabase/                 migrations, pgTAP RLS tests, config, seed
tests/
  e2e/                    Playwright journeys (v1 + v2 + production checks)
  fixtures/               versioned test fixtures
  marking/                24-question own-words calibration corpus
```

Unit and component tests live beside the code they test (`*.test.ts` / `*.test.tsx`). Scoped
`AGENTS.md` files in `src/lib/database/`, `src/lib/ai/`, `src/app/(workspace)/` and `tests/` carry
the rules for those areas.

## Current state

- v2 build is implemented in the working tree on `manan/v1`, integrated and gated; see [`plans/manan-v2/BUILD-STATE.md`](plans/manan-v2/BUILD-STATE.md) for evidence and open items.
- The tree remains uncommitted and undeployed. No commit, push, deployment or spend without explicit owner approval.
- Hosted services have no credentials in this environment; the app runs with an explicit local/demo fallback and hosted paths are covered by mocked tests only.
- Phase 4 (NESA research/expansion and optional landing video) has not started.
