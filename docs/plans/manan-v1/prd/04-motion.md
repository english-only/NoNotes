## Part 4 — Motion and interaction

Scope: every movement, transition and state change in Manan 1.0, on every
surface, plus the loading and environment rules that decide when motion must
not run. This part is normative. It refines SPEC [4.4] ("motion explains, never
decorates") and the motion rules in `AGENTS.md` and `app/(workspace)/AGENTS.md`.
Where this part and the code disagree today, the code is wrong and the row says
so.

Cross-references: SPEC §4 principle 6, §5.3 layout, §5.4 focus, §8 Today,
`lib/motion.ts`, `app/globals.css` motion tokens, `docs/plans/manan-v1/prd/03-design.md`
(tokens), `docs/plans/manan-v1/prd/02-ia.md` (states), `docs/plans/manan-v1/prd/10-phases.md`
(delivery rounds R-1 to R-9).

### 4.1 Philosophy

- [M-01] **Motion explains a change.** It shows where a thing came from, where
  it went, or that something is still working. If a frame of it does not answer
  one of those three questions, delete the frame.
- [M-02] **Motion never blocks input.** No animation may delay a click, a key,
  a rating, or a scroll. Transitions run on the compositor where possible and
  the control responds in the same frame it was pressed.
- [M-03] **One gesture, one idea.** A route change moves one layer. A sheet
  enters from one edge. A card flips on one axis. Two simultaneous movements
  are a defect unless one is the backdrop fading.
- [M-04] **Fast is a style.** The whole interface answers in 100–220 ms.
  Anything over 300 ms must earn its place by showing work that cannot be done
  faster (a chart drawing, a long result revealing).
- [M-05] **Stillness is a valid state.** A page with nothing moving is the
  normal case. Manan has no ambient loops, no floating particles, no parallax,
  no auto-playing decoration. The only continuous animation in 1.0 is a
  skeleton or a progress bar that reports real work.
- [M-06] **Reduced motion is a first-class design, not an off switch.** Each
  row in the catalogue names the substitute. "None" is allowed only when the
  state change is still legible without it.
- [M-07] **Motion never hides a write.** Nothing animates as if it succeeded
  before IndexedDB confirmed it. A failed write reverses in place with an
  inline error, not a silent snap-back.
- [M-08] **Motion never punishes.** No shake, no bounce on error, no red flash
  over the whole screen. Errors are calm, placed, and next to the thing that
  failed.
- [M-09] The learner's own data is never animated as if it were a toy:
  no count-up numbers, no confetti, no streak flames. Fractions and time are
  typeset, not performed.

### 4.2 Tokens

All motion values live in `app/globals.css` (CSS) and `lib/motion.ts` (JS).
No component may define its own duration, easing, distance or scale.
[M-10]

#### 4.2.1 Durations

| Token | Value | Use |
| --- | --- | --- |
| `--motion-instant` | 100 ms | Press, hover, focus ring, checkbox tick, tooltip delay end |
| `--motion-micro` | 150 ms | Tooltip, popover, menu, tab underline, icon swap |
| `--motion-short` | 200 ms | Dialog, card entrance, list item, toast, button state, rail width |
| `--motion-medium` | 300 ms | Sheet, page enter, section reveal, progress retarget, chart first frame |
| `--motion-slow` | 500 ms | Only the theme cross-fade and the chart draw; nothing else |
| `--motion-exit` | `calc(var(--motion-short) * 0.6)` = 120 ms | Every exit |
| `--motion-caret` | 1000 ms | Timer colon blink (see 4.3, row 14) |

- [M-11] Exit runs at **60%** of its entrance. A 300 ms sheet leaves in 180 ms.
- [M-12] A duration is chosen from this table, never interpolated by feel. If a
  row needs 240 ms, the row is wrong, not the table.
- [M-13] Durations are written with the token (`duration-(--motion-short)` in
  Tailwind v4, or `var(--motion-short)` in CSS). A bare `duration-150` or
  `transition: 0.2s` fails review.

#### 4.2.2 Easings

| Token | Value | Use |
| --- | --- | --- |
| `--motion-ease-out` | `cubic-bezier(0.16, 1, 0.3, 1)` | Every entrance, every retarget |
| `--motion-ease-out-quart` | `cubic-bezier(0.25, 1, 0.5, 1)` | Long distances only (sheet 40 px, page 12 px) |
| `--motion-ease-in` | `cubic-bezier(0.55, 0, 1, 0.45)` | Every exit |
| `--motion-ease-in-out` | `cubic-bezier(0.65, 0, 0.35, 1)` | Loop-free two-way moves (accordion, reorder) |
| `--motion-ease-spring` | `cubic-bezier(0.34, 1.56, 0.64, 1)` | Press release only; never on layout, never on text |

- [M-14] Overshoot is allowed on one thing: a control returning from a press.
  It is forbidden on sheets, dialogs, toasts, cards, page transitions, and any
  element containing text the learner is reading.
- [M-15] `--motion-ease-spring` is not used for entrance. Entrances decelerate
  only.
- [M-16] In Framer Motion, easings come from `lib/motion.ts` constants. A cubic
  array written inline in a component is a defect.

#### 4.2.3 Distances and scale

| Token | Value | Use |
| --- | --- | --- |
| `--motion-lift-xs` | 4 px | Toast, badge, table row |
| `--motion-lift-sm` | 8 px | List item, empty state, alert |
| `--motion-lift-md` | 12 px | Page enter, section reveal |
| `--motion-lift-lg` | 40 px (`2.5rem`) | Sheet from an edge, mobile toast |
| `--motion-scale-press` | 0.97 | Button, card press |
| `--motion-scale-enter` | 0.96 | Dialog, popover, menu |
| `--motion-scale-page` | 0.99 | Page transition |
| `--motion-scale-floor` | 0.95 | Never start below this |

- [M-17] No entrance starts from `scale: 0`. The floor is 0.95. A 1×1 start
  reads as a pop, not a transition.
- [M-18] Text never scales. Only containers scale, and only by the amounts
  above. Scaling text blurs it for a frame and reflows the line box.

#### 4.2.4 Stagger, spring, caps

| Token | Value | Use |
| --- | --- | --- |
| `--motion-stagger` | 40 ms | Between list children |
| `--motion-stagger-cap` | 8 | Children after the eighth enter with it, not after it |
| `--motion-stagger-max` | 320 ms | Ceiling for the whole staggered group |

- [M-19] Maximum total stagger is 320 ms. A 30-row list does not take 1.2 s to
  appear; rows 9–30 fade together in the last 200 ms.
- [M-20] Spring parameters, used only for drag and sheet release:
  `{ type: "spring", stiffness: 320, damping: 30, mass: 0.8 }`, declared once
  in `lib/motion.ts` as `SPRING`. No component writes its own spring.
- [M-21] Lists longer than 20 items do not stagger at all; they use one 120 ms
  fade on the container. Stagger is for short, curated groups.

#### 4.2.5 One owner per value

- [M-22] The CSS file currently carries **two** duration families:
  `--motion-*` (100/150/200/300/500 ms) and `--duration-press|hover|popover|modal|page`
  (120/160/200/250/300 ms), plus `--ease-out-quart|out-expo|in-out|spring`
  beside `--motion-ease-*`. Both are live. 4.9 collapses them.
- [M-23] `lib/motion.ts` keeps its exported names (`INSTANT`, `MICRO`,
  `SHORT`, `MEDIUM`, `SLOW`, `EXIT`) and their values are changed to read the
  same numbers. A component importing `SHORT` gets 200 ms, always.
- [M-24] `pageTransition` (0.99 scale, MEDIUM) and `fadeUp` (12 px, SHORT) both
  claim "page enter". The layout uses `fadeUp`. 1.0 uses one: `fadeUp` at
  200 ms, no scale, so text is never resampled.

### 4.3 Catalogue

Every animation in Manan 1.0. "Phase" is the round that ships it
(`docs/plans/manan-v1/prd/10-phases.md`). "Now" means the code already exists and only
needs its values moved onto tokens.

Reduced-motion column: `none` = no animation, state change is instant and still
legible; `fade` = opacity only, ≤120 ms; `instant` = boolean state flips without
a transition.

| # | Surface — trigger | Property | Timing | From → to | Reduced motion | Implemented as | Phase |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | Route enter — navigation between the nine areas | opacity, y | medium / ease-out | `opacity 0, y 12px` → `1, 0` | fade 120 ms, no y | `lib/motion.ts` `fadeUp` + `MEDIUM`, wrapper in `app/(workspace)/layout.tsx` | Now (fix timing) |
| 2 | Route exit — leaving a page | opacity, y | exit 120 ms / ease-in | `1, 0` → `0, y -8px` | fade 100 ms | `AnimatePresence mode="wait"`, `fadeUp.exit` | Now |
| 3 | Rail expand / collapse — 240 px ↔ 72 px | width (and label opacity) | short / ease-out | `72px` ↔ `240px`; labels `0 ↔ 1` | instant width, labels appear | `transition-[width]` on `aside` — **hardcoded `duration-200`, must use token** | Now (fix) |
| 4 | Rail labels — own fade during collapse | opacity | micro / ease-out | `0 → 1` | instant | conditional render today; must animate with the width, not after it | R-2 |
| 5 | Mobile sheet — More, filters, source picker | opacity, y | medium enter / exit 180 ms | `opacity 0, y 40px` → `1, 0` | fade 120 ms | `components/ui/sheet.tsx`, base-ui `data-starting-style` / `data-ending-style`, `--motion-medium` | Now (check values) |
| 6 | Sheet backdrop | opacity, blur | micro / ease-out | `0` → `1` (blur from 0) | opacity only, no blur | `SheetOverlay`, `--motion-micro` | Now |
| 7 | Dialog / modal — confirm delete, new course | opacity, scale | short / ease-out | `opacity 0, scale 0.96` → `1, 1` | fade 120 ms | `components/ui/dialog.tsx`, `animate-in zoom-in-95 fade-in-0` | Now (zoom is 95, floor says 96) |
| 8 | Dialog backdrop | opacity | micro / ease-out | `0 → 1` | instant | `DialogOverlay` | Now |
| 9 | Popover — date picker, goal control | opacity, scale | micro / ease-out | `0, 0.96` → `1, 1` | fade 100 ms | new `components/ui/popover.tsx` (base-ui Popover) | R-3 |
| 10 | Tooltip — icon-only rail, marks, disabled reasons | opacity, y 4 | micro in, instant out after 0 ms | `0, 4px` → `1, 0`; open delay 400 ms | fade, open delay 0 | new `components/ui/tooltip.tsx` | R-2 |
| 11 | Dropdown / select menu | opacity, scale | micro / ease-out | `0, 0.96` → `1, 1` | fade 100 ms | `components/ui/select-menu.tsx` (base-ui Menu) | R-3 |
| 12 | Toast enter — export done, copied, saved | opacity, y | short / ease-out | `0, 4px` → `1, 0` | fade 120 ms | new `components/ui/toast.tsx` (no library) | R-3 |
| 13 | Toast exit | opacity, y | exit 120 ms / ease-in | `1, 0` → `0, 4px` | fade 100 ms | same, `EXIT` | R-3 |
| 14 | Timer tick — exam and practice clock | opacity of the colon, no layout | caret 1000 ms, step | colon `1 → 0.35 → 1` | none (digits still change) | `components/ui/timer.tsx`, `--motion-caret` | R-6 |
| 15 | Timer urgency — under 5 minutes | colour only | short / ease-out | `--ink` → `--warning` | instant colour | same, `data-urgent` | R-6 |
| 16 | Skeleton pulse — loading blocks | opacity | 1600 ms loop, ease-in-out | `0.55 → 1` | static tint (no loop) | `components/ui/skeleton.tsx` (today `animate-pulse`, 2 s) | Now (fix duration) |
| 17 | Progress bar — extraction, generation, chunking | scaleX | medium / ease-out | `0` → percent | instant width jump, no fill animation | `lib/motion.ts` `progressFill`, study-session today | Now (reuse) |
| 18 | Progress label — status text change | opacity | micro / ease-out | cross-fade 0 → 1 | instant text swap | `role="status"`, same component | R-4 |
| 19 | Card flip — reveal the answer in Review | rotateY | short / ease-out | `0° → 180°` | instant face swap, no rotation | `lib/motion.ts` `cardFlip`, `study-session.tsx` | Now |
| 20 | Review grade press — Again/Hard/Good/Easy | scale pulse | 200 ms / ease-out | `1 → 1.08 → 1` | none (button state is enough) | `lib/motion.ts` `ratingPulse` | Now |
| 21 | Review card advance — next card after a grade | opacity, y | short / ease-out | `0, 8px` → `1, 0` | fade 100 ms | new `ReviewCard` wrapper, `staggerList` reduced | R-5 |
| 22 | Marking result reveal — AI or self mark returns | opacity, blur 4→0, y 8 | medium / ease-out | `0, blur(4px), 8px` → `1, 0, 0` | fade 150 ms | `components/assessment/marking-result.tsx` | R-6 |
| 23 | Mark score — number appears | opacity | micro / ease-out | `0 → 1`; digits never count up | instant | same | R-6 |
| 24 | Error alert — failed write, failed fetch | opacity, y 8, no shake | short / ease-out | `0, -4px` → `1, 0` | instant | `components/ui/alert.tsx`, `role="alert"` | R-2 |
| 25 | Empty state entrance | opacity, y | short / ease-out | `0, 8px` → `1, 0` | instant | `app/(workspace)/_components/page-frame.tsx` `EmptyPanel` | Now |
| 26 | List stagger — course cards, search results | opacity, y per child | 200 ms + 40 ms × i, cap 8 | `0, 8px` → `1, 0` | all at once, 120 ms | `lib/motion.ts` `staggerList`, `staggerContainer` | R-3 |
| 27 | Table row insert — marks table, error mix | opacity, height | short / ease-out | `0, 0px` → `1, auto` | instant | new `components/ui/table.tsx` | R-8 |
| 28 | Table row remove — delete a row | opacity, height | exit 120 ms / ease-in | `1, auto` → `0, 0px` | instant | same | R-8 |
| 29 | Chart draw — first render of a new metric | stroke-dashoffset / scaleY | slow 500 ms / ease-out | `0 → full`, once | final state, no draw | `components/charts/*` (hand-built SVG) | R-8 |
| 30 | Chart update — same chart, new data | path morph is banned; cross-fade | short / ease-out | old `1 → 0`, new `0 → 1` | instant swap | same | R-8 |
| 31 | Tab underline — Note · Sources · Questions · Syllabus | translateX, scaleX | micro / ease-out | previous → selected | instant underline move | `components/ui/tabs.tsx` | R-4 |
| 32 | Tab panel change | opacity | micro / ease-out | `0 → 1` | instant | same | R-4 |
| 33 | Accordion — syllabus point, settings group | height | short / ease-in-out | `0 → auto` | instant | `components/ui/accordion.tsx` | R-4 |
| 34 | Checkbox — toggle | scale tick, opacity | instant / ease-out | tick `0.9 → 1`, `0 → 1` | instant | `components/ui/checkbox.tsx` | R-3 |
| 35 | Switch — theme, preferences | translateX, background | micro / ease-out | thumb `0 → 100%` | instant | `components/ui/switch.tsx` | R-3 |
| 36 | Radio — theme options, mark confidence | scale 0.9 → 1, opacity | instant / ease-out | dot `0 → 1` | instant | `components/ui/radio-group.tsx` | R-3 |
| 37 | Drag and drop reorder — plan blocks, deck cards | transform, shadow | follows pointer; drop settles 200 ms spring | lift `1 → 1.02`, shadow `0 → 1` | no lift, instant drop | `components/ui/sortable.tsx` (pointer events, no library) | R-8 |
| 38 | Upload dropzone — PDF drag over | border colour, background, scale 1.01 | micro / ease-out | idle → hover | colour only | `components/ingestion/dropzone.tsx` | R-4 |
| 39 | Search result update — query changes | opacity of changed rows | micro / ease-out | rows `0 → 1`; no layout animation while typing | instant | `components/search/command-palette.tsx` today, new `search-results` | R-4 |
| 40 | Notification badge — unseen insight, due count | scale | 600 ms once, ease-out | `0.9 → 1`, no loop | none | `components/ui/badge.tsx` | R-5 |
| 41 | Install prompt — PWA available | opacity, y | short / ease-out | `0, 8px` → `1, 0` | instant | `components/pwa/install-prompt.tsx` | R-9 |
| 42 | Theme transition — Light ↔ Dark ↔ System | background-color, color, border-color | slow 500 ms cross-fade | token set A → B | instant swap | `app/layout.tsx` bootstrap + `documentElement` class; CSS transition in `@layer base` | R-2 |
| 43 | Focus ring | outline/box-shadow | instant 100 ms | `0 → 2px ring` | same (never removed) | global `:focus-visible` in `globals.css` | Now |
| 44 | Sidebar active indicator | opacity, scaleY of the 2 px rule | micro / ease-out | `0 → 1` | instant | `components/layout/sidebar-nav.tsx` | R-2 |
| 45 | Global error screen — app failed to boot | opacity | short / ease-out | `0 → 1` | instant | `app/global-error.tsx` (static today) | R-9 |
| 46 | Offline / reconnected banner | height, opacity | short / ease-out | `0 → auto` | instant | new `components/pwa/connection-banner.tsx` | R-9 |
| 47 | Command palette open | reuse dialog (row 7) with search focus | short / ease-out | as row 7 | as row 7 | `components/search/command-palette.tsx` | Now (align) |
| 48 | Number change — minutes studied, due count | opacity swap, no count-up | micro / ease-out | old `1 → 0`, new `0 → 1` | instant | `components/ui/stat.tsx` | R-8 |

Notes on specific rows:

- **Row 3.** Width is animated, which triggers layout on the rail only (not the
  page), and the page column is `minmax(0, 1fr)`, so the text reflows once. If
  the measurement in 4.7 shows a reflow over 8 ms, the rail collapses in two
  steps: width to 72 px with labels hidden at `--motion-instant`, then a
  4 px settle.
- **Row 7.** `zoom-in-95` (0.95) is below the entrance floor of 0.96. Set it to
  0.96 and keep the dialog under 300 px from the viewport edge so the scale is
  not visible as a jump.
- **Row 14.** The clock must not tick animate every second in a way that
  redraws the layout. Only the colon dims, on the compositor.
- **Row 16.** A skeleton that pulses forever on a screen where nothing is
  loading is a lie. Skeletons are bound to a pending request or a transaction,
  never to "page mounted".
- **Row 22.** The blur is 4 px for 150 ms and then removed entirely. Persistent
  blur on text harms reading and costs frames on integrated GPUs.
- **Row 29.** Charts draw once per data identity. Re-rendering the same metric
  does not replay the draw.
- **Row 37.** Reorder is pointer-driven; there is no auto-scroll loop and no
  spring overshoot on release. Dropping outside the list returns the item in
  200 ms.
- **Row 42.** The theme swap is a cross-fade of colour properties only. It must
  not fade the whole document with `opacity`, which would flash the paper.

### 4.4 Route transitions and what must not animate

- [M-25] One page-level transition exists: the wrapper in
  `app/(workspace)/layout.tsx`. No route may add a second `AnimatePresence`
  around its content.
- [M-26] Page enter is 200 ms, 12 px rise, opacity. Page exit is 120 ms, 8 px
  fall. `mode="wait"` is kept, so the old page finishes leaving before the new
  one enters; the gap is one frame, not a blank screen.
- [M-27] The shell does not move during a route change. The rail, the mobile
  bar and the header are outside the animated wrapper and stay fixed.
- [M-28] Entry animation repeats on **navigation**, not on data arrival. A
  page whose data loads later does not re-run the page transition; it reveals
  its skeleton in place.
- [M-29] Back and forward navigation animate the same way as a forward click.
  There is no directional "slide back" model in 1.0.
- [M-30] These never animate on route change: scroll position restore,
  `document.title`, focus placement (focus moves instantly to the `h1` after
  the exit completes), the theme attribute, and the service-worker update
  banner.
- [M-31] A route that resolves to `not-found` or an error boundary replaces the
  page content with the normal page transition; it does not shake, flash or
  open a dialog.
- [M-32] Deep links into a detail route (`/courses/c-123`) animate once, on
  first paint, and not again when the record arrives from IndexedDB.

### 4.5 Loading choreography

- [M-33] **Skeleton delay.** A skeleton appears only after 120 ms of real
  waiting. A 40 ms IndexedDB read shows nothing, not a flash of grey.
- [M-34] **Minimum visible time.** Once shown, a skeleton stays for at least
  300 ms so it does not blink. If data lands sooner, the skeleton completes its
  fade and the content fades in under it.
- [M-35] **Geometry first.** The skeleton has the final block's height and
  margins. Layout shift on data arrival is a defect (CLS target < 0.02).
- [M-36] **Progress over one second.** Any operation that can exceed 1 s
  (PDF extraction, chunking, generation, marking, export) reports determinate
  progress when the total is known and indeterminate progress when it is not.
  The bar retargets with `--motion-medium`; the label changes with
  `--motion-micro`.
- [M-37] **Streaming text.** AI output streams token by token with no per-token
  animation; the cursor is a 2 px block that blinks at `--motion-caret`.
  Streaming text is never re-laid-out with a transition.
- [M-38] **Optimistic UI is limited to navigation and selection.** A review
  rating, a note save, an exam submit, an import and a delete are shown only
  after IndexedDB commits. If commit fails, the control returns to its previous
  state in place and an inline alert names the retry.
- [M-39] **Queue advance.** After a rating, the card advances on the next frame
  after the write resolves. The button pulse (row 20) does not gate the advance;
  the card is held for 300 ms only so the pulse is visible.
- [M-40] **Empty is not a loading state.** "Nothing here yet" never uses a
  skeleton. It renders immediately with its one next action.
- [M-41] **No spinner without a label.** A spinner is allowed only inside a
  button that already names its action ("Saving…", "Marking…"), with the label
  swapped, not with a new layout.

### 4.6 Reduced motion, contrast, slow devices, frame budget

- [M-42] `prefers-reduced-motion: reduce` removes every transform, scale,
  rotation, stagger and loop. Opacity fades are allowed up to 120 ms; layout
  changes are instant. The global rule in `globals.css` (all durations to
  0.01 ms) is the hard floor and stays.
- [M-43] `MotionConfig reducedMotion="user"` in the workspace layout is kept.
  Framer Motion then drops transforms itself; a component must still supply a
  sensible final state.
- [M-44] The reduced-motion build must be **complete**, not merely still: card
  flip becomes an instant face swap, sheet appears without sliding, chart
  appears finished, stagger becomes one fade, drag becomes click-to-place with
  "Move up" / "Move down" buttons.
- [M-45] Drag and drop needs a keyboard path regardless of motion: Space to
  pick up, arrows to move, Space to drop, Escape to cancel, with
  `aria-live="polite"` position announcements. This is a WCAG 2.2 requirement
  (2.5.7), not a motion preference.
- [M-46] `prefers-contrast: more` removes translucent surfaces (glass tiers
  become solid `--background`), strengthens borders to 1.5 px, and disables
  background blur. Motion is unchanged.
- [M-47] `prefers-reduced-transparency: reduce` does the same for glass, without
  touching contrast.
- [M-48] Slow devices: animate only `transform`, `opacity` and `filter`;
  never `width`, `height`, `top`, `left`, or `box-shadow` on more than one
  element at a time, except the rail (row 3) and accordion (row 33), which are
  single elements and measured.
- [M-49] `backdrop-filter` is not animated during a transition. The blur is
  set before the frame and removed after it.
- [M-50] Frame budget: 60 fps, so 16.7 ms per frame. Budget per interaction:
  at most **2 frames over 20 ms**, zero frames over 50 ms, on a 4× CPU-throttled
  mid-range laptop. Motion that misses this is cut, not tuned forever.
- [M-51] Concurrency cap: no more than **8** simultaneously animating elements,
  and no stagger on more than 20 rows (see [M-21]).
- [M-52] Animations run only while visible. A tab in the background holds no
  loops; `document.visibilityState` pauses timers and progress loops.

### 4.7 Motion QA

What is recorded for every round that adds motion:

1. A short screen recording (WebM, under 30 s) of the interaction, at 1440 px
   and 390 px.
2. The reduced-motion version of the same interaction, same length.
3. A frame trace from the Performance panel: interaction → 1 s after the last
   frame, with "Dropped frames" and "Long tasks" visible.
4. A screenshot of the resting state after the animation, so the "does it
   settle where the layout expects" question has an answer.
5. For lists and tables: one recording at 3 items and one at 30, to prove the
   stagger cap.

How it is measured:

- Instrument with `PerformanceObserver` for `longtask` and a
  `requestAnimationFrame` delta probe around the interaction; record the
  longest frame and the count over 20 ms.
- Playwright captures the frames for R-1 and R-2 only; from R-3 the checks are
  a recorded manual pass plus the automated accessibility and layout-shift
  checks, because frame timing in CI is noise.
- [M-53] A motion change is not "done" without the five artefacts above. "It
  feels smooth" is not evidence; the frame count is.
- [M-54] Every motion regression gets a test where one is possible: a unit test
  that the variant's `transition` equals the token, and a Playwright check that
  the element is visible after the reduced-motion path with no transform.

### 4.8 Do and do not

Do:

```tsx
// Named properties, token values, exit defined with the variant.
<motion.div
  variants={fadeUp}
  initial="hidden"
  animate="visible"
  exit="exit"
  transition={MEDIUM}
/>
```

```tsx
// Tailwind v4 reads the token directly; no literal duration.
className="transition-[width] duration-(--motion-short) ease-(--motion-ease-out)"
```

```tsx
// Reduced motion is a designed branch, not a fallback.
const transition = motionForPreference(SHORT);
```

Do not:

```tsx
// A new curve invented in a component.
transition={{ duration: 0.24, ease: [0.4, 0, 0.2, 1] }}
```

```tsx
// Everything animates, including layout and paint.
className="transition-all duration-300"
```

```tsx
// Entrance below the floor, or from zero.
initial={{ opacity: 0, scale: 0 }}
```

```tsx
// Decoration that reports nothing.
<motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity }} />
```

```tsx
// Motion before the write lands.
setRated(true); // then await db.reviews.add(...)
```

- [M-55] A `transition-all` is a review failure even when it looks harmless.
- [M-56] `whileInView` scroll reveals are not used inside the app. The app is a
  tool, not a landing page; content above the fold is already visible.
- [M-57] No animation library beyond `framer-motion` and CSS. No GSAP, no
  Lottie, no auto-animate plugin.

### 4.9 Token gaps to close

The code today carries two overlapping families and several literals. Add or
normalise these, then delete the aliases in one commit:

| Token | Value | Why it is needed | Replaces |
| --- | --- | --- | --- |
| `--motion-exit` | `calc(var(--motion-short) * 0.6)` | Every exit is 60% of its entrance; today `EXIT` is a JS-only 150 ms with a different curve | `EXIT` literal, `duration-150` exits |
| `--motion-lift-xs` | `4px` | Toast and badge rise | `data-starting-style:translate-y-[2.5rem]` on small surfaces |
| `--motion-lift-sm` | `8px` | List item, alert, empty state | `y: 8` literals in `staggerList` |
| `--motion-lift-md` | `12px` | Page enter, section reveal | `y: 12` in `fadeUp` |
| `--motion-lift-lg` | `2.5rem` | Sheet from edge | `translate-y-[2.5rem]`, `translate-x-[2.5rem]` in `sheet.tsx` |
| `--motion-scale-press` | `0.97` | Press | `buttonTap` literal |
| `--motion-scale-enter` | `0.96` | Dialog, popover, menu | `zoom-in-95` utility, `scaleFade` 0.96 literal |
| `--motion-scale-page` | `0.99` | Page only, if scale is ever reinstated | `pageTransition` literal |
| `--motion-scale-floor` | `0.95` | The floor rule as a value the code can read | prose only today |
| `--motion-stagger` | `40ms` | One stagger step | `0.04` / `0.05` literals in `lib/motion.ts` |
| `--motion-stagger-cap` | `8` | Cap as data, not a comment | prose only today |
| `--motion-stagger-max` | `320ms` | Group ceiling | prose only today |
| `--motion-caret` | `1000ms` | Timer colon and streaming cursor | ad-hoc `animate-pulse` |
| `--motion-shimmer` | `1600ms` | Skeleton pulse | `animate-pulse` (2 s, Tailwind default) |
| `--motion-progress` | `240ms` | Bar retarget; shorter than MEDIUM so it never lags the number | `MEDIUM` currently used in `progressFill` |
| `--motion-theme` | `500ms` | Theme cross-fade | none |
| `--motion-badge` | `600ms` | Badge entrance | none |
| `--motion-draw` | `500ms` | Chart draw | none |
| `--motion-focus` | `100ms` | Focus ring | literal `duration-100` |
| `--motion-dropzone` | `150ms` | Dropzone hover | literal |

Alias cleanup:

| Today | After |
| --- | --- |
| `--duration-press` (120 ms) | `--motion-instant` |
| `--duration-hover` (160 ms) | `--motion-micro` |
| `--duration-popover` (200 ms) | `--motion-micro` |
| `--duration-modal` (250 ms) | `--motion-short` |
| `--duration-page` (300 ms) | `--motion-medium` |
| `--ease-out-expo` | `--motion-ease-out` |
| `--ease-out-quart` | `--motion-ease-out-quart` (kept, distinct) |
| `--ease-in-out` | `--motion-ease-in-out` |
| `--ease-spring` | `--motion-ease-spring` (press release only) |
| `EXIT` 150 ms / `[0.55, 0, 1, 0.45]` | `--motion-exit`, `--motion-ease-in` |
| `progressFill` → `MEDIUM` | `--motion-progress` |
| `staggerList(0.05)` / `staggerContainer` 0.04 | `--motion-stagger` |

`lib/motion.ts` additions (names are the contract; no component invents a
variant):

- `SPRING` — the only spring, for drag and sheet release.
- `sheetUp`, `sheetRight`, `sheetDown` — replace ad-hoc `slideUp` /
  `slideRight` use in sheets and keep one direction per edge.
- `toastIn` / `toastOut` — 4 px, `SHORT` / `EXIT`.
- `badgeIn` — 0.9 → 1, 600 ms.
- `collapse` / `expand` — height auto pattern for accordion and rows.
- `panelFade` — tab panel, 120 ms opacity only.
- `markingReveal` — blur 4 → 0 plus 8 px, `MEDIUM`.
- `alertIn` — 4 px + opacity, `SHORT`, no shake.
- `chartDraw` — once-only stroke or scaleY draw at `SLOW`.
- `numberSwap` — the two-step opacity used by stats (never count-up).

- [M-58] After the cleanup there is exactly one duration family, one easing
  family, and one JS constant per CSS token. `git grep -n "duration-[0-9]" app components`
  returns nothing, and `git grep -n "transition-all" app components` returns
  nothing.
- [M-59] The cleanup commit also deletes dead motion code: the landing
  `ambient-drift`, `preview-settle`, `scroll-preview` and `hero-spotlight`
  rules, which R-1 removed with the marketing page. The reduced-motion block
  keeps only the rules that still match a live selector.
- [M-60] `docs/plans/manan-v1/prd/03-design.md` and this part cite the same token
  table. If
  a new token is needed, it is added here first, then in `globals.css`, then
  in `lib/motion.ts`, in that order, in one commit.

### 4.10 Acceptance for this part

1. Every row in 4.3 has an implementation with a phase, and the phase list in
   `docs/plans/manan-v1/prd/10-phases.md` names it.
2. `npm run check:contrast` is unaffected; motion adds no colour.
3. A reduced-motion pass over all nine areas shows no transform, no stagger,
   no loop, and every state still legible.
4. The frame trace for the five heaviest interactions (route change, rail
   collapse, sheet, review rating, marking reveal) stays inside [M-50].
5. `transition-all` and bare `duration-<number>` classes are absent from
   `app/` and `components/`.
6. The token table in 4.2 is the same table used by `globals.css`; no value is
   written in two places with two numbers.
