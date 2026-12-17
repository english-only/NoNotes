---
description: Build or revise a NoNotes UI surface against the source-of-truth ladder
---

# Design: $ARGUMENTS

## Resolve the source of truth first — in this order

Use the first applicable layer and say which one you used. If it has no answer, fall to the
next; never blend two contradictory directions silently.

1. `app/globals.css` — tokens, radii, motion layers. Never overridden by a kit or MCP.
2. `docs/archive/generational-makeover/STYLE-TILE.md` + design sections of `PRD-V3.md`.
3. `docs/archive/generational-makeover/ADR-REGISTER.md`.
4. `docs/archive/generational-makeover/STATES-MATRIX.md` — required states for this surface.
5. Better Design MCP `get-ui-principle` / `get-ux-principle` — gap-filler only.
6. Better Design `get-review-rules`, `check-comprehension`, `inspect-spacing` — after the
   build, as verification.
7. Generic best practice — last resort; label it as a judgement call.

If two sources disagree, stop and report the conflict — do not pick silently.

## Build

- Compose from `components/ui/*` (base-ui, not Radix) and existing `components/layout/*`.
- Tokens only: no raw hex, no one-off radii or durations.
- Motion from `lib/motion.ts` + the CSS tokens; never `transition: all`; entrance ≥ 0.95
  scale; exits ~60% of entrance; reduced motion respected.
- Ship every state: loading, empty, error, disabled, offline/partial, success, focus.
  Keep the shell on inline failures; give every error a next action.

## Verify

- `npm run typecheck`, `npm run lint`, `npm run test`, `npm run test:e2e`.
- `npm run check:contrast` for token changes.
- Drive the real page at 390 px and 1440 px: states, focus order, keyboard path, reduced
  motion, console and network errors.
- Run Better Design review tools and fix critical/serious findings — but repo tokens and
  the style tile always win over tool suggestions.

## Report

Which source layer governed each decision, what changed, what you ran, and any remaining
visual or accessibility risk.
