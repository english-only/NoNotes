## Part 3 — Design system

Status: **normative for R-2 onward.** R-1 built the token layer, the four
families and the shell; this part turns that foundation into a complete,
testable system. Where a value is marked `[PROPOSED]` it is not in the code yet
and needs the owner's yes before a component may use it.

Authority order for anything visual:

1. `app/globals.css` — shipped tokens. Non-negotiable.
2. `docs/plans/manan-v1/SPEC.md` §4 and §5 — principles, palette, type, layout.
3. `docs/plans/manan-v1/DECISIONS.md` A-05, A-06, A-07, D-02, D-03.
4. This part — expansion, never contradiction.
5. A design tool's opinion — last, and never for colour or type.

Every ratio in this part was measured with the same maths as
`scripts/checks/check-contrast.mjs` (WCAG 2.2 relative luminance, sRGB). A number here
that disagrees with the gate is a defect in this document.

**System in one sentence:** a warm paper page, ink text, one indigo action, one
saffron mark, four real typefaces, and motion that finishes before the learner
notices it.

---

### 3.1 Identity and logo

#### 3.1.1 The two marks

| Mark | Form | When | Minimum size |
| --- | --- | --- | --- |
| Wordmark | मनन in Tiro Devanagari Hindi, then **Manan** in Fraunces 600 | Rail header, About, export file header, social card | 20 px cap height (Devanagari), 22 px text |
| Monogram | म alone, Tiro, centred in a rounded indigo tile | Mobile header, favicon, app icon, collapsed rail | 20 px tile |

- [3.1.1] The wordmark pairs the two scripts in one line: `मनन Manan`, with
  0.5 em between them. Never stack them in the rail.
- [3.1.2] Devanagari carries the meaning; Latin carries the pronunciation. Do
  not set the whole wordmark in one script.
- [3.1.3] The monogram is a step tile, not a letter badge: indigo field
  `--indigo`, cream glyph `--paper`, 1 px inner border `--rule` at 40% alpha.
- [3.1.4] The wordmark is text, not an image. It is selectable, it scales, and
  it changes colour with the theme. No SVG wordmark in 1.0.
- [3.1.5] `aria-label="Manan"` on the link that wraps it; the Devanagari is
  `aria-hidden="true"` so a screen reader says "Manan", not "मनन".

#### 3.1.2 Clear space and sizing

| Rule | Value |
| --- | --- |
| Clear space | 1× the height of म on all four sides |
| Rail expanded | wordmark 20 px height, left aligned at 20 px |
| Rail collapsed | monogram only, centred |
| Phone header | monogram 32 px, no Latin wordmark |
| About panel | wordmark 28 px, monogram 48 px |

- [3.1.6] Nothing may enter the clear space: no icon, no divider, no badge.
- [3.1.7] Never crop, outline, skew, add a shadow to, or reletter the wordmark.
- [3.1.8] Minimum contrast for the wordmark is 4.5:1 on its surface, which the
  indigo/paper pair meets at 8.08:1.

#### 3.1.3 Misuse list

Do not: set the wordmark in Public Sans; set it in all caps; add a tagline
inside the lockup; place it on saffron; place it on a photo; use the monogram as
a bullet or a list icon; stretch it; use it as a watermark behind content.

#### 3.1.4 Favicon, app icon, social card

| Asset | Spec | Status |
| --- | --- | --- |
| `favicon.svg` | 32×32, monogram on indigo, 6 px radius | ships |
| `icon-192.svg`, `icon-512.svg` | monogram, 20% padding, maskable-safe centre 80% | ships (R-1) |
| `apple-touch-icon.png` | 180×180, no transparency, `--paper` field | `[PROPOSED]` R-2 |
| Social card | 1200×630 PNG, paper field, wordmark, "Learn. Reflect. Master." | `[PROPOSED]` R-9 |
| Splash (PWA) | icon on `--paper`, no text | `[PROPOSED]` R-9 |

- [3.1.9] The icon must read at 16 px. Test: shrink to 16 px and confirm म is
  still two vertical strokes and one loop, not a smudge.
- [3.1.10] Icon background uses `--indigo` in light and `--indigo` in dark:
  identity does not follow the theme. A launcher icon is not a page.

---

### 3.2 Colour

Three layers, and only one of them may appear in a component file.

| Layer | Tokens | May appear in |
| --- | --- | --- |
| Palette | `--paper`, `--cream`, `--ink`, `--ink-soft`, `--indigo`, `--indigo-deep`, `--saffron`, `--saffron-soft`, `--rule` | `globals.css`, data-viz constants only |
| Semantic | `--background`, `--foreground`, `--primary`, `--muted`, `--border`, … | every component |
| State | hover/active/selected/disabled/invalid calculated from semantic | every component |

- [3.2.1] A component uses semantic tokens. A `bg-paper` in a card is a review
  failure even when the colour is right.
- [3.2.2] No raw hex in a component. The two exceptions are an SVG chart series
  (which reads `var(--chart-N)`) and the favicon assets.
- [3.2.3] The gate is the contract: no pairing ships unless
  `npm run check:contrast` measures it.

#### 3.2.1 Palette, light

| Token | Hex | Role | On paper |
| --- | --- | --- | --- |
| `--paper` | `#FAF4E8` | Page canvas | — |
| `--cream` | `#F3E9D6` | Recessed panel, table stripe, rail hover | — |
| `--ink` | `#1E1B16` | Body text, headings | 15.67:1 |
| `--ink-soft` | `#4A4238` | Secondary text, captions | 9.01:1 |
| `--indigo` | `#2F4A78` | Primary action, links, focus ring, selected | 8.08:1 |
| `--indigo-deep` | `#22375C` | Pressed state, heading on cream | 10.84:1 |
| `--saffron` | `#B45309` | Accent fill, rule, marker, current time | 4.58:1 |
| `--saffron-soft` | `#F6D9A8` | Accent tint behind ink | ink 12.59:1 |
| `--rule` | `#D9CBB2` | Hairline divider (decorative) | 1.46:1 |

Saffron measured on every surface:

