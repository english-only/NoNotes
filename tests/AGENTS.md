# `tests/` — test rules

## Layout

- Unit/component tests are colocated: `src/**/*.test.ts`, `src/**/*.test.tsx`.
  This directory holds Playwright E2E (`e2e/*.spec.ts`) and shared fixtures.
- Do not create a parallel unit-test tree here.

## Unit and component tests

- Vitest + Testing Library + jsdom. Setup: `vitest.setup.ts`, `vitest.dom-setup.ts`.
- IndexedDB tests use `fake-indexeddb`; reset state per test.
- Query by role/label/text, not by test id, unless there is no accessible query.
- Coverage ratchet (`vitest.config.ts`): lines 55, functions 47, branches 47, statements
  54 over `src/lib/**`, `src/features/**`, `src/components/**`. **Never lower a threshold** and never add a
  coverage ignore to get green.

## E2E

- Playwright configs: `playwright.config.ts` (dev) and `playwright.prod.config.ts`
  (production smoke). Run `npm run test:e2e` before claiming a user-facing change is done.
- Each spec owns a journey, not a component. New critical journey → new spec.
- Assert on user-visible truth (text, role, URL), not implementation details.
- For visual/motion changes also verify at 390 px and 1440 px, with reduced motion, focus
  and empty/error states.
- Never weaken or skip an assertion to pass. Fix the cause or report the failure.

## Fixtures

- `tests/fixtures/` holds versioned data (e.g. `m1/v1-export.json`). Treat fixtures as
  contracts: changing one requires a migration note and a test that proves the old format
  still imports.
- No real user content, keys or PII in fixtures.

## Golden data

- FSRS golden outputs are pinned to `ts-fsrs` 5.4.1. A snapshot change is a product
  decision, not a test fix — require an explicit reason and reviewer approval.
