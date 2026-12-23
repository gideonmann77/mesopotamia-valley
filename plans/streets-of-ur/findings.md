# Findings of the integration tests

Ordered by severity. Commands are run in `src/ur-3d`. Line numbers are those of the
working tree on 2026-12-23, 21:00 to 22:00 UTC; the tree was changing while this was written.
State: **open**, **fixed** (seen fixed on a later run).

## 1. At a staffed stall E sells the player's cloth instead of taking the goods — open, blocks play

**Symptom.** `node tools/playtest.mjs mischief`:

```
FAIL: a pottery stall with its seller, and a jar the prompt offers
({"looked":41,"sellers":12,"offeredInstead":"Sell fringed woollen tunic — 1 shekel 65 grains"})
```

The player stands before a jar and aims at it, from several positions, at each of 41 pottery
stalls. Wherever there is a seller the prompt is the sale.

**Cause.** `src/play/trade.ts:45` registers `trade:sell` with `priority: 1`. `interactScore`
(`src/player/motion.ts:85`) adds ten times the priority, and facing is worth at most 2, so the
sale outranks whatever he looks at. He starts the game with cloth in his bag.

**Why it matters.** Stealing or buying from a stall is the game's first verb. A new player
who presses E at a jar sells his father's cloth, without a question.

**Suggested fix.** Priority 0 or lower, and offer the sale only when he faces the seller and
no prop is under the reticle; or make it a hold.

## 2. At heat 2 the scripted player never gets away — open

**Symptom.** `node tools/playtest.mjs watch`: seized in every run, on both full passes, with four ways of
fleeing (longest path from them; several legs with hiding; the canal; the canal, turning off
when a man stands ahead). A trace of one run, a line a second (distance to each man):

```
1 s  7.4 m/s  watch834: 37  watch835: 27
2 s  7.4 m/s  watch834: 33  watch835: 37
3 s  7.4 m/s  watch834: 46  watch835: 48  watch836: 14
SEIZED at 3.8 s, heat level 2
```

**Cause.** Two things that differ from `docs/v2/play.md` §5:
- one man is enough. "Seized by two" is the rule; `pursue` in `src/npc/mind/orders.ts`
  (about line 228) emits `player-seized` when any one guard has been within `REACH` 1.2 m
  for `SEIZE_TIME` 0.6 s;
- men appear ahead of him at level 2. Cutting off streets belongs to level 3, but one
  was first seen 14 m off, in front, at 3 s. Whether `HeatDispatch.tick` spawned him there or
  he was a watchman already on his round was not determined.

**Why it matters.** Running away is meant to be the fun. A person may do better than the
script (it does not use roofs, shoving or bribes), so this needs a human's hands as well.

**Suggested fix.** Need two holders, or let one man only slow him and let a shove break the hold.

## 3. People stand sunk in quays and paving — open

**Symptom.** `node tools/playtest.mjs feet` (new; not one of the ten) compares each person's
feet with a ray cast down on the real ground: of 98 people near the kārum view 24 are off by more
than 0.25 m, up to 1.4 m; 9 of 68 at the ziggurat stair; 5 of 49 at the north harbour; 8 of 131 at
the breach, three of them 1.4 m up in the air. In `shots/validation/09-karum.png` a boatman is
sunk to the waist in the brick quay.

**Cause.** People take their height from `city.heightAt` (e.g. `src/npc/mind/system.ts:417`,
`daily.ts:63`), which is the bare ground: at the quay it gives 0.01 where the paving's collider is
at 0.75. The quay and precinct paving were built by `src/monuments` above it. (An offset of exactly
-1.6 in the output means the ray began inside something solid.)

**Suggested fix.** Let the monuments raise `heightAt`, or have people near the player take their
height from a short ray.

## 4. The hero shot fails: from the home roof the ziggurat is a smudge — open

**Symptom.** `shots/validation/01-roof-dawn.png`. It is some 557 m off, the colour of the haze,
smaller on screen than the lofts next door, and under the reticle.

**Cause.** Distance and fog; no code fault identified.

**Why it matters.** It is the first thing the player sees and the picture of the game.

**Suggested fix.** Thin the fog with height so that its upper stages stand clear, light them with
the first sun, and keep the neighbours' lofts out of that line.

## 5. Four of ten views are over the drawing budget — open

**Symptom.** `node tools/playtest.mjs perf`, alone on the machine, quality high (budget in
`docs/v2/architecture.md` §4: 600 calls, 1.8 M triangles in view):

