# Working on Streets of Ur (for agents)

Several agents build this at once in the same working tree. These rules keep you out of
each other's way. Read them, then `docs/v2/README.md`, `docs/v2/architecture.md`,
`docs/v2/play.md`, `docs/v2/city.md`, and **`src/core/api.ts`** (the contract).

## Environment

- `export PATH=~/.local/node22/bin:$PATH` first, in every shell. The system `node` is v18 and breaks Vite.
- Work in `/home/ubuntu/mesopotamia-valley/src/ur-3d`. Dependencies are installed. If you need a new
  npm package, install it (`npm install x`) and say so in your report; prefer none.
- **Do not commit, push, or run git commands that change the tree** (no stash, checkout, reset, clean).
- Do not touch version 1 (`src/back-to-ur/`, `docs/world/`, `docs/engine/`, `docs/client/`) or `docs/v2/`.
  If a spec in `docs/v2/` is wrong, missing or contradictory, do what is sensible and list it under
  "Spec feedback" in your final report (the integrator files the issues).

## Your module

- You own one directory under `src/` (given in your task) plus tests named for it under `tests/`
  and tools you add under `tools/`. **Do not edit files outside what you own.** In particular not
  `src/main.ts`, not other modules, not `src/core/*`.
- The one shared file you may edit is **`src/core/api.ts`, additively only**: add optional members,
  new interfaces or new event types that your module needs to expose. Never rename, remove or change
  what exists. Re-read the file right before editing it (others edit it too) and make small, surgical
  edits.
- Your module's `src/<module>/index.ts` must export
  `export const order = <n>;` and `export function createSystems(): System[]`.
  `main.ts` discovers it automatically; registration order numbers are listed in `main.ts`.
  Your system sets its slot on `Game` (e.g. `game.city = …`) **in `init`**, and may use any slot whose
  module boots before yours. Slots of modules that boot later (or do not exist yet) hold harmless
  stubs at init time: fetch them lazily at use time (`game.npcs.near(...)` inside update), never cache
  a slot's value in a field during init.
- Talk to other modules only through `Game` slots and `game.events`. If you need something another
  module does not offer, add an optional member to its interface in `api.ts`, code defensively against
  its absence (`game.look.burst?.(...)`), and say so in your report.
- Never use `Math.random` in rules; use `core/rng.ts` (`rng(seed)`, `hash32`) or `game.rand`.
  Visual-only jitter may use any source.
- All rules run in `fixedUpdate(dt)` (dt is always 1/60). `update(dt)` is for per-frame visuals.
- Keep to the performance budgets in `docs/v2/architecture.md` §4. Merge static geometry, instance
  repeated things, reuse materials from `game.look.material(name)`, no per-frame allocations in hot loops.

## Running and seeing

- Vite allows only ONE dev server per project. A shared one runs on port 5180 (`http://localhost:5180/`).
  **Do not stop it and do not start another.** If it is down, start it with `nohup npx vite > /dev/null 2>&1 &`.
  Other agents' edits reload pages; tools that run long should tolerate that.
- Leave other modules out while testing with `?skip=a,b` or `?only=city,render,player`.
- Screenshots without a GPU: `node tools/shot.mjs --url http://localhost:<port>/ --out shots/<module>/<name>.png --tp x,y,z,yawDeg,pitchDeg [--hour 7] [--eval "js"] [--state]`.
  Then **look at the PNG** (Read tool). Software rendering is slow (seconds per frame); the tool steps the
  simulation manually so results do not depend on frame rate. `--state` prints `window.__ur.state()`.
  Write your screenshots only under `shots/<module>/`.
- `window.__ur` is the tools' door (see `src/debug/debug.ts`). For behaviour, write a small playwright
  script under `tools/` that drives `__ur.hold/press/look/step` and asserts on `__ur.state()`.
- `npx tsc --noEmit` must be clean for your files and `npx vitest run tests/<yours>` green before you
  finish. If another module's file fails the typecheck, leave it alone and mention it.

## How to work

- Test first where the thing is logic: write the failing test, see it fail, make it pass (CLAUDE.md
  Red/Green). For looks and feel, the test is a screenshot or playtest you actually inspect.
- Build the simplest working version end to end early, see it running in the game, then deepen it.
  A module that boots and does a little beats one that is half-written and breaks the boot.
- History matters: every person, place, object and custom comes from
  `research_notes/Ur 3D city/city_bible.md` and `docs/world/`. Do not put in anything the bible's
  "traps" list warns against (bible §10). Invented things are fine where the record is silent; mark
  them `invented` where the data carries a mark.
- Final report (your last message), under 500 words: what exists and works (with the evidence: test
  counts, screenshot paths), what is stubbed or missing, anything added to `api.ts`, new dependencies,
  spec feedback, and the three most valuable next steps for your module.

## Be gentle with the machine (added by the integrator)

The operator shares this 8-core box. Run every heavy command at low priority and never in
parallel with another of your own: prefix with `nice -n 19` (`nice -n 19 npx vitest run …`,
`nice -n 19 node tools/….mjs`). One headless browser at a time per agent; close it when done.
Prefer a single targeted test file over the whole suite; run the whole suite once, at the end.
