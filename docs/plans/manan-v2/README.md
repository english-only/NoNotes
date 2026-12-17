# Manan v2 — documentation set

This folder holds the approved v2 planning package and the build record.

- **Status:** SPEC approved 17 December 2026; v2 build complete pending owner review and hosted credential checks. Nothing committed, pushed or deployed.
- **Owner:** Raghav.
- **Agent lead:** DeepSeek V4.1 Flash Fast.
- **Date:** 17 December 2026.

## What to read

1. `SPEC.md` — the full v2 product specification and build contract.
2. `SUMMARY.html` — a compact visual summary for review.
3. `BUILD-STATE.md` — real command output, QA/security/performance outcomes and remaining open items.
4. `ARCHITECTURE.md`, `DATA_MODEL.md`, `CURRICULUM.md`, `PLAN.md`, `DECISIONS.md`, `TEST_PLAN.md`, `PRIVACY.md`, `LANDING.md` — implementation and verification reference.
5. [`../../research/manan-v2-evidence.md`](../../research/manan-v2-evidence.md) — the research and sources behind the SPEC.

## What is in the build

- Public marketing site, auth surfaces and demo-mode fallback.
- Workspace: Today, Courses, Library, Review, Practice, Exams, Agent, Plan, Insights, Settings, Billing, Account, Welcome.
- Hosted foundation: Supabase SQL migration with RLS, auth adapters, durable credit ledger RPCs, Stripe Checkout/Portal/webhook validation, signed uploads with magic-byte checks, AI gateway with DeepSeek V4.1 Flash + Particle-1, allowlisted agent tools with audit and confirmations.
- Deep Indigo light-only design, PWA manifest shortcuts/screenshots, public-only service worker caching, help guides, legal drafts.
- 24-question marking calibration harness, unit/component tests, Chromium + Firefox E2E, production E2E.

## What is deliberately not here yet

- No hosted Supabase/Stripe/AI project or live credentials were used; hosted paths are mocked/injected in tests.
- No production deployment, commit or spend.
- No full hosted workspace repository cutover or offline review outbox yet (local demo still uses Dexie).
- No NESA syllabus research/expansion, final curriculum seed/import or Remotion landing video (Phase 4, last).
- No lawyer-approved legal documents, live marking calibration result, pgTAP run (`supabase test db`), WebKit run (host libs missing), real device/assistive-technology test, or field performance data.

See `BUILD-STATE.md` for exact evidence and open items.