| Backdrop | Ratio | Verdict |
| --- | --- | --- |
| `--paper` | **4.58:1** | text legal, use only for short accent text |
| `--card` `#FFFCF5` | 4.90:1 | text legal |
| `--cream` | **4.17:1** | **forbidden for text** |
| `--surface-3` | 3.80:1 | **forbidden for text** |

- [3.2.4] Saffron is a fill, a rule and a marker. It is never body text on
  cream or on `--surface-3`. On paper it may carry a 12–14 px label, never a
  paragraph.
- [3.2.5] The gate forbids saffron-on-cream in the other direction too: the pair
  must stay *below* 4.5:1 so nobody is tempted to put text there.
- [3.2.6] **Defect found in R-1:** `SampleBadge` uses `text-saffron-ink`, and no
  `--saffron-ink` token exists. The class resolves to nothing and the label
  inherits ink. The token is required (see 3.2.3) and the gate must measure it.
- [3.2.7] **Discrepancy:** SPEC §5.1 records saffron-on-cream as 4.24:1; the
  gate and this document measure **4.17:1**. The measured value wins; SPEC needs
  a one-line correction in R-2.

#### 3.2.2 Palette, dark

Dark is the manuscript at night, not an inversion (A-05).

| Token | Hex | Role |
| --- | --- | --- |
| `--background` | `#15171B` | Canvas |
| `--card` | `#1C1F25` | Raised panel |
| `--surface-2` | `#191C21` | Recessed strip |
| `--surface-3` | `#22262D` | Hover row, inset field |
| `--foreground` | `#F2EBDD` | Body text (15.13:1) |
| `--muted-foreground` | `#CDC3B2` | Secondary text (10.29:1) |
| `--primary` | `#93AED9` | Primary fill and ring (7.94:1) |
| `--primary-ink` | `#B3C6E8` | Primary as text (10.39:1) |
| `--accent` | `#3A2D18` | Selected row field |
| `--accent-foreground` | `#F3D8A6` | Text on selection (9.68:1) |
| `--border` | `#2E323A` | Hairline (1.40:1, decorative) |
| `--input` | `#3B404A` | Field edge (1.72:1, non-text) |

#### 3.2.3 Semantic tokens and their measured pairs

| Token | Light | Dark | Foreground that may sit on it |
| --- | --- | --- | --- |
| `--background` | `#FAF4E8` | `#15171B` | `--foreground`, `--muted-foreground`, `--primary-ink` |
| `--card` | `#FFFCF5` | `#1C1F25` | same three, 13.92–16.75:1 |
| `--surface-3` | `#EADFC8` | `#22262D` | `--foreground` 12.98:1, `--muted-foreground` 7.47:1 |
| `--secondary` | `#F3E9D6` | `#262A31` | `--secondary-foreground` 8.20:1 / 11.60:1 |
| `--muted` | `#F3E9D6` | `#262A31` | `--muted-foreground` |
| `--accent` | `#F6D9A8` | `#3A2D18` | `--accent-foreground` |
| `--primary` | `#2F4A78` | `#93AED9` | `--primary-foreground` 8.08:1 / 7.94:1 |
| `--primary-ink` | `#2F4A78` | `#B3C6E8` | on background and on glass |
| `--destructive` | `#9B2C1F` 6.91:1 | `#E7907F` 7.43:1 | on background |
| `--success` | `#2F6B3C` 5.83:1 | `#8FC99B` 9.40:1 | on background |
| `--warning` | `#8A5A00` 5.41:1 | `#E0B46C` 9.33:1 | on background |
| `--info` | `#2F4A78` | `#97B8E2` 8.78:1 | on background |
| `--border`, `--input` | `#D9CBB2` | `#2E323A` / `#3B404A` | decorative only |
| `--ring` | `#2F4A78` | `#93AED9` | 8.08:1 / 7.94:1 vs canvas |

`--saffron-ink` `[PROPOSED, required]`:

| Candidate | Paper | Cream | Card | Saffron-soft | Verdict |
| --- | --- | --- | --- | --- | --- |
| `#7A3A05` | 7.87:1 | 7.16:1 | 8.42:1 | 6.33:1 | **adopt** |
| `#713300` | 8.81:1 | 8.01:1 | 9.42:1 | 7.08:1 | darker than needed |

- [3.2.8] `--saffron-ink = #7A3A05` is the only colour that may set accent text
  on cream or on `--surface-3`. It passes everywhere saffron does not.
- [3.2.9] Do not use `--saffron-ink` as a fill. It is a text colour.

#### 3.2.4 State model

Every interactive surface expresses seven states. A component that lacks one is
incomplete, not "fine for now".

| State | Light | Dark | Also required |
| --- | --- | --- | --- |
| Rest | `--card` / transparent | same | — |
| Hover | `--surface-3` at 60%, or `--cream` | `--surface-3` | cursor change, 160 ms |
| Active/pressed | `--indigo-deep` fill, or 1 px inset | `--primary` at 80% | 120 ms, no layout shift |
| Focus-visible | 2 px `--ring`, 2 px offset | same | never removed, never colour-only |
| Selected | `--accent` fill + 3 px left saffron rule | `--accent` | `aria-selected` or `aria-current` |
| Disabled | 45% opacity on the whole control | 45% | `aria-disabled`, no pointer events |
| Invalid | `--destructive` edge + icon + text | same | text message, never colour alone |
| Success | `--success` icon + text | same | text message |
| Warning | `--warning` icon + text | same | text message, not saffron |
| Info | `--info` icon + text | same | text message |

- [3.2.10] Selection is never colour alone: it carries a rule, a weight change
  or a check. This is the A-06 rule applied to states.
- [3.2.11] Hover does not exist on touch. Every hover affordance must also exist
  as a visible control.

#### 3.2.5 Forbidden pairings

| Pairing | Why |
| --- | --- |
| `--saffron` as text on `--cream` | 4.17:1 |
| `--saffron` as text on `--surface-3` | 3.80:1 |
| `--ink` on `--saffron` | 3.42:1 |
| White or paper text on `--saffron` | 3.42–4.58:1, and it is a fill only |
| `--muted-foreground` on frosted glass | measured text-ineligible in dark (1.78:1) |
| Any text on `.glass-frosted` | decorative tier by contract |
| `--rule` as a text colour | it is a hairline |
| Chart series colour as label text | series are marks, not text |
| Opacity below 1 on text, except disabled at 45% | contrast is measured on the composite |

