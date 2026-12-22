# `src/app/(workspace)` — application UI rules

Scope: the authenticated shell, routes and route-local `_components`.

## Boundaries

- This layout is a **client** tree (`"use client"`). All user data comes from IndexedDB
  through `src/lib/db/repositories`; there is no server-side user data. Do not add server-only
  imports, secrets or `fetch`-to-internal-API patterns here.
- The only legitimate server call from this tree is `/api/extract-url` (text extraction).
- Route files stay thin: they compose route-local `_components`. Business logic belongs in
  `src/lib/`; a component that needs it should import it, not reimplement it.

## Components

- Use `src/components/ui/*` primitives. They are **base-ui**, not Radix — do not copy Radix
  recipes or add Radix packages.
- Variants go through `class-variance-authority`; conditional classes through `cn()`.
  Do not concatenate class strings by hand.
- Shared components live in `src/components/`; a component used by one route stays in that
  route's `_components/`.

## Tokens and layout

- Colours, radii, shadows and spacing come from `app/globals.css` tokens. No raw hex, no
  one-off radii, no arbitrary `px` scale.
- Must be usable at 360 px, not a shrunken desktop. Check the shell (sidebar, mobile nav)
  as well as the page content.
- Loading must reserve final layout (skeleton in place, `aria-busy`); no shift when data
  arrives.

## States — every surface ships all of them

`docs/archive/generational-makeover/STATES-MATRIX.md` is the contract. For each surface:

- **loading** — skeleton/`role="status"`, no layout shift
- **empty** — says what is empty and offers the one next action
- **error** — keeps the shell, inline alert, names the next step, offers retry
- **offline/partial** — local reads still work; no false "you are offline" banner
- **disabled** — visibly disabled and explains why (tooltip or helper text)
- **success/focus** — visible confirmation and visible focus ring

No dead controls, no fake interactions, no optimistic UI that hides a failed write.

## Motion

- Use `src/lib/motion.ts` variants/transitions and the CSS motion tokens. Never inline a new
  bezier or duration.
- Never `transition: all`; animate `transform`, `opacity`, `filter`.
- The workspace layout already wraps pages in `AnimatePresence`; do not add a second
  page-transition layer.
- Respect the global reduced-motion rule; never bypass it.

## Accessibility

- Semantic HTML first; accessible names on every control; one `h1` per page.
- Keyboard path for every action; visible focus; 44 px minimum touch targets.
- Status changes use `role="status"`; errors use `role="alert"`.
- Never convey meaning by colour or motion alone.
