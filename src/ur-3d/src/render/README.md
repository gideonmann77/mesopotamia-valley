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
- Large-scale variation (drift, runnels, replastered patches) is already in the shader.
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

- `shadows(obj, cast, receive)` on every mesh or group you add. Ground: `(false, true)`.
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
three cascades (`lights.ts`), and defines the film curve used both inline (low quality) and by
`post.ts` (AO → light shafts → bloom, film → AA).

Boots before the city (order 15). Anything built earlier wears stand-in materials, which
`adoptScene()` swaps; directional and hemisphere lights added by others are removed. Call
`await game.look.prewarm()` while the loading screen is up; if nobody does, the first update does.

Textures: `tools/bake-textures.mjs`. Looking: `node tools/render-shots.mjs` (demo scene
`?render_demo=1&only=render`).
