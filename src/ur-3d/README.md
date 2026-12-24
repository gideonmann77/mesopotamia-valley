# Streets of Ur

A first-person open-world game of the city of Ur in 1740 BCE, in the browser. This page takes you from a
fresh checkout to walking its streets. What the game should be is in `docs/v2/`; how to work on
it is in [CONTRIBUTING.md](CONTRIBUTING.md).

## Start

You need Node 22 and a browser with WebGL 2. On the devbox Node 22 is not the default, so in each new shell:

```bash
export PATH=~/.local/node22/bin:$PATH
cd src/ur-3d
npm ci
npm run dev          # http://<this machine>:5180/ ; on the devbox `devbox-url 5180` prints the address
```

The scripted checks also need a headless browser, once: `npx playwright install chromium`.

A build, for playing rather than changing:

```bash
npm run build        # into dist/
npm run preview      # serves dist/ on port 5181
```

`npm run play:build` and `npm run play:serve` do the same on port 5190 and also keep a log of each session;
`npm run play:review` tells what happened in the latest one.

## Play

| Key | | Key | |
|---|---|---|---|
| W A S D, mouse | move, look | Left mouse, F | strike |
| Shift | sprint | Right mouse, R | throw; empty-handed, shove |
| Space | jump, climb, vault | G | put down |
| C | crouch; at a sprint, slide | Q | whistle |
| E | take, talk, ride, board, open | V | first or third person |
| T | talk, when E would do something else | B | writings |
| M | map | Tab, J | journal, with things to do |
| Esc, P | pause | F3 | frame rate, tier, resolution, costs |

A gamepad works too; its buttons are listed in the pause menu.

**Finding something to do.** The map and the journal both open with "Things to do". Pick a line and the blue pin
on the compass leads there. A lozenge over somebody's head means that he has work to give.

## Check

```bash
npm run typecheck
npm test                                 # unit tests; `npx vitest run tests/ui.test.ts` for one file
npm run playtest -- --list               # scripted players in the real game; needs `npm run dev` running
npm run playtest -- boot                 # one of them
npm run validate                         # docs/v2/v2.validation.md, steps 1 to 8
npm run tour                             # pictures of the city, into shots/validation/
```

These are heavy. On a shared machine put `nice -n 19` in front and run one at a time. Some modules have a longer
playtest of their own, `tools/playtest-*.mjs`; the comment at the top of each says how to run it.

## In the address

| | |
|---|---|
| `?quality=low` | `low`, `medium` or `high`, instead of what suits the machine |
| `?seed=1740` | another number, other choices of chance |
| `?skip=npc,audio` | leave modules out; `?only=city,render` keeps only those |
| `?tool=1` | for scripts: no title screen, and time stands still until `__ur.step()` |
| `?tool=1&opening=1` | the same, but starting with the opening scene |

## In the console

| | |
|---|---|
| `__ur.state()` | where the player is, the hour, the job, errors |
| `__ur.tp(x, y, z)`, `__ur.time(hour, day)` | go there; make it that time |
| `__ur.step(60)`, `__ur.press('use')` | with `?tool=1`: one second; one press of a key |
| `__urJobs.start('job.oil_jar')`, `.skipStep()` | begin a job; pass over its current step |
| `__urHappen.list`, `.stage('wrestlers')` | the street happenings; stage one near the player |

## Where things are

| | |
|---|---|
| `src/core/` | the loop, saves, input, and `api.ts`: what every module offers the others |
| `src/city/`, `houses/`, `monuments/`, `scenery/` | the plan of the city and what stands in it |
| `src/npc/`, `animals/`, `boats/`, `props/` | people, beasts, boats, things |
| `src/player/`, `play/` | the body; money, trade, home, the codex, the law |
| `src/jobs/`, `pursuits/`, `happenings/` | paid work; games, finds, high places; what goes on in the street |
| `src/talk/`, `prose/`, `content/` | what people say, what can be read, and the data behind it |
| `src/ui/`, `render/`, `audio/`, `telemetry/` | screen, light, sound, the record of a session |
| `tests/`, `tools/`, `shots/` | unit tests; scripts; pictures they take (not in git) |

`src/content/data/` is generated: change `docs/world/` or `tools/content/`, then `npm run content`.
