# telemetry: the play recorder

Writes a session down so that it can be reviewed afterwards. It watches; it changes nothing in the game.

**No data leaves the origin the game was loaded from.** Lines go only to the relative address `./_log`, that is, to the
server the page came from. If nobody answers there (a plain static host), it stops after three failures and keeps the last
20 minutes in this browser's `localStorage`. It counts game actions ("jump 4"), never the keys themselves.

- On in play. `?log=0` turns it off. Off with `?tool=1`, unless `?log=1`.
- **F9** saves the session so far as a `.jsonl` file. In the console: `__urLog.download()`, `.text()`, `.saved()` and
  `.downloadSaved()` (what the browser kept, earlier sessions included).

| Command | What |
|---|---|
| `npm run play:build` | build into `/home/ubuntu/ur-play`, stamped with the commit and time |
| `npm run play:serve` | serve it on port 5190 and receive the logs in `/home/ubuntu/ur-play-logs` (`-- --dir --port --logdir`) |
| `npm run play:review -- [latest\|all\|id\|file] [--full] [--json] [--map out.svg\|png]` | the report |
| `node tools/telemetry-check.mjs --url …` | plays a build for a minute, to see that all of it works |

## The log

One JSON object a line: `n` number, `t` seconds since the page was opened, `k` kind. A line may arrive twice; go by `n`.

| `k` | When | What |
|---|---|---|
| `start`, `boot` | once | browser, screen, build; GPU, settings, names and outlines of the city |
| `ready`, `first-frame` | once | the times alone |
| `s` | every second | hour, place, mode, speed, heat, health, `fps`, `ms` (worst frame), `slow` (frames over 33 ms), `dt` seconds covered, steps, calls, triangles, heap, `sim` (ms a fixed step), `top` (dearest systems, when slow), `see` (landmark ahead), `ppl` (people within 40 m), `pause` (panel open) |
| `e` | as it happens | an event of `game.events`: `e` name, `p` place, `d` payload, shortened |
| `in` | every 10 s | actions, mouse travel, `prompts`: text → [shown, seconds, used, holds let go], `miss`: E with nothing there |
| `use`, `find`, `panel`, `tier`, `scale`, `vis`, `err`, `gl`, `end` | as it happens | E used; lost thing found; panel opened or closed; quality and resolution changes; tab hidden; errors (1st, 10th, 100th time); WebGL context; page left |
| `stuck`, `under`, `tp` | as it happens | pushed forward 2 s without 0.3 m; 3 m below the ground; moved 3 m in one step |

A new event in `core/api.ts` belongs in `EVENTS` (`system.ts`), with a phrase in `tools/review-play.mjs`.
