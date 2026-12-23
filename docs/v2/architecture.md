# Streets of Ur: architecture

How version 2 is built. The design is in [`README.md`](README.md), the rules of play in
[`play.md`](play.md), the city in [`city.md`](city.md).

## 1. Where things are

Version 2 lives apart from version 1 and shares no code with it at run time.

| Path | What |
|---|---|
| `docs/v2/` | these specifications |
| `src/ur-3d/` | the whole implementation: its own `package.json`, `node_modules`, build |
| `src/ur-3d/src/` | TypeScript source, one directory per module (§3) |
| `src/ur-3d/tests/` | unit tests (vitest) for everything that is pure logic |
| `src/ur-3d/tools/` | command-line tools: content conversion, screenshots, playtests |
| `src/ur-3d/public/` | static assets copied as they are (models, textures, sounds, licences) |
| `plans/streets-of-ur/` | the change log of this work |

Version 1's content (`src/back-to-ur/content/data/*.json`) is **read** by
`tools/convert-content.ts`, which writes the reduced files version 2 loads
(`src/ur-3d/src/content/data/`). Nothing under `src/back-to-ur/`, `docs/world/`,
`docs/engine/` or `docs/client/` is modified. Fields that version 1 keeps from the
player (`note`, `secrets`, `aims`, hidden truths, the heaven, the end day) are never
copied.

## 2. Stack

- **TypeScript**, Node.js 22 (on this machine at `~/.local/node22/bin`), **Vite** for
  the dev server and the static build, **vitest** for unit tests.
- **three.js** with `WebGLRenderer` (WebGL 2). Not WebGPU: the game must run in every
  current desktop browser and in headless Chromium on a machine with no GPU.
- **Rapier** (`@dimforge/rapier3d-compat`) for collision, the player's capsule and
  loose props.
- No UI framework: the HUD is DOM and canvas over the view.
- **Static site.** `npm run build` writes `dist/`, which runs from any static host at
  any path (all URLs relative). No server. Saves are in the browser's `localStorage`.
- Assets are **procedural first** (geometry, textures, sound made in code). Any file
  asset must be CC0 or public domain, live under `public/`, and be listed with its
  source and licence in `public/CREDITS.md`.

## 3. Modules

Each module is a directory under `src/ur-3d/src/` and is seen by the others only
through the interfaces in **`core/api.ts`**, which is the contract and is normative:
where this document and `api.ts` differ on a signature, `api.ts` is right.
A module never imports another module's files (only `core/`).

| Module | Slot on `Game` | Does |
|---|---|---|
| `core/` | `events`, `input`, `clock`, `save`, `settings`, `rand` | loop, event bus, input, world clock, saving, seeded randomness |
| `physics/` | `physics` | Rapier world: static colliders with tags, dynamic props, the character capsule, ray and shape casts |
| `city/` | `city` | the plan (pure data, seeded), terrain, every building, wall, water, vegetation, colliders, the street graph and queries |
| `render/` | (none) | sky, sun and moon, lighting, shadows, fog and dust, post-processing, shared materials and procedural textures |
| `player/` | `player`, `interact` | first-person body: run, jump, mantle, climb, slide, swim, ride, boat; camera; hands; the E-key interaction registry |
| `props/` | `props` | loose things: jars, baskets, stall goods; carrying, throwing, breaking |
| `npc/` | `npcs` | people: bodies, animation, the daily round, perception, flight, pursuit, fighting |
| `animals/` | `animals` | donkeys and other animals; riding |
| `boats/` | `boats` | boats on the water; poling |
| `play/` | `heat`, `wallet`, `jobs`, `codex` | the rules: crime and heat, arrest and judgment, silver and goods, trade, jobs, discoveries |
| `ui/` | `ui` | HUD, compass and minimap, prompts, subtitles, banners, map, journal, pause and settings |
| `audio/` | `audio` | ambience, footsteps, voices, effects, music: synthesized |
| `content/` | `content` | people, goods, codex entries and job texts loaded from the converted data |
| `debug/` | (`window.__ur`) | tools' door into the running game |

### Loop

Simulation runs in **fixed steps of 1/60 s** (`System.fixedUpdate`), at most five per
rendered frame; all rules run there. `System.update(dt)` runs once per rendered frame
for cameras, animation blending and drawing. Gameplay randomness comes from seeded
generators (`core/rng.ts`), never `Math.random`. `Game.stepManually(n)` runs steps with
no rendering, so tools and tests can play the game faster or slower than real time and
get the same result.

### Boot order

`main.ts` registers systems in dependency order and awaits each `init`:
physics → content → render → city → houses → monuments → scenery → audio → ui →
player → props → npcs → animals → boats → play (wallet, codex, heat, trade) → jobs →
debug. Render comes before anything that builds geometry, because materials come from it.
Each module's `index.ts` exports its `order` and `createSystems()`; `main.ts` discovers them. A slot with no system yet holds a
stub (`core/stubs.ts`) so the game always boots.

### Coordinates

Metres, seconds, radians; Y up. The origin is the centre of the ziggurat at the level
of the plain. +X is east and +Z is south. Yaw 0 looks north (−Z) and grows
counter-clockwise seen from above.

## 4. Performance budgets

The reference machine is a 2020 laptop with integrated graphics at 1080p.

| Budget | Low | Medium | High |
|---|---|---|---|
| Frame rate | 60 | 60 | 60 |
| Draw calls | 250 | 400 | 600 |
| Triangles in view | 400 k | 900 k | 1.8 M |
| People simulated in full | 40 | 80 | 140 |
| Shadow maps | none | 1 × 2048, near only | 3 cascades |
| Fixed step, all systems | 4 ms | 4 ms | 4 ms |

Means: static geometry is merged per 64 m cell and frustum-culled; repeated things
(props, palms, people) are instanced; far cells use low-detail meshes; people far from
the player are not animated or simulated in full; colliders for a cell exist only while
the player is within 150 m of it, if needed for load time.
The world must be ready to play within **10 seconds** of opening the page on the
reference machine.

## 5. Tools

All run from `src/ur-3d/` with Node 22 on the PATH.

| Command | What |
|---|---|
| `npm run dev` | dev server on `0.0.0.0:5180` |
| `npm run build` | static build into `dist/` |
| `npm test` | unit tests |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run content` | convert version 1 content into `src/content/data/` |
| `node tools/shot.mjs --out F [--tp x,y,z,yaw,pitch] [--hour H] …` | screenshots from headless Chromium (software WebGL) |
| `node tools/playtest.mjs [name…]` | scripted play: drives input through `window.__ur`, asserts on state, writes screenshots; exit 0 only if every script passes |

`window.__ur` (module `debug/`) exposes: `ready`, `game`, `step(n)`, `render()`,
`tp(x,y,z,yaw°,pitch°)`, `time(hour, day?)`, `press(action)`, `hold(action, down)`,
`look(yaw°, pitch°)`, `state()` and `errors`. **F3** shows a frame-time overlay.

## 6. Testing

- **Unit tests** for pure logic: the city plan generator (no overlaps, every door on a
  street, the graph connected), heat and judgment, money, job state machines, the
  clock, navigation.
- **Playtests** (`tools/playtest.mjs`) for behaviour in the running game: the player
  can walk, climb to a roof, cross a lane by jumping, swim, ride; a theft in view of a
  witness raises heat; the watch arrives; a job can be completed.
- **Screenshots** judged by eye for the look (validation workflow).
