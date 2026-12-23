# Validation results: `docs/v2/v2.validation.md`

2026-12-23. Two full passes of steps 1 to 8 with
`node tools/validate.mjs --snapshot <empty dir>`, each on a fresh copy of the working tree against
the built game on port 5181: **pass 1** 21:03 to 21:29, **pass 2** 21:34 to 21:53 UTC. Other
agents were changing the tree between and during them. **The validation does not pass.**

## Scoreboard (pass 2, latest)

| Step | Pass 1 | Pass 2 | Output |
|---|---|---|---|
| 1 `npm ci` | pass | pass | exit 0, 4 s |
| 2 `npm run typecheck` | pass | pass | exit 0, no output |
| 3 `npm test` | pass, 620 of 620 | **FAIL** | 5 failed, 662 passed. See below |
| 4 `npm run content` | pass | pass | exit 0, data unchanged |
| 5 `npm run build` | pass | pass | 17.4 MB in 57 files, largest 6.79 MB (limits 60 and 8) |
| 6 playtests | **FAIL**, 6 of 10 | **FAIL**, 6 of 10 | see below |
| 7 the tour | **FAIL** by eye | **FAIL** by eye | twelve images written; several break the step's own rules |
| 8 the same city twice | pass | pass | seed 1740 identical (5,146,835 bytes); seed 7 differs |
| 9 a person plays it | not run | not run | needs a person and a GPU |

Step 3, pass 2: the plan took 1570 ms (limit 1500); the module `happenings` had landed without its
`index.ts`; it called a sound, `cheer`, that did not exist; `happenings` and `pursuits` are not in the
ORDER list of `main.ts`. At 22:00 the contract test alone gave 29 passed, 2 failed: only the ORDER
entries were left. The whole suite at 22:06, on a tree with still newer work: **7 failed, 759 passed**
(findings 12 and 13).

## Step 6: the ten scripts

| Script | Pass 1 | Pass 2 | Reason for failure |
|---|---|---|---|
| `boot` | ok | ok | |
| `move` | ok | ok | |
| `city` | ok | ok | |
| `people` | FAIL | FAIL | 16, then 19 people about at midnight; fewer than 10 allowed |
| `mischief` | FAIL | FAIL | at none of 41 pottery stalls is the jar offered; the sale of his cloth is |
| `watch` | FAIL | FAIL | he never gets away; every other part of it passes on pass 2 |
| `ride` | ok | ok | |
| `job` | ok | ok | the escort job was not completed by the scripted player in an earlier run |
| `day` | ok | ok | |
| `perf` | FAIL | FAIL | draw calls and triangles; the step cost passes when run alone |

Because `mischief` stops at its first check, the rest of what it covers (the owner's shout, no heat for
an unseen theft, shards) was not tested on either pass. It worked on an early build that day.
`boot`, `move` and the others drive the game by its debug interface, on software rendering:
they say that the rules work, not that it feels good.

An eleventh script, `feet`, not part of the workflow, **fails**: 5 of 12 views have everybody
standing on the real ground (run 21:07; not run again since). `docs` step 7 forbids sunk figures.

## Performance

`node tools/playtest.mjs perf` at 22:00, alone, 8 processors, load 14, software rendering, quality
high, 1280×720. "Frame" counts shadows and post-processing; "view" only the scene.

| Place | Frame calls | Frame M tris | View calls | View M tris | Step median ms | p95 ms | Colliders | Costliest systems, ms |
|---|---|---|---|---|---|---|---|---|
| roof at dawn | **622** | 1.79 | 596 | 1.79 | 4.6 | 19.7 | 13,934 | physics 1.77, npcs 0.83, player 0.33 |
| lane at noon | 435 | 1.28 | 359 | 1.11 | 4.3 | 12.6 | 14,420 | physics 2.01, npcs 0.66, player 0.41 |
| Carfax | **693** | 2.19 | 607 | **1.82** | 4.8 | 11.4 | 15,211 | physics 2.29, npcs 0.66, player 0.53 |
| great way | **1027** | 2.95 | 875 | **2.20** | 5.4 | 14.8 | 12,028 | physics 2.66, props 0.50, npcs 0.50 |
| ziggurat stair | 373 | 1.11 | 314 | 0.86 | 2.7 | 6.4 | 9,217 | physics 1.29, player 0.42, npcs 0.28 |
| Giparu court | 495 | 1.28 | 435 | 1.17 | 3.0 | 8.5 | 10,336 | physics 1.37, npcs 0.38, player 0.32 |
| north harbour | 503 | 1.37 | 415 | 1.04 | 3.2 | 9.1 | 10,451 | physics 1.68, npcs 0.33, player 0.15 |
| breach | 336 | 0.87 | 242 | 0.60 | 3.7 | 8.2 | 12,365 | physics 1.60, npcs 0.34, player 0.20 |
| kārum | **603** | 1.68 | 509 | 1.31 | 2.9 | 5.5 | 10,955 | physics 1.29, npcs 0.40, player 0.11 |
| fields | 123 | 0.46 | 78 | 0.36 | 1.6 | 2.6 | 8,393 | physics 0.79, npcs 0.23, player 0.13 |

