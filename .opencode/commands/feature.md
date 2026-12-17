---
description: Plan and implement a NoNotes feature end-to-end
---

# Feature: $ARGUMENTS

Work in this order. Do not skip step 1 or 2.

## 1. Ground yourself

- Read `docs/archive/generational-makeover/EXECUTION-STATE.md` — continue from the resume point,
  do not redo completed work.
- Read the part of `docs/archive/generational-makeover/PRD-V3.md` that covers this feature, and any
  relevant decision in `ADR-REGISTER.md`.
- Read the files you will change and the tests that already cover them. Identify the
  closest existing pattern and reuse it.

## 2. State the contract before coding

Report, briefly:

- Requirement in one paragraph, and the user-visible acceptance criteria.
- Files/modules to touch, and the modules you will **not** touch.
- Data changes: Dexie version, migration, cascade, export/import impact (or "none").
- States: loading, empty, error, disabled, offline/partial, success.
- Out of scope.

If the requirement is ambiguous or conflicts with the PRD, stop and ask — do not invent
scope.

## 3. Implement

- Smallest coherent change. One writer per file; no drive-by refactors.
- Preserve the hard invariants in `AGENTS.md` (bulk writes, bounded concurrency, progress,
  zod validation, key handling, service-worker cache name).
- Follow the scoped rules: `lib/db/AGENTS.md`, `lib/ai/AGENTS.md`,
  `app/(workspace)/AGENTS.md`, `tests/AGENTS.md`.

## 4. Prove it

- Add unit/component tests for logic and states; add an E2E spec for a new critical
  journey.
- Run the gate for what you touched: `npm run typecheck`, `npm run lint`, `npm run test`,
  `npm run test:coverage` (lib/_components), `npm run test:e2e` (journeys),
  `npm run build`.
- Report real command output. If a check could not run, say why and give the command.

## 5. Report

Changed files and why; what you ran and what it returned; risks and anything you could not
verify. Do not commit or push unless asked.