| View | Calls a frame | Triangles in view |
|---|---|---|
| great way | 1027 | 2.20 M |
| Carfax | 693 | 1.82 M |
| home roof at dawn | 622 | 1.79 M |
| kārum | 603 | 1.31 M |

**Cause.** Not identified. A clue: the great way takes 583 calls and 1.56 M on a page that went
straight there, and 1027 and 2.20 M after three other places. Either things left behind go on being
drawn, or the fresh page had not yet built its close-up houses; which of the two was not tested.
The shadow map accounts for only about 150 of the calls there.

## 6. Most stalls have nobody at them — open

**Symptom.** At 09:30 `mischief` finds 12 sellers at 41 pottery stalls (8 of 30 on an earlier
build). The others stand stocked and unattended, and taking from those is no theft.

**Cause.** Not identified. **Why it matters.** Free goods everywhere, and an empty-looking market
in `04-great-way.png`.

## 7. Sixteen to nineteen people out at midnight, children among them — open, code or spec

`people` allows fewer than ten near the player's street and the great way. It counted 16 on the first
full pass and 19 on the second: 7 soldiers on their posts, 3 of the watch, and others, among them
two children, one walking and one "working". The soldiers are reasonable; the children are not.

## 8. The prompt and the HUD say more than the design allows — open, minor

- The date line ("Noon · 2nd of Araḫsamnu") is not in the list of HUD elements in
  `docs/v2/play.md` §10.
- "Take basket (A stallholder's)": a capital in mid-phrase. "Take cooking pot
  (Bēlti-rēmenni, daughter of Nabium-erībam's)" reads badly: use "belonging to".
- Waking at dawn on his roof the player is offered "Sleep until dawn".

## 9. E in a boat a few metres short of the bank puts him in deep water — open, minor

`src/boats/system.ts:117`: a landing place must be walkable and also not in water, so
within about 3 m of the bank none is found and he goes over the side.

## 10. A camera can stand inside a person's head — open, minor

`shots/validation/08-rampart-breach.png` is mostly the inside of a man's face at arm's length:
people walk right up to a standing player. The mesh should fade, or people keep 0.8 m away.

## 11. The player's own hands look like stacked loaves — open

In every latest view two lumps of ribbed brown segments stand at the bottom edge, with no wrist or
palm, at all times. It is the thing the player will see most.

## 12. Two new modules are not in the ORDER list — open, minor

`npx vitest run tests/integration-contract.test.ts` (22:00): 2 failed, 29 passed. `src/pursuits`
(115) and `src/happenings` (118) are missing from the ORDER comment in `src/main.ts:17`. Add them.

## 13. The whole suite at 22:06: 7 failed, 759 passed — open, modules still in work

`npm test`, besides the two ORDER entries of finding 12:
- `tests/city.test.ts` "is made in time": 1919 ms, limit 1500 (1537 and 1570 ms earlier). The load average
  was falling, 13 to 8, so load alone may not explain it; not tried on a quiet machine.
- `tests/city-bake.test.ts`: "the plan differs": the baked plan is not the one the generator makes. Its
  own message gives the cure: `node tools/bake-plan.mjs`. Until then the game may show an old plan.
- `tests/happenings-events.test.ts`, three: the player is blamed for things he did not do ("falls on nobody
  who only stood by", "is not kept against one who strikes a burglar", "brushing against a mourner is not
  shoving him"). Causes not looked into.

## Fixed while this was being written

- **Physics cost grew with every quarter visited** (`src/houses/system.ts`): colliders of visited
  cells were never released: 10,327 at the start, 26,542 after seven quarters and back at the
  start. The houses module now lets them go beyond `LET_GO`. Confirmed: `perf` finds 8,400 to 15,200 in ten places one after another.
- `src/player/body.ts` imported `../npc/body` directly (architecture §3); the contract test,
  which failed on it, now passes.
- Eight type errors and two of three failing unit tests were in this harness's own new test
  file or were 5 s timeouts on a loaded machine; `npm test` now allows 60 s.

## Withdrawn

An earlier `perf` run put the physics step at 40 to 85 ms. That was measured beside software
drawing, on the same processors, and is wrong as a cost: `perf` now
times the step before anything is drawn: 3.62 ms on average, within the 4 ms budget. (With three
browsers running at once it still read 5.6 and 8.2 ms.)
