# city: plan, ground, queries

Boots at order 20, after `render` (15). Specs: `docs/v2/city.md`; contract: `CityApi`, `CityPlan` in `src/core/api.ts`.

| File | What |
|---|---|
| `plan/` | pure generator, `generatePlan(seed)`. `data.ts` holds the hand-laid facts (wall, waters, main ways), `places.ts` the named places, `sites.ts` monuments, gates and huts, `blocks.ts` lanes and lots, `terrain.ts` the height grids, `anchors.ts` where things go |
| `plan/maths.ts` | sin, cos, atan2 that give the same bits in every browser. In `plan/` never use `Math.sin`, `cos`, `atan2`, `hypot`, `pow`, `exp`, `log` or `Rng.gauss`: engines differ in the last bit and the seed then lays a different city |
| `queries.ts` | `City implements CityApi` |
| `ground.ts` | ground mesh and heightfields, water sheet: **real**. Bridges: **stand-ins** |
| `blocks-placeholder.ts` | boxes for buildings and the wall: **stand-ins** |

`node tools/plan-map.mjs --png [--view x0,z0,x1,z1]` draws the plan; `node tools/city-shots.mjs name=x,y,z,yaw,pitch` takes pictures.

## For the modules that build the real things

In your `init`, take away the stand-ins for what you build, then build it:

- `city.releasePlaceholders?.((b) => mine(b))` removes mesh and colliders of those buildings.
- `city.releaseWorks?.('wall')` and `('bridges')` do the same for the wall on the crest and the bridge decks.
  A replacement bridge must put a collider at the deck level given, or people fall in.

What stands behind it, as data:

- **Frame.** Local +x of a building is `(cos rot, -sin rot)`, local +z is `(sin rot, cos rot)`. `court`, `loft` and `stair` are offsets in that frame. `Door.facing` f points out along `(cos f, -sin f)`; the first door is the main one.
- **Floor.** `baseY` is the ground floor. The terrain under a footprint is cut to at most `baseY`, but on a downhill side it lies lower and just outside an uphill wall it lies higher: run outer walls about 1.6 m below `baseY` and lay a floor slab.
  With `stepsDown` n, the street at the door is about 0.2 n above the floor.
- **Houses.** `size`, `storeys`, `loft`, `ruined`, `enterable`, `block`. Houses of one `block` share walls exactly (no gap); `city.neighbours(id)` lists those touching. `height` is the roof surface, parapets go above it.
- **`city.wallRuns`** straight runs of the crest wall between openings (sample `heightAt` for its foot). `plan.wall.gates` and `breaches` are the openings; gate towers are `gatehouse` buildings in pairs.
- **`city.bridges`** deck lines, top level at each end, water crossed. **`city.quays`** lines where a quay face meets the water, with top level; the ground mesh has only an earth bank there.
- **Anchors** (`plan.anchors`): `rot` as `Door.facing`. `ladder` = the easy way up, `what` one of ladder, stair, stack, annex, palm. `tree` `what` = date_palm, palm, fig, pomegranate, tamarisk, poplar. `prop_cluster` `what` = jars, potter, bricks, reeds, rubbish, nets, sacks, baskets, bitumen, timber, … `oven` = court, street, bakery, brick_kiln. Anchors with y = `baseY` stand in a court.
- **Ground cover**: `surfaceAt`; crops by strip are in `plan/terrain.ts` `fieldAt` (ask for it on the API if you need it).
- The ziggurat's terrace is terrain (+10, with two ramps), not a building; its retaining walls are the monuments module's.