#### 3.2.6 Chart and syntax colours

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--chart-1` | `#2F4A78` 8.08:1 | `#93AED9` 7.94:1 | Primary series, review volume |
| `--chart-2` | `#5A7A4E` 4.43:1 | `#8FC99B` 9.40:1 | Second series, retention |
| `--chart-3` | `#B45309` 4.58:1 | `#E0B46C` 9.33:1 | Third series, errors |
| `--chart-4` | `#8C5A78` 4.98:1 | `#C3A2D6` 8.08:1 | Fourth series, marks |
| `--chart-5` | `#A8763E` 3.60:1 | `#E3A1B0` 8.54:1 | Fifth series, time |
| `--chart-grid` `[PROPOSED]` | `--rule` at 60% | `--border` | Gridlines |

- [3.2.12] Chart series are graphical objects, so the floor is **3:1**
  (WCAG 1.4.11), not 4.5:1. All five pass in both themes. A series colour is
  never used for a label; labels use `--foreground` or `--muted-foreground`.
- [3.2.13] Series order is fixed. Metric 1 is always `--chart-1`; a chart that
  shows two metrics never swaps their colours between visits.
- [3.2.14] Charts also need a non-colour channel: direct labels or a pattern,
  because 8% of male learners cannot separate series 1 and 2.
- [3.2.15] Syntax highlighting in code blocks (KaTeX display maths, formulas)
  uses no new colours: keywords `--indigo`, strings `--success`, numbers
  `--saffron-ink`, comments `--muted-foreground`. Light and dark both measured.

---

### 3.3 Themes

Four themes plus print. A theme is a complete token set, not a filter.

| Theme | Selector | Default | Ships |
| --- | --- | --- | --- |
| Light | `:root` | yes (A-05) | R-1 |
| Dark | `.dark` | no | R-1 |
| Follow system | `.dark` toggled by bootstrap | no | R-1 |
| High contrast | `[data-contrast="high"]` on `<html>` | no | `[PROPOSED]` R-8 |
| Print | `@media print` | automatic | `[PROPOSED]` R-8 |

#### 3.3.1 Light

The reference theme. `:root` carries it (D-02). Paper canvas, ink text, indigo
action, saffron mark. Cards are `#FFFCF5`, 1.07:1 against paper: a card is
separated by its hairline and its shadow, not by a colour jump.

- [3.3.1] A surface change smaller than 1.2:1 must carry a 1 px border. A card
  with no border and no shadow is a bug in light.
- [3.3.2] The app backdrop wash (`--ambient-intensity`, indigo at 14% alpha at
  the top edge) is the only decoration on the canvas. It is off under reduced
  motion.

#### 3.3.2 Dark

Warm ink canvas `#15171B`, cream text `#F2EBDD`. Accents lighten; saffron
becomes `--warning`-adjacent amber. Cards sit at 1.09:1 over the canvas and rely
on `--border` at 1.40:1 plus a 1 px inset highlight.

- [3.3.3] Dark never reuses a light hex. If a token only reads in light, it gets
  a dark value.
- [3.3.4] Shadows do not read on dark. Elevation in dark is a 1 px top inset
  highlight (`--glass-highlight`) plus a lighter surface.
- [3.3.5] Images and PDF pages keep their own background; never invert them.

#### 3.3.3 Follow system

- [3.3.6] The stored choice wins; with no choice, the OS decides. The D-01 tests
  cover all three cases.
- [3.3.7] Switching the OS with the app open updates within one frame, without
  a reload and without a flash: `prefers-color-scheme` listener, not a poll.
- [3.3.8] The pre-paint script sets `.dark` and `data-theme` before first paint;
  `color-scheme` follows so native controls match.

#### 3.3.4 High contrast `[PROPOSED]`

A modifier over light or dark, activated by Settings → Appearance → Contrast, or
by `prefers-contrast: more`. It raises the floor to 7:1 for body text and 4.5:1
for non-text.

| Token | HC light | On white | HC dark | On black |
| --- | --- | --- | --- | --- |
| canvas | `#FFFFFF` | — | `#000000` | — |
| text | `#000000` | 21.00:1 | `#FFFFFF` | 21.00:1 |
| muted text | `#3D3D3D` | 10.86:1 | `#CFCFCF` | 13.48:1 |
| primary | `#1B3A6B` | 11.27:1 | `#9EC1FF` | 11.53:1 |
| accent text | `#8A3F00` | 7.52:1 | `#FFB066` | 11.65:1 |
| border | `#6E6E6E` | 5.10:1 | `#8B8B8B` | 6.16:1 |

What changes, token by token:

| Token | Normal | High contrast |
| --- | --- | --- |
| `--background` | paper | pure white / pure black |
| `--foreground` | ink | pure black / pure white |
| `--muted-foreground` | ink-soft | 10.86:1 / 13.48:1 grey |
| `--primary`, `--ring` | indigo | darker indigo / lighter blue |
| `--border` | decorative `--rule` | 5.10:1 grey, so every edge is visible |
| `--card`, `--surface-*` | tinted | flat, separated by border only |
| glass tiers | translucent | forced opaque (`--glass-*-alpha: 100%`) |
| shadows | soft | removed; borders only |
| motion | permitted | still permitted, but no opacity-only fades |
| selection | saffron tint | 2 px border plus bold weight |

- [3.3.9] High contrast never changes layout, only colour, border, and the
  removal of translucency and shadow.
- [3.3.10] The gate gains a third theme entry when this ships; a token added to
  light must be added to high contrast or the gate fails.

#### 3.3.5 Print `[PROPOSED]`

| Rule | Value |
| --- | --- |
| Canvas and text | white `#FFFFFF`, black `#000000` (21:1), muted `#4A4A4A` (8.86:1) |
| Rules | `#9A9A9A` (2.81:1), 0.5 pt |
| Chrome | rail, mobile bar, header, search, buttons hidden |
| Notes | full width, 68ch measure, 11 pt, headings kept with the next block |
| Marks | mono, tabular, never colour-coded: "14/20 (70%) · estimate" |
| Links | printed with the URL in parentheses |
| Cards and shadows | removed; borders become 0.5 pt grey |
| Page break | before each topic heading; `orphans: 3; widows: 3` |
| Estimate label | repeated in the footer of every printed mark sheet |

