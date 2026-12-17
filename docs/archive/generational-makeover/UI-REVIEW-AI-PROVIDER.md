# Settings / AI Provider — UI review

**Date:** 2026-10-24  
**Surface:** `/settings`, primary work surface for provider configuration, data
portability, storage and privacy.  
**Type:** app screen, repair + redesign of the existing Settings layout.

## Design source precedence

Used the project ladder first: `app/globals.css` semantic tokens, the existing
Settings visual language, `STYLE-TILE`/PRD direction, then the
`design-taste-frontend` app-screen rules for measurement and critique. The
governed ambient wash (`.app-backdrop`) was kept: the project design record
explicitly retains it, so the taste-skill gradient FAIL was allowed as a
documented project override rather than silently changing the brand.

## What changed

- **Page identity:** replaced the marketing-style eyebrow and 36px headline
  (“Workspace controls / Your workspace, your defaults.”) with an app-scale
  `Settings` h1 at 24px mobile / 30px desktop and a short supporting line.
- **Layout:** moved from one narrow 768px column to a 1440-aware two-column
  settings canvas: AI Provider is the main panel; Export, Import, Storage,
  Danger Zone and Privacy form a quiet right rail. Cards in the rail lost
  redundant card chrome. No card row is stretched or ragged.
- **First paint:** the AI panel no longer renders a 21rem skeleton while the
  encrypted vault opens. It renders the stable default form immediately with
  `aria-busy` until the vault resolves, eliminating the blank first screen.
- **Copy:** removed the duplicate “No active provider” sentence; shortened
  provider, model, export, import, storage, danger and privacy copy. The Privacy
  panel now correctly says keys are encrypted in the browser and stored in
  IndexedDB, not localStorage.
- **Placeholder:** replaced `example.com` with a real provider-shaped placeholder.
- **Storage:** counts use two columns in the side rail so “Feynman attempts” no
  longer wraps awkwardly.
- **Static sections:** removed hover-background affordances from cards that are
  not clickable.

## Evidence

- `design-taste-frontend` app lint: **0 FAIL, 0 WARN**.
- App inspector at **1440 / 768 / 390**: **0 FAIL, 0 WARN** with the ambient
  gradient allowed by the project design record.
- Desktop screenshot: `docs/archive/taste-skill/inspect/desktop-fold.jpg`.
- Mobile screenshot: `docs/archive/taste-skill/inspect/mobile-fold.jpg`.
- Better Design `check-comprehension` on the AI Provider panel: **pass**,
  42 words, 14 seconds, no findings after trimming copy.
- Better Design `inspect-spacing`: **not completed** — the account hit the
  Better Design free-query quota (`AGENT_QUOTA_EXHAUSTED`) before the rendered
  states could be submitted. Do not claim spacing was measured by that tool.
  The taste-skill inspector did measure the same page at 1440/768/390.

## Limits

- The full Settings page is intentionally multi-area; a whole-page
  comprehension pass would still exceed a single-task 60-word target. The AI
  Provider panel, the redesigned surface, passes.
- Better Design spacing remains unverified by that tool due to quota; the
  local taste-skill measurements are the available rendered evidence.
- The ambient gradient is a deliberate project-brand override, not an
  oversight.
