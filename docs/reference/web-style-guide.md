# Web Style Guide

This guide defines the shared visual language for every web surface in the da2
organization — the **dashboard**, **carapost** (mail server + operator console),
and the default **workers** that ship a UI. The goal is a single, recognizable look and feel:
open any of them and it is obviously part of the same system.

This document is the **source of truth**. The stylesheet
[`shared/web/da-web.css`](../../shared/web/da-web.css) is the rendered artifact —
the canonical implementation of everything below. When the guide and the CSS
disagree, the guide wins; regenerate the CSS to match. Each app carries its own
committed copy of `da-web.css` (they deploy independently), so a token change
here means re-copying the file into each app.

## Design principles

> **2026-10-11 redesign — the Production Call Sheet.** The operator found the
> previous surfaces "very confusing & impenetrable for a new user" and
> commissioned a full redesign through impeccable (direction contract:
> `.impeccable/surfaces/src-server-dashboard.md`; product truth: `PRODUCT.md`).
> The world: **your Workers are a crew and every page is today's call sheet** —
> who is on, in what role, since when, what changed since you last looked, and
> what you must sign off. The colour mechanics below (OKLCH primitives,
> `light-dark()` semantics, oklab mixing, measured contrast) are kept; the shell,
> type, density and vocabulary are new.

1. **Legible, not annotated.** A page is legible through what it shows —
   plain labels, the status ladder, honest empty and failure states — not
   through standing explanation. Every page opens with a **page head**: its
   title and its figures. **No standing hints or callouts** (operator,
   2026-10-13, "a cleaner look"): no page ledes, no section intros, no
   explainer cards, no "Same as the CLI" lines. Words that remain earn their
   place by reporting state — *why* a table is empty, *what* failed and the
   remedy, the consequence of the button you are about to press. A page may
   keep one lede only to name its subject (a domain's FQDN, a transcript's
   run). Domain terms (Worker, grant, hold, vow, connector) stay — they are
   real — and a `title` tooltip may define one on hover.
2. **Two sections, two shells.** Every surface sits in the same shell: an **ink
   rail** on the left carrying the **domain switcher**, one unlabelled nav
   group, and one quiet aside link to the other shell. The **main view**
   carries the **User** items (working *with* Workers) and the aside **Admin**;
   **Admin** (running the machinery) is its own subroute, `/admin/…`, whose
   rail opens with an `admin` wordmark, carries the Admin items, and ends with
   the aside **← Home**. The dashboard's rail has no da button and no wordmark
   on the main view (retired 2026-10-16; a logo is to come). A newcomer stays
   in the main view and never meets the admin vocabulary.
3. **Two themes, both first-class.** Light (a near-white page, the call sheet on
   a desk) and dark (graphite) are designed and checked together. Dark remains
   the default when no preference exists.
4. **Tokens, not hex.** Every colour, radius, and font is a CSS custom
   property; app CSS consumes semantic tokens only.
5. **One token set, resolved per theme** through `light-dark()`. A component
   that needs a theme branch is a missing token.
6. **One production blue.** `--accent` carries primary actions, links,
   selection and the active nav item. Other hues are **semantic** only: status
   (green/amber/yellow/red) and the **revision tints** (principle 7).
7. **Revision tints mark change.** As on a call sheet's coloured revision
   pages, a row or card that changed **since you last looked** carries a
   revision tint — yellow *started*, pink *asked you*, blue *stopped* — plus a
   small `rev` chip, and clears once seen. It is the system's signature and its
   only decorative colour; it never encodes steady state (that is status).