- [3.3.11] A printed mark sheet always carries "AI estimate — not a school
  mark" in the footer. This is A-14 applied to paper.

---

### 3.4 Typography

Four families, all OFL, all self-hosted (D-03, [5.5]–[5.8]). The font gate
measures them at 106,772 B of a 225,280 B budget.

| Family | Role | Weights shipped | Variable | Forbidden |
| --- | --- | --- | --- | --- |
| **Fraunces** | Display, area titles, course titles, wordmark Latin | 100–900 variable | `wght` | Body text, numbers, controls, long labels |
| **Public Sans** | Interface and body | 100–900 variable | `wght` | Display headlines over 32 px |
| **JetBrains Mono** | Marks, clocks, counts, dates, code, formulas | 100–800 variable | `wght` | Sentences, headings |
| **Tiro Devanagari Hindi** | Wordmark मनन only | 400 | static, 2 glyphs | Any Latin text, any body copy |

- [3.4.1] Fraunces is for reading size 19 px and above. Below that it loses its
  manuscript texture and just looks soft.
- [3.4.2] JetBrains Mono is for values, not labels. "18 min" is mono; "Time
  studied" is Public Sans.
- [3.4.3] Tiro is not a content font in 1.0. Hindi notes, if a learner writes
  them, use the browser's Devanagari fallback and a notice in About.
- [3.4.4] No fifth family. No icon font. No Google Fonts import at build time.

#### 3.4.1 Fallback stacks

`next/font/local` emits a metric-matched fallback (`fraunces Fallback`).
Computed output observed in R-1:
`fraunces, "fraunces Fallback"`. That is the stack.

- [3.4.5] The fallback is generated, never hand-written. `system-ui`, Arial,
  Helvetica and Inter are not design choices and must not appear in a font
  token.
- [3.4.6] `font-display: swap`. A swap may shift one line, never a whole page:
  the metric-matched fallback is why.
- [3.4.7] If the WOFF2 fails to load, the page still reads. That is the only
  acceptable failure mode.

#### 3.4.2 Type scale

Base size is a Settings preference: 15, 16 (default), 17 or 18 px. Sizes below
are in rem at the 16 px base; the base multiplies the whole scale, it does not
replace one step.

| Step | Family | Size / line | Tracking | Weight | Use |
| --- | --- | --- | --- | --- | --- |
| Display | Fraunces | 56 / 60 (3.5rem) | −0.04em | 600 | Wordmark on About, one per screen at most |
| Display S | Fraunces | 44 / 48 (2.75rem) | −0.035em | 600 | Today greeting, empty-state hero |
| H1 | Fraunces | 32 / 40 (2rem) | −0.03em | 600 | Area title |
| H2 | Fraunces | 24 / 32 (1.5rem) | −0.02em | 600 | Section title, card group |
| H3 | Fraunces | 19 / 28 (1.1875rem) | −0.015em | 600 | Card title, course name |
| H4 | Public Sans | 16 / 24 (1rem) | −0.01em | 600 | Panel label, dialog title |
| Body L | Public Sans | 17 / 28 (1.0625rem) | 0 | 400 | Note reading, long prose |
| Body | Public Sans | 16 / 26 (1rem) | 0 | 400 | Default paragraph |
| Body S | Public Sans | 15 / 24 (0.9375rem) | 0 | 400 | Dense lists, descriptions |
| UI | Public Sans | 14 / 20 (0.875rem) | 0 | 500 | Buttons, fields, tabs, nav |
| Small | Public Sans | 13 / 20 (0.8125rem) | 0 | 400 | Metadata, helper text |
| Caption | Public Sans | 12 / 18 (0.75rem) | 0.01em | 500 | Timestamp, count, source |
| Overline | Public Sans | 11 / 16 (0.6875rem) | 0.18em, uppercase | 600 | Area eyebrow, section kicker |
| Code | JetBrains Mono | 13 / 20 (0.8125rem) | 0 | 400 | Inline code, formula |
| Numeral | JetBrains Mono | 13 / 20, `tabular-nums` | −0.01em | 500 | Marks, clocks, counts |
| Wordmark | Tiro | 28 / 32 | 0 | 400 | The मनन mark only |

Rules:

- [3.4.8] One H1 per page. Area title only. A card never uses H1.
- [3.4.9] Prose measure is 68 characters, hard maximum. Notes, tutor answers
  and marking feedback obey it even on a wide screen.
- [3.4.10] Line height never falls below 1.4 on body text and 1.25 on headings.
- [3.4.11] Negative tracking is only for Fraunces at 19 px and above. Body text
  is never tracked in or out.
- [3.4.12] `text-wrap: balance` on H1–H3; `pretty` on paragraphs. No manual
  line breaks for visual balance in copy.
- [3.4.13] Numbers in a column always use `tabular-nums`. A clock that jitters
  is a defect.
- [3.4.14] Minimum readable size is 12 px. The existing `--text-2xs`
  (0.625rem = 10 px) and `--text-micro` (10.88 px) are **below the floor** and
  must not be used for content. They may survive only as a badge glyph metric
  until R-2 removes them.

#### 3.4.3 Multi-script rules

- [3.4.15] Devanagari line height is 1.5 minimum; Tiro's matras must not clip.
- [3.4.16] Mixed Latin and Devanagari in one line keeps the Latin family for
  Latin and lets the browser fall back per glyph. Never set Tiro as the whole
  stack.
- [3.4.17] Syllabus terms keep NESA's spelling and capitalisation even when the
  content style would lowercase them.

---

### 3.5 Spacing, grid and layout

Base unit 4 px. Every gap, pad and size is a multiple.

