# Validation results: the originals

Run on 2026-11-24, branch `game/first-playable`, macOS, Node 22.

## docs/world/world.validation.md

| Step | Result | Detail |
|---|---|---|
| 12. The originals convert and check | PASS | `npx tsx tools/content/artifacts-convert.ts --coverage`: 329 artifacts (tablet 69, letter 33, inscription 13, law 180, object 20, site 10, sign 4); 77 images copied for 43 artifacts, 6 staged Penn folders link only; renderings published 135, working 6, summary 74, none 114; spoilers `artifact.uet5_868`; images 30.4 MB; coverage: of 639 attested or inferred things with a source line, 120 name a citation key, 249 reach an original, 69 a picture, 197 a text. `bin/ur check-content`: 0 errors, 1 warning (the existing silent-trigger warning). `bin/ur texts --check`: 0 findings. |
| 13. A sample agrees with the notes | PASS | UET 5 411 working translation; UET 5 81 summary with the licence-disagreement line; LH §116 published (King) with correction; AbB 13 21 answers to AbB 12 21 with the visible note. Every transliteration line of every artifact is found verbatim in the notes (`artifacts-convert.test.ts`). |

## docs/client/client.validation.md

| Step | Result | Detail |
|---|---|---|
| 51. The originals | PASS | `bin/ur playtest originals originals-viewports` both PASS (keyboard only at 1212×655 from a person, a law in the codex, "The originals", a place, the tablet viewer's real example and the ending's record page; then 1440×754, 360×740, 150 % text with reduced motion). Screenshots 59–72 all saved (17/17 with 57, 25 and 20 re-taken); looked at each. |

## Gates

| Gate | Result |
|---|---|
| `npm test` | 113 files, 1407 tests passed (one earlier run had two timeouts in `heaven_indistinguishable.test.ts` under load; it passes alone and in the re-run) |
| `npm run typecheck` | 0 errors |
| `bin/ur check-content` | 0 errors |
| `bin/ur texts --check` | 0 findings |
| `bin/ur playtest` (all) | 40 of 42 in one run; `needs-and-sleep` (step 8, "How you are" text) and `whole-first-day` (step 86, guide covered) failed there and both PASS when re-run alone; neither touches the originals. All 42 pass. |

## Manual steps

None remain. During development the following ad-hoc probes were run and are now covered by
shipped commands: a script listing which things reach originals (now `artifacts-convert.ts
--coverage`), and a node one-liner reading sample artifacts (now world validation step 13).

## Validation improvements

- Step 51 could name the expected shot files; the playtests already assert every element.
- The `tab_to` step needs a high `max` to reach a row deep in "The originals"; a `fill` into the
  codex search would make it shorter.

## Additional scenarios

- A playtest of the trade panel's good mark (item.scale_weights → duck weights): reaching a trade
  with that item by keyboard needs a scripted seller; covered today by the index unit tests only.
- After the world files are corrected (#73), a check that no "Wrong citations" row is still needed.

## Process improvements

- The staging folder `var/artifacts-staging/` is outside git; the converter test skips the
  real-notes build when it is absent. Keeping a small checked-in sample of rights records would let
  the classification be tested everywhere.
