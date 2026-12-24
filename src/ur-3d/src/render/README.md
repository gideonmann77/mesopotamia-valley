# render: the look of the city

One module owns the whole picture (sky, light, air, film, materials, particles, lamps), as
`game.look`. Other modules make geometry and ask for materials; they never add lights, fog,
tone mapping or their own sky.

## Materials: `game.look.material(name)`

- **No `uv` needed.** Texture coordinates come from position, in metres. Walls, roofs and ground
  (`world` below) map from world position, so brick courses run level round corners and across
  separate meshes. Portable things (`local`) map from the mesh's own coordinates × its scale, so
  the pattern travels with them; they work instanced, batched and skinned.
- **Vertex colour multiplies.** Attribute `color` (3 floats, linear); white = as listed. If the
  attribute is missing it reads as white. Instance colours multiply too. Useful ranges: whole
  houses 0.85–1.1 with a slight hue shift; ×0.7–0.8 on the bottom vertices of a wall for the
  damp, scuffed foot; ×0.6 under gutters and round doors; soot ×0.3. A wall needs a row of
  vertices ~0.5 m up for the foot to stay at the foot.
- Large-scale variation is already in the shader: drift and runnels on walls, replastered patches, spots
  where the plaster has come off the brick (within 34 m); fresh and old mud and drain stains on `roof`;
  blown-dust drifts and slops on `dust`. Ground tiles turn in patches so that the repeat is not seen.
- Walls above 13 m and beyond 130 m go to plum and rust: that is the ziggurat, the city's compass.
- Correct outward **normals** matter: they choose the projection. Use flat normals on flat walls.
- Merge freely, share the material, do not change its fields. To vary one, `clone()` it (the
  clone keeps the shader, but costs another draw state).

| Name | Space | For |
|---|---|---|
| `plaster` | world | house walls (mud plaster, tan) |
| `plaster_white` | world | whitewash: inner courts, shrines |
| `mudbrick` | world | bare sun-dried brick, 10 cm courses: ruins, town wall |
| `bakedbrick` | world | kiln brick, 8 cm courses, bitumen joints: ziggurat, quays, footings, paving |
| `bitumen` | world | tanks, drains, boats' hulls, quay tops |
| `roof` | world | rolled mud roofs |
| `dust` | world | streets, squares, open ground |
| `field`, `field_green`, `grass` | world | ploughed or stubble; barley; bank and waste |
| `mud`, `salt` | world | harbour banks; salted flats |
| `stone`, `rubble` | world | stelae, thresholds; fallen brick |
| `reed`, `reed_mat` | local | reed walls and bundles (stalks run along Y); woven mats, shades |
| `wood` | local | grain along the mesh's **Y**: model a beam upright, then turn it with the mesh or instance matrix if the grain matters |
| `palm_trunk` | local | trunks, Y up |
| `palm_leaf`, `foliage` | local | two-sided, lit through; optional float attribute `sway` 0..1 bends them in the wind |
| `cloth`, `wool`, `basket`, `rope` | local | tint `cloth` for dye |
| `pottery`, `copper` | local | wheel lines; metal with sky reflection |
| `water` | world | flat sheet; tint browner/darker toward shores and in shallows; no mesh may move it up and down |
| `shadow_door` | – | unlit near-black fill for a doorway |
| `flame` | – | unlit, bright enough to bloom |

## The rest of `game.look`

- `shadows(obj, cast, receive)` on every mesh or group you add. Ground: `(false, true)`. It also settles,
  by size and material, which of the shadow maps the thing goes into (`casters.ts`, layers 28–30: leave
  them alone). A caster nobody registered is found within half a second.
- `addLamp(at, { color, intensity, radius, flicker })`: saucer lamp by default (radius 3 m);
  a torch is about `{ radius: 7, intensity: 2 }`. Hundreds are fine: each is a glow, only the
  nearest few light the walls. Lamps cast no shadows, so keep them 0.2 m off the wall.
- `addSmoke(at, { size, rise, color, density })`: standing plume. `burst(kind, at, …)`: one puff.
- `setStorm(0..1)`: dust storm. `sunDir`, `haze`, `sunAltitude` (degrees), `moonlight` (0..1).
- A `ShaderMaterial` that needs the game's haze: set `fog: true`, merge `UniformsLib.fog`, and
  include the usual `fog_*` chunks. They have been replaced by ours (`chunks.ts`).

## How it hangs together

`ephemeris.ts` (sun, moon, sidereal time) → `grades.ts` (colours by sun altitude) → `index.ts`
writes one shared uniform array `urAtm` (`chunks.ts`), which every built-in material reads for
haze. `chunks.ts` also swaps three's directional-light chunk for a single key light with up to
three cascades (`lights.ts`), and defines the film curve used both inline (low, medium) and by
`post.ts` (AO → light shafts → bloom, film → AA).

Boots before the city (order 15). Anything built earlier wears stand-in materials, which
`adoptScene()` swaps; directional and hemisphere lights added by others are removed. Call
`await game.look.prewarm()` while the loading screen is up; if nobody does, the first update does.

**Haze** (`hazeAmount`): lies low (e-fold 28 m) and counts for little within 900 m, so the city is clear and
the country beyond it is not. **Shade** gets two untraced fills in `chunks.ts`: light off sunlit mud, and
the afterglow from its side of the sky.

**Shadow maps.** High: 30 m across every frame; 116 m at most every 3rd; 380 m at most every 8th, big things
only; the wide two never in one frame. Medium: one, 68 m across, every other frame. Beyond the last map: lit.

**Passes.** Only high has the whole chain (some 38 texture reads a pixel). Medium and low draw straight to the
screen with the canvas's own multisampling and a one-colour haze; low also has no shadows and reads no normal
maps (`fineUniform`, a number, so no shader changes). Medium with "light and air" turned on: bloom and film only.

**Shaders** (`warm.ts`). Nothing in the view is drawn with a program that is not ready: it is left out for those
frames, and the driver makes the program beside the game. `prewarm()` waits 3 s at most for the first view's. A
new tier is prepared while the old one is still drawn. With `?tool=1` all is made on the spot, as three does.
To keep programs few: vary by uniform, not by define or `onBeforeCompile` text; share materials.

**Which tier** (`tier.ts`): by the card's name, never high, resolution ×0.75 on a dense screen; then by real
frames for a second; kept in `streets-of-ur:machine`. A tier chosen in the menu (`settings.auto` false) stands.

**Slow machines** (`governor.ts`): over 21 ms in the 70th percentile gives up resolution in steps down to ×0.6,
looking every 0.8 s in the first 20 s and every 2 s later; when that is spent or does not help, one tier, with a
toast. Back up 0.05 at a time after 6 s of ease; a scale found too dear is left alone ever longer. F3 shows it all.

Tools: `render-audit.mjs` (views × hours of the real city), `render-sheet.mjs` (contact sheets),
`render-cost.mjs` (triangles and calls by pass over a run), `render-pace.mjs` (forces the fallback).

Textures: `tools/bake-textures.mjs`, then `tools/shrink-textures.mjs` (`textures/small`, for low and medium). Start-up: `tools/boot-time.mjs`; programs: `tools/perf-programs.mjs`. Looking: `node tools/render-shots.mjs` (demo scene
`?render_demo=1&only=render`).