| Token | Value | Use |
| --- | --- | --- |
| `space-1` | 4 px | Icon to text in a chip |
| `space-2` | 8 px | Tight stacking, button icon gap |
| `space-3` | 12 px | Field inner gap, list row gap |
| `space-4` | 16 px | Default stack, phone gutter |
| `space-5` | 20 px | Card padding (compact) |
| `space-6` | 24 px | Card padding (comfortable) |
| `space-8` | 32 px | Section gap |
| `space-10` | 40 px | Page top padding (phone) |
| `space-12` | 48 px | Page top padding (desktop) |
| `space-16` | 64 px | Empty-state breathing room |
| `space-20` | 80 px | Between major page sections |

#### 3.5.1 Containers and frame

| Context | Width | Notes |
| --- | --- | --- |
| Prose | 68ch (~720 px) | Notes, tutor, feedback |
| Default page | 1152 px (`max-w-6xl`) | PageFrame default |
| Wide page | 1280 px (`max-w-7xl`) | Today split, Insights grid |
| Full bleed | none | Charts at small widths only |
| Phone gutter | 16 px | Below 640 px |
| Tablet gutter | 24 px | 640–1023 px |
| Desktop gutter | 32 px | 1024 px and up |
| Rail expanded | 240 px | Desktop |
| Rail collapsed | 72 px | Icon only |
| Header | 56 px | Sticky, veiled glass, bottom hairline |
| Phone bar | 56 px + safe area | Five items |

- [3.5.1] Content never touches the rail: the frame's left padding is the
  gutter, not a margin inside a card.
- [3.5.2] The split on Today is `0.95fr / 1.05fr` above 1024 px and one column
  below it, plan first.
- [3.5.3] A two-column settings or Insights grid collapses at 1024 px, not at
  768 px: a 900 px screen still fits two readable columns.
- [3.5.4] No horizontal scroll at 320, 390, 768, 1024, 1440 or 1920 px. This is
  tested, not assumed.

#### 3.5.2 Density

| Mode | Row height | Gap | Where allowed |
| --- | --- | --- | --- |
| Comfortable (default) | 44 px | 16 px | Everywhere |
| Compact | 36 px | 12 px | Topic trees, source lists, tables, Insights legends |
| Print | 28 px | 6 px | Print only |

- [3.5.5] Compact never applies to a control below 44 px on a coarse pointer;
  the touch-target rule wins at the same time.
- [3.5.6] Density is a per-view preference, stored with the view. It is not a
  global theme.

---

### 3.6 Radius, borders, elevation, glass, texture

| Token | Value | Use |
| --- | --- | --- |
| `--radius-sm` | `calc(--radius * 0.6)` = 4.8 px | Badge, chip, tiny input |
| `--radius-md` | 6.4 px | Button, field, menu item |
| `--radius-lg` | 8 px (`--radius`) | Card, panel, popover |
| `--radius-xl` | 11.2 px | Dialog, sheet, Today block |
| `--radius-2xl` | 14.4 px | Empty-state hero |
| `radius-full` | 9999 px | Pill, avatar, progress ring |

- [3.6.1] One radius per element. A card with a different radius on two corners
  is a bug.
- [3.6.2] Nested surfaces reduce radius: a 8 px card holding a 6.4 px button,
  never the reverse.

Borders:

| Token | Light | Dark | Use |
| --- | --- | --- | --- |
| `--border` | `--rule` | `#2E323A` | Card edge, divider |
| `--input` | `--rule` | `#3B404A` | Field edge, stronger than a divider |
| Hairline | 1 px | 1 px | Never 2 px except the focus ring and the selection rule |
| Selection rule | 3 px `--saffron` | 3 px `--saffron` | Left edge of a selected row |

Elevation `[PROPOSED]`:

| Token | Light value | Dark value | Use |
| --- | --- | --- | --- |
| `--elev-0` | none | none | Flat row, table |
| `--elev-1` | `0 1px 2px rgb(30 27 22 / 6%)` | `inset 0 1px 0 rgb(255 255 255 / 4%)` | Card, sticky header |
| `--elev-2` | `0 8px 24px -12px rgb(30 27 22 / 18%)` | `inset 0 1px 0 rgb(255 255 255 / 6%)` | Popover, dropdown |
| `--elev-3` | `0 24px 60px -40px rgb(0 0 0 / 90%)` (`--glass-shadow`) | same | Dialog, sheet, palette |

Glass tiers (shipped, measured):

| Tier | Tint alpha | Blur | May carry text |
| --- | --- | --- | --- |
| `glass-frosted` | 72% | 14 px | **No**, decorative only |
| `glass-veiled` | 94% | 18 px | Yes |
| `glass-overlay` | 96% | 22 px | Yes |

- [3.6.3] Frosted is a depth effect behind content, never a container for copy.
- [3.6.4] Without `backdrop-filter`, veiled and overlay become opaque. That is
  the fallback, not a downgrade of the contract.
- [3.6.5] `--scrim-blur` 6 px is the only backdrop blur for a modal scrim. No
  component names a raw blur.
- [3.6.6] Shadows are never the only thing separating two surfaces: pair with a
  hairline.
- [3.6.7] Texture: none. No noise overlay, no paper grain image, no gradient
  mesh. The manuscript feel comes from the palette, the serif and the hairline.
  One ambient wash at the top of the canvas is the whole exception.
- [3.6.8] The one permitted gradient is the mark-gauge fill (`--chart-1` to
  `--primary-ink`) and it must still pass 3:1 at its lightest point.

---

### 3.7 Iconography and imagery

Icons are `lucide-react` only. No second icon set, no emoji as an icon, no icon
font.

| Size | Stroke | Use | Alignment |
| --- | --- | --- | --- |
| 14 px | 2 | Inline with 13 px text, badge | Baseline, 4 px gap |
| 16 px | 2 | Button with label, list row | Centre line, 8 px gap |
| 20 px | 1.75 | Rail, tab bar, page action | 24 px box, optically centred |
| 24 px | 1.75 | Empty state, illustration unit | 32 px box, 12 px gap |
| 32 px | 1.5 | Empty-state hero only | 44 px tile, 16 px gap |

- [3.7.1] Icons inherit `currentColor`. Never set a colour on an icon that
  differs from its label except for a semantic status, where the icon and the
  text share the token.
- [3.7.2] Decorative icons carry `aria-hidden="true"`. An icon that is the only
  label carries `aria-label` on its control, not on the SVG.
