# LLM-verified checks — stage 2c (client, first half)

Each check is judged by opening the PNGs written by
`bin/ur screenshots --out DIR --shots <names>` against `docs/client/README.md` §13.

| Check | How | Result (last run) |
|---|---|---|
| Title: skyline over the river at dawn in rain, title legible, New game / Continue | `01-title` | Pass. A larger skyline with the ziggurat behind palm groves, a boat poled on the river and the title in the sky. |
| Arrival at the quay at dawn: boats, water, people, lesson bubble, strip | `02-arrival-quay-dawn` | Pass. The dawn grade follows §2.6 (35 % multiply) and reads soft rather than strongly warm. |
| Old quarter at midday: houses read as houses, not a plaza | `08-old-quarter-midday` | Pass after rework: each house roof has its own tone, party parapets, stair heads and things on the roof. Thick wall masses are drawn as neighbours' roofs (issue #18 item 6). |
| Precinct at evening: temple court reads as bitumen and mat, ziggurat visible | `10-precinct-evening`, plus a dev shot on `place.ziggurat_terrace` | Pass. The grid of grey ovals was removed (per-tile wet sheen and grid glare replaced by sparse seeded seams). |
| Night with lamps | `12-night-lamps` | Partial. Lamps, door spill and carried lamps are right; the night grade as specified reads brown-grey rather than blue (issue #18 item 5). |
| Rain | `14-rains` | Pass. Streaks, darker mud lanes, fewer and darker puddles with a single glint. |
| 360 px: no clipping, strip on two rows, bottom bar, touch button | `33-narrow-street` | Pass. A short date form, the district hidden on the strip (shown on the vignette), 28 px need marks, and the touch button shows the verb alone. Bubbles move clear of the prompt. |
| Player can be found at a glance (§13) | every street shot | Pass: a faint lamp-coloured ring under the player. |
