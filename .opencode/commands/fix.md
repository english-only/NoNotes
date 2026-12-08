---
description: Diagnose and fix a bug with a regression test
---

# Fix: $ARGUMENTS

## 1. Reproduce before changing anything

- State the observed behaviour, the expected behaviour, and the smallest reproduction.
- Find it first: run the failing test, the affected Playwright spec, or a focused manual
  path. If you cannot reproduce it, say so and gather evidence instead of guessing.
- Check whether the bug is already covered by a spec and why the spec missed it.

## 2. Locate the cause

- Trace the real path: component → repository → Dexie, or component → provider → API.
- Name the root cause in one sentence. A fix you cannot explain is not a fix.
- Check the invariants in `AGENTS.md` and the scoped `AGENTS.md` for the area — most data
  bugs here are per-row writes, missing transactions, stale cache names, or unvalidated
  model output.

## 3. Fix

- Write the failing regression test **first** (Vitest; Playwright for a user journey).
- Make the minimal change that turns it green.
- Do not weaken assertions, skip tests, add coverage ignores, or catch-and-swallow errors.

## 4. Verify

Run and report: `npm run typecheck`, `npm run lint`, `npm run test`, plus
`npm run test:coverage` if `lib/**` or `_components/**` changed, plus `npm run test:e2e`
for the affected journey. For visual or PWA changes, verify in a real browser and actually
go offline.

## 5. Report

Root cause, files changed, the test that now guards it, what you ran, and what remains
unverified. Do not commit or push unless asked.