- [3.7.3] One metaphor per action across the whole app: review is a notebook
  pen, practice is a pencil, exam is a page with a clock, tutor is a speech
  line, plan is a calendar, insights is a chart, library is a book stack.
- [3.7.4] An icon never appears alone in a rail item at 1024 px and up without
  its label, except in the collapsed state.
- [3.7.5] Flags, avatars and emoji are not part of the interface. There is one
  learner and no social surface.

Imagery:

- [3.7.6] 1.0 ships no photography and no illustration library. The empty
  states use a line icon in a tinted tile, not a drawing.
- [3.7.7] A learner's own images (scans, diagrams) are content, not decoration:
  they keep their aspect ratio, they are never cropped to fit a card, and they
  sit on `--card` with a hairline.
- [3.7.8] If an illustration is added later it must be one continuous line
  drawing in `--ink-soft`, 1.5 px stroke, no fill, no gradient, and it must pass
  the 3:1 non-text contrast rule on paper.

---

### 3.8 Data visualisation

Thirteen metrics, hand-built SVG, no chart library ([16.2]). This section is the
style contract for every chart.

| Element | Rule |
| --- | --- |
| Series | `--chart-1`…`--chart-5` in fixed order; 2 px line, 2 px dot at the last point |
| Area fill | Series colour at 12% alpha, never a second hue |
| Axis line | 1 px `--rule`; no vertical axis line on a sparkline |
| Gridlines | 1 px `--rule` at 60%, horizontal only, 4–6 lines maximum |
| Ticks | JetBrains Mono 11 px, `tabular-nums`, `--muted-foreground` |
| Axis label | Public Sans 12 px, sentence case, `--muted-foreground` |
| Legend | Only with two or more series; 12 px, dot plus label, above the chart |
| Direct label | Preferred over a legend for one series: value at the last point |
| Tooltip | `--card` fill, 1 px `--border`, `--elev-2`, 12 px, value plus date, no arrow |
| Empty chart | No axes. A dashed 1 px `--rule` box with the honest sentence |
| Missing data | A gap in the line, never a zero. A zero is a measurement |
| Hover | Crosshair 1 px `--muted-foreground`, one highlighted point, 120 ms |
| Animation | Line draws 300 ms ease-out on first paint; nothing on update |
| Colour blindness | Series 1 vs 2 differ by shape as well as hue: dot vs square marker |
| Print | Series become black at 0.75 pt; the legend stays |

Number formats:

| Kind | Format | Example |
| --- | --- | --- |
| Minutes | Integer, `min` | `18 min`, `1 h 05 min` |
| Percentage | Integer, `%` | `72%` |
| Mark | Score / total, then percent | `14/20 (70%)` |
| Estimate | Mark plus label | `14/20 · AI estimate` |
| Ratio | `x/y` | `12/20 topics` |
| Date | Day then month | `13 Dec`, `13 Dec 2026` |
| Weekday | Three letters | `Mon` |
| Clock | 24-hour | `14:32` |
| Count | Integer with thin space above 999 | `1 240 cards` |

- [3.8.1] Every chart states its window and denominator in the caption
  ([16.4]), for example "Retention · 30 days · 84 reviews".
- [3.8.2] Fewer than five points: no line, the sentence "Not enough data yet",
  and one line saying what creates the data.
- [3.8.3] No dual-axis chart. Two units means two charts.
- [3.8.4] No pie chart, no 3D, no gradient fill under a line except the 12%
  area above.
- [3.8.5] Sparklines have no axes and no labels; the value sits beside them.
- [3.8.6] Charts are `role="img"` with an `aria-label` that states the trend and
  the numbers, plus a visually hidden table for the same data.

---

### 3.9 Component inventory

Two layers: primitives in `components/ui/`, composed components in the area
they serve. A composed component that three areas need moves to
`components/shared/`.

#### 3.9.1 Primitives (24)

| # | Component | Variants | Sizes | States | Used by |
| --- | --- | --- | --- | --- | --- |
| 1 | Button | primary, secondary, outline, ghost, destructive, link | sm 32, md 40, lg 44 | rest, hover, active, focus, disabled, loading | every surface |
| 2 | Icon button | ghost, outline, solid | 32, 36, 44 | same, plus pressed toggle | rail, header, cards |
| 3 | Input | text, search, number, password | 36, 44 | rest, focus, invalid, disabled, read-only | settings, tutor, forms |
| 4 | Textarea | plain, auto-grow | 3 rows + | same | notes, answers |
| 5 | Select | single, grouped | 36, 44 | open, focus, invalid | course, tag, provider |
| 6 | Combobox | searchable single, multi | 40 | typing, empty, loading | course picker, tag picker |
| 7 | Checkbox | box, with description | 16, 20 | checked, indeterminate, invalid | syllabus points, filters |
| 8 | Radio group | cards, inline | 20 | selected, invalid | theme, self-marking |
| 9 | Switch | — | 20 | on, off, disabled | settings toggles |
| 10 | Slider | single value, stepped | 20 | dragging, disabled | daily goal, spread |
| 11 | Tabs | underline, pill | 36 | selected, focus | material tabs, insights windows |
| 12 | Badge | neutral, primary, success, warning, danger, estimate | sm 20, md 24 | — | labels, counts, estimate |
| 13 | Card | flat, raised, interactive | — | hover, selected | everywhere |
| 14 | Separator | horizontal, vertical | 1 px | — | sections |
| 15 | Dialog | modal, alert | sm 400, md 520, lg 640 | open, closing | confirm, import |
| 16 | Sheet | bottom, right | phone, 420 | open, dragging | More, filters |
| 17 | Popover | anchored | — | open | menus, date, tooltip-rich |
| 18 | Tooltip | label, shortcut | — | open | rail icons, icons only |
| 19 | Dropdown menu | — | 32 item | open, disabled item | row actions |
| 20 | Progress | bar, ring, indeterminate | 4, 6, 44 | value, busy | ingestion, review, marks |
| 21 | Skeleton | line, block, circle | — | shimmer off under reduced motion | every loading state |
| 22 | Toast | info, success, warning, danger, undo | — | enter, exit, paused on hover | save, export, retry |

