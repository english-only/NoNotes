---
description: Run the NoNotes verification gate and report real output
---

# Verify: $ARGUMENTS

Run only the checks the change can affect, in this order, and paste the actual result of
each. Never report a check you did not run.

## Gate

| # | Command | Run when |
|---|---|---|
| 1 | `npm run typecheck` | always |
| 2 | `npm run lint` | always |
| 3 | `npm run test` | always |
| 4 | `npm run test:coverage` | `lib/**` or `app/**/_components/**` changed |
| 5 | `npm run test:e2e` | user-facing journey changed |
| 6 | `npm run build` | always |
| 7 | `npm run check:contrast` | tokens or theme changed |

## Pass conditions

- Typecheck and lint clean — no new warnings.
- All tests pass. Coverage stays above the ratchet: lines 55, functions 47, branches 47,
  statements 54. Never lower a threshold or add an ignore to go green.
- FSRS golden tests pass without snapshot edits.
- Build succeeds.
- E2E covers the changed journey; for visual/PWA work you have actually gone offline and
  checked 390 px + 1440 px, focus, reduced motion, empty and error states.

## Report format

```
typecheck   PASS|FAIL  <one-line evidence>
lint        PASS|FAIL  <one-line evidence>
test        PASS|FAIL  <n passed / n failed>
coverage    PASS|FAIL  <lines/functions/branches/statements>
e2e         PASS|FAIL|SKIPPED (why)
build       PASS|FAIL  <one-line evidence>
contrast    PASS|FAIL|SKIPPED (why)
```

Then: what failed and why, what you fixed, and what you could not verify. Do not commit or
push unless asked.