Bold is over budget. Mean step 3.62 ms (budget 4). Ready in 7.4 s; JS heap 388 MB. Init, ms: city
2607, animals 1264, houses 573, scenery 491, render 448, props 423, monuments 341, npcs 297, boats 127,
pursuits 98. Frame rate was not measured: there is no GPU here.

The views come from the plan. Until 22:00 the great way view chose its spot by where the stalls stood,
and when they moved it once turned to face out of the city and read 294 calls. It is now pinned,
so figures for that view before and after 22:00 differ by about 3 m of standing place.

## Step 7: the twelve views, looked at

Files in `src/ur-3d/shots/validation/`. In all of them the player's hands are ribbed lumps without wrists.

1. **Roof at dawn. Fails as the hero shot.** The violet sky and the roofscape (drying dates, jars,
   ladders, lofts) are lovely. The ziggurat is a smudge the size of the reticle, and under it, lower than
   the lofts beside it. The roof floor is cold grey cracked mud. "Sleep until dawn" covers the middle.
2. **Lane at noon. Recognisable, handsome, empty.** Right width, good light, rounded plaster. Nobody
   near, no door, no goods. The new cracks and bare patches look like stickers; the brick footing ends in a
   ruled line; a shadow seam splits the left wall; a job marker hangs on a blank wall.
3. **Carfax. Weak.** The chapel with its white rebated door reads, but it is a box on an empty
   plain, not five ways meeting. The guardian figure is a scarlet toy devil. The ladder is too long. The
   seated old woman has no visible seat. Bricks smear round the corner. Three subtitles at once.
4. **Great way. The best street.** Long view to the gate, awnings, a knot of people talking. But tables
   are nearly bare, sellers few, and the walls smooth and alike. The bending man's skirt is a stiff shell.
5. **Ziggurat stair. Recognisable and impressive.** The massing, buttresses and flight are right. The brick
   is too orange and too large near by, and its joints smear along the slope of the parapet. The yard
   is bare sand, with nobody on it. "A high place, 61 m" floats on the gate.
6. **Giparu court. Good, much better on pass 2.** Whitewash worn to the brick, stela, basin. The troughs
   are black slabs without shading. The court is empty but for a priest who is heard and not seen.
7. **North harbour. Beautiful.** Low sun, boats, nets, steps to the water. The reed beds are cut-out
   wedges, the far bank is a flat band, and a wedge of earth pokes through the paving in front.
8. **Breach. Fails.** The setting is good, but a man stands in the player's face and we look into his
   skull: eyeballs, a jagged mouth. The same on both passes. "Sell woollen cloth" is offered to him.
9. **Kārum. Handsome; figures sunk.** Boats, quay and wall read at once. In the first images a boatman was
   sunk to the waist in the quay and Abum-waqar, who gives a job, to the neck. Reeds are flat green shards.
10. **Fields. Recognisable, thin.** Palms, stacks and a dry ditch, but most of the ground is bare brown
    plain. Nothing says barley country. The palms are good.
11. **Marsh. Moody, and not a marsh.** A lovely sunset, but no water in view; it reads as a dry cane
    field. The near reeds are flat ribbons with hard folds.
12. **Lane at night. Moon, no lamp.** Good moonlight and shadow. The only sign of a lamp is a faint
    orange stain on one wall. No people. The HUD's "full moon" has a gibbous icon.

Breaking the step's own rules: 8 (face), 9 (sunk), 12 (no lamp), 1 (ziggurat hardly recognisable),
11 (no water). Whether the date line at top left may be there is a question for `docs/v2/play.md` §10.

## Manual steps performed

- None inside the two passes: `tools/validate.mjs` ran every step.
- Step 7's judgment was made by an agent looking at each image.
- Separate probes, since built into the tools: the collider count (now in `perf`), sunk figures (`feet`).

## Gaps closed

`npm run playtest`, `validate` and `tour`; `--strictPort` for `preview`; `npm test` allows 60 s a
test. The tools now lower their own priority, and `validate` runs one browser at a time: the passes
above used three and burdened the operator's machine.

## Improvements to the workflow

- Step 6: say that `perf` must run alone. Beside other browsers the same step cost read 8.2 ms.
- §4 of the architecture should say whether draw calls count the shadow passes.
- "Fewer than 10 at midnight": say whether soldiers on their posts count.
- The table's `watch` row should say how a player is expected to get away.

## More scenarios worth having

- `feet` as an eleventh script. Buying from a stall; a bribe; escape by the roofs.
- Twenty minutes of roaming, watching heap, colliders and draw calls for growth.

## Improvements to the process

- Validate a frozen tree. Half the changes between passes were other agents' unfinished work.
- Step 9 has not been done by anyone. No script can say whether it is fun.