Missing from R-1 and required: 3 (search variant), 5–8, 10–12, 16–19, 20, 22,
plus `Alert` (23, inline danger/warning with a title and one action) and
`Kbd` (24, 16 px mono key cap).

#### 3.9.2 Composed components (89)

| Group | Components | Notes |
| --- | --- | --- |
| Chrome (6) | AppShell, DesktopRail, SidebarNav, MobileTabBar, MoreSheet, SkipLink | R-1 exists |
| Navigation (4) | CommandPalette, SearchField, SearchResults, Breadcrumb | palette exists |
| Page (5) | PageFrame, PageHeader, SectionHeader, EmptyState, ErrorState | frame/header exist |
| Status (5) | OfflineBanner, SampleBadge, EstimateBadge, UpdateNotice, InstallPrompt | badge exists |
| Data (6) | StatTile, MetricCard, ChartFrame, LineChart, BarChart, Heatmap | R-8 |
| Progress (3) | ProgressRing, CoverageBar, Countdown | R-3, R-5 |
| Today (5) | SessionProposal, NextActionCard, BlockList, BlockRow, DoneTodayStrip | R-1 static |
| Courses (5) | CourseCard, CourseGrid, CourseForm, TopicTree, TopicRow | R-3 |
| Syllabus (4) | SyllabusRow, CoverageSummary, VersionBadge, SyllabusImport | R-3 |
| Library (7) | SourceList, SourceCard, UploadDropzone, IngestionProgress, PdfViewer, TagPicker, BacklinkList | R-4 |
| Notes (4) | NoteEditor, NoteToolbar, MaterialTabs, SaveStatus | R-4 |
| Review (5) | ReviewQueue, ReviewCard, RatingBar, DueCount, ReviewProgress | R-5 |
| Practice (7) | QuestionCard, AnswerComposer, ErrorKindPicker, MarkSheet, CriterionRow, SelfMarkControl, FeedbackPanel | R-5 |
| Exams (5) | ExamCard, PaperTimer, AttemptHeader, AttemptReview, MarkSummary | R-6 |
| Tutor (5) | TutorThread, TutorMessage, CitationChip, TutorComposer, ScopeNotice | R-6 |
| Plan (5) | PlanDay, WeekGrid, ForecastStrip, SpreadControl, BlockChip | R-7 |
| Settings (6) | ThemeControl, ContrastControl, TextSizeControl, GoalControl, KeyVaultForm, DataPortabilityPanel | R-2, R-8 |
| Feedback (3) | ConfirmDialog, UndoToast, InlineAlert | R-2 |

Count: 6+4+5+5+6+3+5+5+4+7+4+5+7+5+5+5+6+3 = **89 composed surfaces**, plus 24
primitives. The list is closed for 1.0: a new component needs a decision entry.

#### 3.9.3 Component rules

- [3.9.1] A primitive never contains product copy. "Save changes" lives in the
  composed component.
- [3.9.2] A primitive takes `className` and `...props`, but never a `style`
  prop for colour.
- [3.9.3] Every interactive primitive forwards `ref` and merges props
  last-wins, per the base-ui pattern already in `components/ui/`.
- [3.9.4] Every list row has one primary action and one overflow action. No row
  has three visible buttons.
- [3.9.5] Loading is a skeleton with the final layout, not a spinner in the
  middle of the page. A spinner is allowed only inside a button.
- [3.9.6] Estimated output (marks, feedback) carries `EstimateBadge` at the
  point of use, in every composed component, without exception.

---

### 3.10 Accessibility conformance

Target: **WCAG 2.2 AA**, verified per surface, not per component library.

| Criterion | Requirement in Manan | Verified by |
| --- | --- | --- |
| 1.4.3 Contrast (text) | 4.5:1 body, 3:1 large | `check:contrast` |
| 1.4.11 Non-text | 3:1 for icons, borders that carry meaning, focus, chart marks | gate plus review |
| 1.4.4 Resize | 200% text with no loss of function | manual, R-8 |
| 1.4.10 Reflow | 320 px wide, no horizontal scroll | `r1-shell.spec` |
| 1.4.12 Text spacing | no clipping at 1.5× line height, 0.12em letter spacing | manual, R-8 |
| 2.1.1 Keyboard | every action reachable without a pointer | Playwright keyboard spec |
| 2.4.3 Focus order | DOM order matches visual order | review |
| 2.4.7 Focus visible | 2 px ring, 2 px offset, never removed | review, axe |
| 2.4.11 Focus not obscured | sticky header never covers the focused row | manual scroll test |
| 2.5.5 Target size | 44×44 on coarse pointers | CSS media query |
| 2.5.8 Target minimum | 24×24 on fine pointers | review |
| 2.5.7 Dragging | a move has a keyboard equivalent (Move to day…) | review |
| 2.2.2 Pause, stop | no auto-advancing carousel; timers pause on request | exam timer review |
| 3.2.6 Consistent help | the same help affordance in the same place on every area | review |
| 3.3.1 Error identification | text message next to the field, not a colour | forms |
| 3.3.3 Error suggestion | say what to do, not only what failed | copy review |
| 3.3.7 Redundant entry | never ask the same thing twice in one flow | flow review |
| 4.1.2 Name, role, value | every control has an accessible name | axe, Testing Library |
| 4.1.3 Status messages | save, export, mark and error announce politely | toast region |

- [3.10.1] The focus ring is `2px --ring` with `2px` offset. On a card it is
  drawn *outside* the card so it is never clipped.
- [3.10.2] `outline: none` without a replacement ring is a defect.
- [3.10.3] Icon-only controls have an `aria-label` with the action, not the
  glyph name: "Open search", not "Magnifier".
- [3.10.4] Regions are landmarks: one `banner`, one `main`, one `navigation`
  per viewport, plus `contentinfo` where a footer exists.
- [3.10.5] Reduced motion removes transforms and opacity fades, not information.
  A card still appears; it just does not slide.
- [3.10.6] Axe runs on all nine routes at 390 and 1440 px with zero critical
  violations before a release.
- [3.10.7] Screen-reader pass, once per release, on Today, Review and Practice:
  NVDA on Windows or Orca on Linux is acceptable; a written script is required.