8. **Tables are the call sheet.** Collections of things (Workers, sessions,
   grants, approvals, services) are ruled tables with tabular figures, grouped
   by uppercase **group rows** (e.g. by role) — not grids of identical cards.
   Cards are for a single subject (a Worker's detail, a Needs-you ask).
9. **Status is tinted fill plus semantic ink** (unchanged from the previous
   guide): `background: var(--ok-bg); color: var(--ok)`, ≥4.5:1 in both themes.
10. **Monospace means machine value** — ids, mailboxes, ports, paths, and CLI
    verbs. Never body copy.
11. **Every action has a CLI verb — the page does not recite it.** CLI parity
    is a product promise kept by the CLI ([surface-parity](surface-parity.md)):
    every UI action has its `da`/`dfleet` verb. Pages no longer print the verbs
    (CLI hints were removed 2026-10-13); a control's `title` tooltip may name
    its verb.
12. **The shared stylesheet needs no build step.** `da-web.css` is plain CSS
    plus self-hosted font files; it drops into Flask, Go, or a React/Vite
    bundle. Individual apps may have their own build (carapost's console and
    the Command Center's React bundle do); the shared layer may not require one.
13. **Controls are quiet at rest, never hidden.** At most one filled control
    per group; destructive controls coloured by ink; nothing hides until hover.

## Color tokens

Color is declared in **two layers**, and the distinction matters:

- A **primitive** is a raw value on a scale (`--n-700`, `--blue-500`). Primitives
  are theme-agnostic and have no meaning. **App CSS must never reference a
  primitive.**
- A **semantic token** names a role (`--surface`, `--text-dim`, `--ok`) and
  resolves to a different primitive per theme via `light-dark()`. This is the
  only layer components consume.

This split is what makes one component definition serve both themes.

### Primitive ramp

Primitives are authored in **OKLCH**, whose lightness axis is perceptually
uniform. The call-sheet neutrals are **paper and ink, not slate** (finish review
2026-10-11): the light end is the call sheet's warm-neutral paper (`--n-50` is
`#f7f7f5`, hue 106 at near-zero chroma — paper, not cream), the dark end is its
ink (`--n-900` is `#17191c`) and the dark theme's ground is **graphite**
(`--n-850`, `#1c1e21`), with the rail one clear step darker (`--n-950`) so it
reads as a band in both themes. Every pairing below is measured: light text
16.4:1, dim 7.0:1, muted ≥5.2:1 on every surface; dark text ≥11:1, dim ≥5.6:1,
muted ≥4.8:1; control outlines ≥3:1 against bg and surface (2.8–2.9:1 on
`--surface-2`).

| Token     | Value                    | | Token       | Value                   |
| --------- | ------------------------ |-| ----------- | ----------------------- |
| `--n-0`   | `oklch(100%  0     0)` || `--n-550`   | `oklch(50%   0.007 258)` |
| `--n-50`  | `oklch(97.5% 0.003 106)` || `--n-600`   | `oklch(43%   0.007 258)` |
| `--n-75`  | `oklch(96.5% 0.003 106)` || `--n-700`   | `oklch(36%   0.007 258)` |
| `--n-100` | `oklch(95%   0.003 106)` || `--n-750`   | `oklch(31.5% 0.007 258)` |
| `--n-200` | `oklch(90%   0.004 106)` || `--n-775`   | `oklch(29%   0.007 258)` |
| `--n-300` | `oklch(83%   0.005 106)` || `--n-800`   | `oklch(27%   0.007 258)` |
| `--n-350` | `oklch(65%   0.006 258)` || `--n-850`   | `oklch(23.4% 0.007 258)` |
| `--n-400` | `oklch(74%   0.006 258)` || `--n-900`   | `oklch(21.3% 0.007 258)` |
| `--n-450` | `oklch(70%   0.006 258)` || `--n-950`   | `oklch(15.5% 0.007 258)` |
| `--n-500` | `oklch(57%   0.007 258)` || | |

Revision-tint primitives (principle 7) — paper colours, used only as low-alpha
row/card tints, never as ink:

| Token          | Value                    | Meaning (since you last looked) |
| -------------- | ------------------------ | ------------------------------- |
| `--rev-yellow` | `oklch(87% 0.13 95)`     | started / came on               |
| `--rev-pink`   | `oklch(80% 0.09 0)`      | asked you something             |
| `--rev-blue`   | `oklch(80% 0.07 235)`    | stopped / went off              |

Hue-bearing primitives. The light-theme members sit **near** `L≈52%`, but
deliberately not at an identical lightness:

| Role   | Light primitive                  | Dark primitive                   |
| ------ | -------------------------------- | -------------------------------- |
| blue   | `--blue-600 oklch(51.7% 0.197 265)` (production blue `#2d5bd7`) | `--blue-400 oklch(74% 0.14 250)` |
| green  | `--green-700 oklch(49% 0.14 152)`| `--green-400 oklch(80% 0.16 152)`|
| amber  | `--amber-700 oklch(50% 0.10 88)` | `--amber-400 oklch(84% 0.15 82)` |
| yellow | `--yellow-700 oklch(48% 0.11 100)` | `--yellow-300 oklch(90% 0.18 102)` |
| red    | `--red-700 oklch(53% 0.20 25)`   | `--red-400 oklch(72% 0.17 20)`   |

> **Why amber is at hue 88, not 70.** At hue 70 the light-theme warn resolved to
> `#915700` — an orange-brown that an operator reading a page of alerts could not
> reliably tell apart from the red `--bad` beside it, which is the one distinction
> a severity color exists to make. Hue 88 resolves to `#7b5f06`: recognisably
> yellow rather than orange, and it *measures better* (4.76:1 on its own fill
> against 4.67:1). It is not a brighter yellow because it cannot be — WCAG
> luminance weights green heavily, so on a light page any ink yellow enough to
> look like a highlighter falls below 4.5:1 against white. **A light-theme yellow
> that reads as yellow is carried by the tinted fill, not by a bright ink.** The
> dark theme already sat at hue 82 and needed no change.
>
> **Why yellow exists next to amber.** Amber is the *transitional/warning*
> hue, and (see above) its light-theme ink deliberately reads restrained. The
> **acknowledged** state (`--attn` below) needs the opposite: something is
> *live and known* — a public service the operator has explicitly accepted —
> and it must be unmistakably brighter than amber while never being confused
> with red. `--yellow-300` is the highlighter yellow that carries that state's
> **fill** in both themes; `--yellow-700` is the darkest-yellow ink that still
> reads as yellow, for the light theme where a bright ink cannot clear 4.5:1.
>
> **Why they are not all the same L.** OKLCH lightness is perceptually uniform;
> WCAG contrast is not — it is computed from *relative luminance*, which weights
> green far more heavily than blue. At a uniform `L=52%`, green measured only
> **4.23:1** against its own badge fill while blue measured comfortably over
> 5:1. Each light-theme `L` above is therefore the **lightest value that still
> clears 4.6:1** against its own tinted fill, against `--surface-2`, and against
> white. These are measured values. **If you change a hue or chroma, re-measure
> — do not assume the lightness carries over.**

### Semantic tokens

Each is declared once as `light-dark(<light>, <dark>)`.

#### Surfaces

| Token             | Light     | Dark      | Role                                    |
| ----------------- | --------- | --------- | --------------------------------------- |
| `--bg`            | `--n-50`  | `--n-850` | Page background                         |
| `--surface`       | `--n-0`   | `--n-800` | Cards, table body                       |
| `--surface-2`     | `--n-100` | `--n-750` | Table header, stat tiles, wells         |
| `--hover`         | `--n-75`  | `--n-775` | Row / interactive hover                 |
| `--border`        | `--n-200` | `--n-750` | Borders and dividers                    |
| `--border-strong` | `--n-300` | `--n-700` | Hover/active borders, emphasised edges  |
| `--border-control` | `--n-350` | `--n-500` | **The outline of an interactive control** |

> **Why controls need their own border token.** `--border` is tuned for
> *dividers* — table rules, card edges — where being quiet is the point. Reused
> on a button it measured **1.26:1** in light and **1.17:1** in dark: the
> outlines were, in the operator's words, not visible. WCAG 1.4.11 requires
> **3:1** for the visual boundary of an interactive component, and
> `--border-control` is solved for exactly that on both themes. Buttons, inputs,
> selects, textareas and chips use `--border-control`; dividers keep `--border`.
> **Never outline a control with `--border`.**

Note the ramp inverts direction between themes while the **roles** stay ordered:
in dark, `--surface` is lighter than `--bg` (a card lifts off the page); in
light, `--surface` is *whiter* than `--bg` for the same reason. `--hover` sits
between `--surface` and `--surface-2` in the light theme so a hovered row never
collides with the table header — the surface-ramp constraint holds in both
directions.

#### Text

| Token          | Light     | Dark      | Role                                   |
| -------------- | --------- | --------- | -------------------------------------- |
| `--text`       | `--n-900` | `--n-100` | Primary text (≥13:1 on `--bg`)         |
| `--text-dim`   | `--n-600` | `--n-400` | Secondary text, labels (≥7:1 on `--bg`)|
| `--text-muted` | `--n-550` | `--n-450` | Tertiary / meta text (≥4.5:1 on **every** surface it lands on, not just `--bg`) |

#### Rail (the shell)

The rail is ink in **both** themes — the call sheet's dark header strip — so it
does not invert; in dark it sits one step darker than `--bg`.

| Token            | Light     | Dark      | Role                                  |
| ---------------- | --------- | --------- | ------------------------------------- |
| `--rail-bg`      | `--n-900` | `--n-950` | Rail fill                             |
| `--rail-text`    | `--n-100` | `--n-100` | Nav items, the `admin` wordmark (≥12:1 on rail) |
| `--rail-dim`     | `--n-400` | `--n-400` | Rail meta (≥5:1); group labels when a rail has more than one group |
| `--rail-hover`   | `--n-800` | `--n-850` | Nav item hover, rail borders          |
| `--rail-active`  | `--accent` fill + `--on-accent` ink | same | The current page's nav item |

#### Revision tints

```css
--rev-started: color-mix(in oklab, var(--rev-yellow) 34%, var(--surface));
--rev-asked:   color-mix(in oklab, var(--rev-pink)   34%, var(--surface));
--rev-stopped: color-mix(in oklab, var(--rev-blue)   36%, var(--surface));
```

Body text on every tint keeps ≥7:1 (light) and ≥7:1 (dark — the mix toward a
dark surface yields a dim tint, not a bright one). A tinted row also carries the
`rev` chip so the change is not carried by colour alone.

#### Accent + status

| Token       | Light          | Dark          | Role                                   |
| ----------- | -------------- | ------------- | -------------------------------------- |
| `--accent`  | `--blue-600`   | `--blue-400`  | Links, primary buttons, focus ring     |
| `--accent-2`| `--blue-500`   | `--blue-500`  | Accent hover / pressed                 |
| `--ok`      | `--green-700`  | `--green-400` | Running, healthy, success, pass        |
| `--warn`    | `--amber-700`  | `--amber-400` | Starting, expiring, hold, degraded     |
| `--attn`    | `--yellow-700` | `--yellow-300`| **Acknowledged risk** — live and known: a state the operator has explicitly accepted (e.g. an acknowledged public service). Louder than `--warn`, never confusable with `--bad` |
| `--bad`     | `--red-700`    | `--red-400`   | Stopped, failed, expired, error, block |

#### Status fills

Derived, not authored — each is a low mix of its status color into the *current*
surface, so it adapts to whichever theme and whichever surface it lands on:

```css
--ok-bg:     color-mix(in oklab, var(--ok)     14%, var(--surface));
--warn-bg:   color-mix(in oklab, var(--warn)   16%, var(--surface));
--attn-bg:   color-mix(in oklab, var(--yellow-300) 40%, var(--surface));
--bad-bg:    color-mix(in oklab, var(--bad)    14%, var(--surface));
--accent-bg: color-mix(in oklab, var(--accent) 12%, var(--surface));
```

> **`--attn-bg` mixes the bright primitive, not the semantic ink — and at
> 40%, not ~15%.** Bright yellow *is* this state's identity, and in the light
> theme the semantic `--attn` ink is necessarily dark (see the primitives
> note) — mixing it would produce a khaki wash indistinguishable from
> `--warn-bg`. The fill therefore mixes `--yellow-300` in both themes, hot
> enough to read as highlighter yellow at a glance. Measured: ink on fill
> **5.81:1** light / **5.24:1** dark, and ≥4.5:1 on `--surface-2` in both.
> This is the one sanctioned exception to "fills derive from their status
> color"; it does not license app CSS to touch primitives.

> **Mix in `oklab`, never in `oklch`.** `oklch` interpolates the *hue angle*, and
> mixing a blue (h≈254) toward a near-neutral whose hue is undefined or near 0
> takes the short path around the hue wheel — through magenta. The result is a
> visibly pink "blue" tint. `oklab` is rectangular and has no hue axis to travel,
> so it blends toward the surface without an excursion. This is a real defect
> that was observed and fixed during the refresh, not a stylistic preference.

### Ink-on-fill

`--on-accent`, `--on-ok`, `--on-warn`, `--on-bad` name the ink for text sitting
on a **solid** status or accent fill. Per principle 9 this is the exception,
reserved for controls that must be loud: the primary button, and count badges
that signal something is blocked (a held MCP call). Each resolves per theme —
on a light page the ink is white-ish, on a dark page it is near-black — because
the fill itself changes lightness between themes.

State badges do **not** use these. They use the tinted `--*-bg` fills above.

> **Semantic mapping is fixed.** Green always means healthy/running, amber always
> means transitional/warning, yellow always means acknowledged risk (live and
> known), red always means failed/stopped/unacknowledged — in both themes.
> Do not repurpose `--ok` as a decorative accent or use `--accent` (blue) to
> signal success. `--attn` is reserved for explicitly-acknowledged states; it
> is never a softer red or a louder warning.

## Elevation

Depth comes from the surface ramp first and shadow second. Shadows are two-layer
(a tight contact shadow plus a wider ambient one) and near-invisible in the dark
theme, where the surface ramp already carries the depth.

| Token         | Role                                                       |
| ------------- | ---------------------------------------------------------- |
| `--shadow-xs` | Resting buttons, stat tiles — a hairline of separation     |
| `--shadow-sm` | Cards, tables                                              |
| `--shadow-md` | Lifted/hovered cards, popovers, modals                     |

Never use a shadow to convey status, and never stack a shadow on an element that
is already distinguished by a border *and* a surface change.

## Theming contract

Every app that adopts this guide implements the same three-state control:
**system** (follow the OS), **light**, **dark**.

1. **Declare `color-scheme: light dark` on `:root`.** This is what enables
   `light-dark()` and makes native controls, scrollbars, and form widgets follow
   the theme without further styling.
2. **The operator's explicit choice is stored** in `localStorage` under the key
   `da-theme`, with the value `light` or `dark`. Absent that key, the OS
   preference wins; absent both, dark is the default.
3. **The choice is applied as `data-theme` on `:root`**, which sets
   `color-scheme` to a single value and thereby pins `light-dark()`. Components
   never read `data-theme`.
4. **Apply it before first paint.** The script that reads `localStorage` and sets
   `data-theme` runs **synchronously in `<head>`**, before any body content. If
   it runs at the end of the body or on `DOMContentLoaded`, a dark-theme operator
   gets a white flash on every navigation.
5. **The toggle is in the rail foot** (top bar when collapsed), and shows the
   icon for the theme it will switch *to*.
6. Where the browser supports it, wrap the switch in `document.startViewTransition`
   so the repaint cross-fades. This is progressive enhancement — the toggle must
   work without it.

Because the theme is per-operator local state and every surface is behind the
same auth boundary, no server round-trip is involved.

### Accessibility floor

These are requirements, not aspirations, and they are checked **in both themes**:

- Body text ≥7:1 against its surface; meta text and disabled controls ≥4.5:1.
- Every state badge's ink ≥4.5:1 against its own tinted fill.
- Status is **never** carried by color alone — every badge pairs its color with
  a word (`running`, `stopped`), and the state dot is an adjunct to a label, not
  a replacement for one.
- One focus treatment everywhere: a 2px `--accent` outline at 2px offset, via
  `:focus-visible`. Never remove an outline without replacing it.
- All motion respects `prefers-reduced-motion: reduce`.

## Typography

- **Sans (UI and body):** **Public Sans** (variable, 400–700), self-hosted —
  token `--font-sans`, falling back to `system-ui, sans-serif`. A sturdy,
  plain-spoken grotesk: the type of a well-run production office, never a
  display costume.
- **Mono:** **JetBrains Mono** (400/500), self-hosted — token `--font-mono`.
  Machine values only (principle 10).
- Font files live in `shared/web/fonts/` (`public-sans-var.woff2`,
  `jetbrains-mono-400.woff2`, `jetbrains-mono-500.woff2`) and are copied beside
  each app's `da-web.css` under `fonts/`. `da-web.css` declares the
  `@font-face` rules with relative URLs (`fonts/…`). Never load a hosted font
  stylesheet: these pages run on loopback and private networks.
- **Scale** (rem at the browser's 16px root; body text is 15px): page title 1.75rem/700/-0.01em; section
  title (`h2`) 1.125rem/700; card title 1rem/700; body 1rem/1.5; table text
  0.933rem/1.4; **labels** (table headers, group rows, rail group labels)
  0.75rem (12px)/600 uppercase, letter-spacing 0.06em. Nothing functional below 12px.
- **Figures:** every count, cost, time and duration is set with
  `font-variant-numeric: tabular-nums` so columns align like a call sheet's.

## Spacing, radius, layout

- **Spacing** on a 4px base: 4 / 8 / 12 / 16 / 24 / 32 / 48px. More space above
  a heading than below it.
- **Radius:** `--radius-sm 6px` (buttons, inputs, chips), `--radius 8px`
  (cards, tables), `--radius-lg 12px` (popovers, modals). Tables keep square
  inner rules.
- **Page shell** (`.shell`, on `<body>` — or on the root wrapper in a React
  app, which renders inside `#root`): a CSS grid of **rail** (`232px`) + **main**. The
  rail is sticky, full height. Main is padded `24px 32px`, content capped at
  `1440px`. Main stacks: **page head** → optional toolbar (filter + actions) →
  the primary table/content, with an optional **side column** (`340px`) for
  the Needs-you card on overview pages; at ≤1280px it stacks **above** the
  content, top-aligned, so what needs you is read first.
- **Below 960px** the rail collapses to a top bar (da button, domain switcher,
  a menu button that opens the nav as a sheet); tables scroll horizontally inside their own container
  (never the page).

## Component vocabulary

Shared class names, defined in `da-web.css`. Adopt them rather than inventing
per-app equivalents.

| Component | Classes | Notes |
| --------- | ------- | ----- |
| Shell | `.shell`, `.rail`, `.main` | Rail + main grid (see layout). |
| Rail brand | `.rail-brand`, `a.logo-mark` (the da button), `.logo-word` | Optional. The dashboard's main view has none; its Admin shell is the wordmark `admin` alone; carapost keeps the da button and `carapost`. |
| Domain switcher | `.domain-switcher` (a `<details>`), `.domain-switcher summary`, `.domain-menu`, `.domain-menu a`, `.domain-menu .current`, `.domain-menu .fleet-link` | See [domain switcher](../architecture/domain-switcher.md). Mono domain name; opens a menu of domains + **Manage fleet…**. |
| Rail nav | `.rail-nav`, `.rail-group` (an `h2` label only when there is more than one group), `.rail-nav a`, `a[aria-current="page"]`, `.nav-count`, `a.rail-aside` | One group per shell: the User items on the main view, the Admin items under `/admin/`. `.rail-aside` is the one quiet dim link at the end of the nav that crosses to the other shell (**Admin** / **← Home**); never current. `.nav-count` is a small count pill (yellow `--rev-yellow` fill, ink text) — e.g. Needs you 2. |
| Rail foot | `.rail-foot` | Refresh cluster + theme toggle, bottom of the rail. |
| Page head | `.page-head`, `.page-title` (`h1`), `.page-lede` (only to name the subject — a FQDN, a run), `.page-meta` with `.meta-fig` (`strong` figure + label) | Bottom rule 2px `--text`. Meta figures are tabular and right-aligned. No eyebrow/kicker above the title. |
| Quiet line | `.more-line`, `.note` | A dim line under a table carrying state, not instruction: "16 more are off · All Workers on Team →"; a transcript's "thinking blocks are left out". |
| Toolbar | `.toolbar`, `.toolbar input[type=search]`, `.toolbar-actions` | Filter left, actions right. |
| Buttons | `.btn` + `.btn-primary` / `.btn-secondary` / `.btn-danger`, `.btn-sm`, `.btn-icon` | Primary = accent fill, the only filled button in a group. Danger is red **ink**, tinted on hover. |
| Tables | `table` / `.data-table`, `th`, `td`, `tr.group-row`, `tr.rev-started` / `.rev-asked` / `.rev-stopped`, `.rev-chip` | Ruled call-sheet table: `--surface-2` header, uppercase group rows, revision-tinted changed rows with a `rev` chip. |
| Row actions | `.row-actions` | Always visible; muted at rest. |
| Needs-you | `.needs`, `.ask`, `.ask-kind`, `.ask-body`, `.ask-actions` | A card listing open asks; each ask names its kind in a label line, the request in a sentence, and its decision buttons inline. |
| Cards | `.card`, `.card h2` | Single-subject panels. Never nested. |
| Forms | `label`, `input`, `select`, `textarea`, `.form-hint`, `.form-error` | `--border-control` outline, accent focus. |
| State badge | `.badge` + `.badge-ok/-warn/-attn/-bad/-muted`, legacy `.state-*` | Tinted fill + status ink, leading dot, always with a word. |
| State dot | `.state-dot` + `.dot-*` | Inline adjunct to a word, never alone. |
| Spend bar | `.spend`, `.spend i` | Spend vs cap; fill `--accent`, turns `--warn` at the budget warn tier (≥75%), `--bad` ≥100%. |
| Chips | `.chip`, `.chip.active` | Filter toggles. |
| Segmented control | `.seg` (`role=tablist`), `.seg-btn[aria-selected]`, `.seg-count`, `.seg-panel` | Switches between a page's panels (a record's History · Notifications · Audit; Access's five registries). Counts are tabular; the selected count takes the accent. |
| Kind badge | `.kind-badge` | What sort of thing a card or row is (Access request, Run, Mail in) — neutral fill, never a status colour, never an eyebrow above a heading. |
| Mono sub-line | `.mono-sub` | The machine value (grant name, id) beneath its plain-words label. |
| Screen-reader only | `.sr-only` | Labels a control that is visually self-evident. |
| Banner | `.banner` + `.ok/.warn/.bad` | One-line health summary. |
| Toast | `.toast` + `.toast-success/-error` | Transient feedback. |
| Modal | `dialog`, `.modal-actions` | Destructive confirmation only. |
| Refresh cluster | `.refresh-cluster`, `.refresh-meta`, `.refresh-btn` | In the rail foot: "Updated 2:49 PM · auto every 10s" + refresh. |
| Empty state | `.empty` | Says what would appear here and the one action that makes it appear. |

### The da button

A companion surface (carapost) begins its rail (or, collapsed, its top bar)
with the **da button**: the `--accent` `.logo-mark` square labelled **`da`**,
linking to the main caravan page (`http://localhost:8028/`), with a wordmark
beside it naming the surface and linking its own home. The two are separate
links, never nested. **The dashboard itself carries neither** since
2026-10-16 (operator: "no da button at top nav, will fix logo later"): its
main view's rail starts at the domain switcher, and its Admin shell starts
with the wordmark `admin` alone.

```html
<div class="rail-brand">
  <a class="logo-mark" href="http://localhost:8028/" title="da — home">da</a>
  <a class="logo-word" href="/">carapost</a>
</div>
<details class="domain-switcher">
  <summary><span class="mono">dev.rockpool.cc</span></summary>
  <div class="domain-menu"> … </div>
</details>
```

The **domain switcher** replaces the old `.domain-chip`: it still names the
installation's domain (mono, identity not health), and is now a menu. Omitted
entirely when the domain is unknown.

## How an app adopts the guide

1. **Copy** `da-web.css` into the app's static assets (e.g. `static/da-web.css`,
   `web/public/da-web.css`, or a Go string constant). The canonical file is
   bind-mounted into every devcontainer at **`/shared/web/da-web.css`** (read
   only), so inside a worker you can `cp /shared/web/da-web.css` straight into
   your static dir to pick up the current version.
2. **Link it first**, before any app-specific stylesheet:
   ```html
   <link rel="stylesheet" href="/static/da-web.css">
   <link rel="stylesheet" href="/static/app.css">   <!-- optional, app-specific -->
   ```
   For a Go server that emits inline HTML, paste the token `:root` block and the
   components you use into the page's `<style>`. For React/Vite, `import` the CSS
   in the entry module before app styles.
3. **Map existing markup** onto the shared class names, or add the tokens and let
   `da-web.css` restyle the plain `table` / `input` / `button` / `.card`
   elements it already targets by tag.
4. **Replace hard-coded hex** in app CSS and inline styles with `var(--…)`
   tokens. Any surviving hex is a bug in *both* themes: it cannot follow either
   one. Inline `style="…"` attributes are the usual hiding place — the token
   layer cannot reach them.
5. **Implement the theming contract** — `color-scheme` on `:root`, the
   `da-theme` key, the head script, the toggle in the rail foot.
6. **Adopt the shell** — rail with the da button, domain switcher, one nav
   nav; a page head on every page (see "Component vocabulary").
6a. **Copy the fonts** — `shared/web/fonts/` beside `da-web.css` as `fonts/`.
7. **Keep the semantic mapping** — green healthy, amber transitional, yellow
   acknowledged, red failed.
8. **Check both themes** before calling the adoption done.

The **da2 dashboard** (`src/server/dashboard/`) is the reference implementation:
it links `da-web.css` first and keeps only genuinely dashboard-specific rules in
its own `static/style.css`. When in doubt about how something should look, look
there.

> **Keeping the copies honest.** Because each app commits its own copy, copies
> drift silently — this has already happened (see issue #49). A copy that is
> behind the canonical file is a bug, not a variant. Re-copy from
> `/shared/web/da-web.css` rather than hand-patching a local copy, and never
> edit an app's `da-web.css` in place: edit this guide, re-render the canonical
> file, then re-copy.

## Do / Don't

- **Do** reserve mono for values a human copies. **Don't** set detail lists,
  descriptions, or paragraphs in mono.
- **Do** tint status fills against the current surface and ink them with the
  status color. **Don't** use a solid fill with inverted ink for a badge — it
  cannot survive both themes.
- **Do** mix colors in `oklab`. **Don't** mix in `oklch` — hue interpolation
  will route a blue through magenta.
- **Do** keep one blue accent. **Don't** introduce a decorative hue beyond the
  three revision tints — and use those only for "changed since you last looked".
- **Do** open every page with its title and figures, and let state speak.
  **Don't** add ledes, section intros, explainer cards or CLI lines — standing
  explanation is clutter the operator reads once and skips forever.
- **Do** list collections as grouped tables. **Don't** build pages from grids
  of identical cards, and never nest cards.
- **Do** make each surface layer distinct. **Don't** let table headers, rows,
  and hover states collapse into one another — check this in *both* themes,
  since a ramp that separates cleanly in dark can flatten in light.
- **Do** let exactly one control in a group carry a fill. **Don't** fill every
  button in a row — it drowns out the status colors that actually mean
  something.
- **Do** keep actions visible at rest and quieten them with muted ink.
  **Don't** hide controls until hover.
- **Do** consume semantic tokens. **Don't** hard-code hex, and **don't**
  reference a primitive (`--n-700`, `--blue-400`) from app CSS — primitives do
  not change between themes, so a component that reads one is pinned to whichever
  theme it was written in.