#### 3.10.1 Focus order per surface

| Surface | Order |
| --- | --- |
| Shell | skip link → rail → header search → main content |
| Today | greeting, proposal controls, next action, blocks, material tabs |
| Review | card front, reveal, rating group, progress |
| Practice | question, answer, error kind, submit, feedback |
| Settings | appearance, accessibility, key, data, danger zone |

---

### 3.11 Content design

| Rule | Do | Do not |
| --- | --- | --- |
| Case | Sentence case for every label, title and button | Title Case, ALL CAPS except an 11 px overline |
| Person | Second person: "your notes", "you studied" | "the user", "we" |
| Verbs | Start with the action: "Add source", "Start review" | "Submission", "Proceed" |
| Length | One sentence per idea, under 90 characters in a control | Paragraphs inside a button |
| Numbers | Numerals always, mono for values | "eighteen minutes" |
| Times | 24-hour, `14:32` | `2:32 PM` |
| Dates | `13 Dec` in a list, `13 Dec 2026` in a record | `12/13/26` |
| Marks | `14/20 (70%)` then the estimate label | A bare percentage |
| Units | `min`, `h`, `cm`, `%`, no space before `%` | `mins`, `percent` |
| Currency | `A$`, never a bare `$` when a price exists | `$` alone |
| Errors | What failed, why, what to do | "Something went wrong" |
| Empty | Why it is empty, what fills it, one button | "No data" |
| Estimate | "AI estimate" in the interface, `isEstimate` in the record | "Marked by Manan" |
| Ellipsis | `…` character, no space before | `...` |
| Quotes | Straight quotes in code, curly in prose | Mixed |
| Syllabus terms | NESA's exact wording | Paraphrase inside a term |
| Abbreviations | Expanded on first use in a view | Unexplained acronyms |
| Tone | Calm, factual, no praise, no gamification (A-07) | "Great job!", streaks as rewards |
| Warnings | Name the consequence before the action | "Are you sure?" alone |

- [3.11.1] The word "estimate" appears wherever a mark does. It is not in a
  tooltip.
- [3.11.2] No exclamation marks in the product. The one exception is the
  learner's own note text.
- [3.11.3] Buttons name the result: "Export all data", not "Submit".
- [3.11.4] Destructive actions restate the object: "Delete this course and its
  12 topics".

---

### 3.12 Design review checklist

Run this on every screen before it is called done. A "no" is a blocker, not a
note.

**Colour and theme**

- [ ] Every colour comes from a semantic token; no hex in a component.
- [ ] The screen is checked in light, dark and follow-system.
- [ ] No forbidden pairing appears (3.2.5).
- [ ] Saffron is a fill, a rule or a short accent label — never body text.
- [ ] Selected, hover, focus, invalid and disabled are all visible.

**Type**

- [ ] One H1, in Fraunces, 32/40.
- [ ] Values are mono with `tabular-nums`; labels are Public Sans.
- [ ] No text below 12 px.
- [ ] Prose stops at 68ch.
- [ ] Devanagari only in the wordmark.

**Layout**

- [ ] No horizontal scroll at 320, 390, 768, 1024, 1440 and 1920 px.
- [ ] The frame's gutters match the breakpoint table.
- [ ] Compact density is off on touch targets below 44 px.
- [ ] Nothing overlaps the sticky header when focused.

**Components and states**

- [ ] Empty, loading, error and offline states exist and are written, not
  sketched.
- [ ] Skeletons match the final layout.
- [ ] Every list row has one primary and one overflow action.
- [ ] Estimates carry `EstimateBadge` at the point of use.

**Motion**

- [ ] Only `lib/motion.ts` variants and CSS motion tokens; no inline curve.
- [ ] Transition names properties; no `transition: all`.
- [ ] Reduced motion removes movement, not content.
- [ ] Nothing animates longer than 300 ms on a working surface.

**Accessibility**

- [ ] Tab reaches every control in visual order; focus is visible on all.
- [ ] Icon-only controls have action labels.
- [ ] Errors are text, not colour.
- [ ] Axe shows zero critical violations.
- [ ] A screen reader can read the primary task end to end.

**Content**

- [ ] Sentence case, second person, action-first verbs.
- [ ] Numbers, dates, times and units follow 3.11.
- [ ] Empty and error copy says why and what to do.
- [ ] No exclamation marks, no praise, no gamification.

**Print** (mark sheets and notes only)

- [ ] Chrome hidden, black on white, 11 pt.
- [ ] Estimate footer present.
- [ ] Headings not orphaned from their block.

---

### 3.13 Known defects and open questions

| # | Item | Owner action |
| --- | --- | --- |
| 1 | `text-saffron-ink` used in `page-frame.tsx`, token missing | Add `--saffron-ink: #7A3A05` and a gate pairing in R-2 |
| 2 | SPEC records saffron-on-cream as 4.24:1; measured 4.17:1 | Correct SPEC §5.1 |
| 3 | Two motion token sets (`--duration-*` and `--motion-*`) | Collapse to one in R-2; `lib/motion.ts` reads the second |
| 4 | `--text-2xs` (10 px) and `--text-micro` (10.88 px) below the 12 px floor | Remove from content; keep only a glyph metric if needed |
| 5 | Landing-only CSS (`.landing-ambient`, `.scroll-preview`) still in `globals.css` after the page was deleted | Delete dead CSS in R-2 |
| 6 | No `--saffron-ink`, no `--elev-*`, no high-contrast block yet | Add with gate entries before R-3 |
| 7 | One visual pass by eye has happened (Today at 390/1440, Settings at 390) | Nine routes, two themes, three widths still need a visual review |
| 8 | `[PROPOSED]` values here are not in code | Owner approves before use |

Open questions for the reviewer:

1. Is `#7A3A05` the right saffron text colour, or does the darker `#713300`
   read better against cream at 15 px?
2. Does high contrast belong in 1.0 or 1.1? It is specified here because WCAG
   1.4.3 is met without it, but `prefers-contrast` users have no answer today.
3. Print: is a printed mark sheet a 1.0 feature for a school learner, or noise?
4. Should the rail collapse state persist per device? The shell does not store
   it today.
