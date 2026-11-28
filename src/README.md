# Mesopotamia Valley — quickstart

The game lives in `src/back-to-ur/` (engine, content, server, CLI, and the browser client in
`web/`). `src/email_worker/` is an unrelated template and is not part of the game.

## Prerequisites

- Node.js 22 and npm.
- `npm install` at the repository root.
- For screenshots only: `npx playwright install chromium` (without it `bin/ur screenshots`
  prints that command and exits 4).

## Run

```bash
bin/ur check-content                 # validate the content files (exit 0 = no errors)
bin/ur texts                         # every player-visible string with its source id (--check: only designer-note findings)
bin/ur people --district karum --day 1/VIII/10   # who is where each watch, with their storylines (--person ID, --json)
bin/ur serve                         # http://127.0.0.1:8740 ; --port, --host, --data-dir
bin/ur play new --seed 5             # in another shell: start a game, prints its id
bin/ur play view <id>                # readable summary (--raw for JSON)
bin/ur play act <id> '{"type":"wait","params":{"watches":1}}'
bin/ur play list                     # saved games
bin/ur play audit <id>               # hidden-state leak check of view and content bundle
```

Saves go to `--data-dir` (default `$UR_DATA_DIR`, else `/data/back-to-ur` if it exists, else
`./var`), one file per game under `saves/`; logs under `logs/ur.log`.

Every action of the engine spec is implemented.

```bash
bin/ur simulate --seed 1740          # the bot plays a whole game: days, actions, ending, hash, coverage
bin/ur simulate --seeds 1-20 --json  # several seeds; --repeat 3 checks determinism; --reveal prints
                                     # the heaven, end day and legal climate
bin/ur simulate --seed 3 --save-to /tmp/ur-validate   # also writes a save the server can open
bin/ur replay /tmp/ur-validate/saves/<id>.json        # replays a save: "replay ok <hash>"
```

`simulate` exits 0 when every game ended with every §20 system exercised, 2 when coverage is
incomplete, 3 when `--repeat` hashes differ. `replay` exits 3 on a mismatch, 7 on a save from
other content or another engine.

## Browser client

```bash
npm run build:web                    # bundles web/src/main.ts with esbuild into web/dist/
bin/ur serve                         # then open http://127.0.0.1:8740/
bin/ur screenshots --out /tmp/shots  # every shot in web/shots.json; --shots 01-title,14-rains
                                     # writes {name}.png, report.json and index.html (contact sheet)
bin/ur serve --data-dir /tmp/shots/data   # play the games the screenshot run created
```

A shot's `setup` is applied by the engine's `setup.apply` (§2.1) and recorded in the save, so
the games the screenshot run creates replay exactly. Each shot in `shots.json` declares `expect`
marks (a selector and optional text); a shot whose page lacks a mark fails, with `missing` in
`report.json`, and the second of a `same_pixels_as` pair fails unless its pixels are identical.
Exit 0 when every shot is ok.

### Playtests

```bash
bin/ur playtest --out var/playtest                  # every script in web/playtests/
bin/ur playtest first-minutes keyboard-only --out var/playtest   # by name (number optional)
bin/ur playtest path/to/my-script.json --out /tmp/pt              # a script of your own
bin/ur playtest first-day whole-first-day operator-route --out var/playtest   # the first day by the screen's cues alone
bin/ur playtest said-on-screen --out var/playtest   # day 1 at 1212x655 by what is said on screen: toll to sleeping at home
bin/ur playtest session-shape calm-viewports --out var/playtest   # the calm screen: no dismissals, no scroll, every choice in view
bin/ur playtest first-minutes --cpu-slowdown 4 --out /tmp/pt      # as on a loaded machine (Chromium CPU throttling)
bin/ur playtest speak-with-everyone requests months-on epilogue-people --out var/playtest   # the townspeople
bin/ur playtest every-request favours branch flight-helped dialogue-fit --out var/playtest   # requests, favours, a branch, the flight, #57
```

The cast sheet, every person drawn side by side with his name and title: open
`http://localhost:8740/#cast` (or `#cast=district.karum`) while `bin/ur serve` runs. In a game,
`P` opens the People view (everyone met, where last seen, last words); a name in the talk
opens that person's card.

Each script is played in headless Chromium the way a player plays: arrow keys, `E`, `Tab`,
clicks on the page's own buttons. It prints one `ok`/`FAIL` line per step, writes
`report.json`, `log.txt` and the screenshots the script asks for, and saves
`{script}--failed-step-{n}.png` when a step fails. Exit 0 all pass, 8 a failure, 4 Chromium
missing. The step vocabulary is in `docs/client/README.md` §11 (Playtests); copy a shipped
script to start a new one. The 30 shipped scripts cover steps 12–44 of
`docs/client/client.validation.md` and world steps 6–8; each names its steps in `covers`, and
`npm test` fails if a step is left uncovered. A full run takes about eight minutes; run it on
an otherwise idle machine (walking is played with real key presses and a loaded machine can
make a step late). `server-loss` stops and restarts its own server.

### What happened in a session

```bash
bin/ur session --list                             # games in the data dir, newest first
bin/ur session 781b79f85e073ad4                   # summary, friction list, timeline
bin/ur session 781b79f85e073ad4 --since 30m --json --data-dir var/shots/data
```

`bin/ur serve` prints its data dir and, unless started with `--no-trace`, records what the page
showed and what the player did in `<data-dir>/traces/<game_id>.jsonl` (local only; never sent
anywhere else, never part of the save). `bin/ur session` merges the save, the server log
(`logs/ur.log*`, which names every refused action with its params and message) and that trace
into one account: a summary header (time, places, people, panels, accepted and refused
actions, lessons, silver, needs, whether you traded, ate, slept, found home, learned a sign,
took a job, longest idle gaps; the townspeople met, requests heard, taken, done, refused, failed
and lapsed, by kind and by day, favours held and used), a friction list (repeated refusals, closed doors, talk that
said nothing, places entered and left with nothing done, panels shut within 3 s, client
errors) and a timeline. A game played without a trace still gets everything the save and log
can tell. Playtests write traces too: `bin/ur session --list --data-dir var/playtest/data`.

The page also films the session (unless `serve --no-film`): a small JPEG of the canvas plus
the page's overlay after every screen change and about once a second while you walk, with
the raw keys and pointer, in `<data-dir>/film/<game_id>/` (local only; up to about 5 MB a minute while walking, much less standing;
the oldest walking frames are thinned past 400 MB a game). To look at it:

```bash
bin/ur session GAME_ID --film                 # filmstrip: <data-dir>/film/GAME_ID/strip/index.html
bin/ur session GAME_ID --film --out DIR       # or into DIR (PNG per frame, frames.json, index.html)
bin/ur session GAME_ID --frame 42             # what was on screen at frame 42, in words
# a session played before filming: rebuild a filmstrip by replaying its trace against a
# server of the build that was played (every frame is marked reconstructed)
bin/ur session GAME_ID --reconstruct --server http://127.0.0.1:8850 --build DIR --out DIR
```

Open `index.html` in a browser: click a thumbnail for full size, left/right arrows step,
Escape closes.

## Static build (GitHub Pages)

The game also runs with no server: the engine runs in the page, and saves go to the
browser's localStorage (`docs/static/README.md`). Every push to `main` deploys it to
https://gideonmann77.github.io/mesopotamia-valley/ (`.github/workflows/pages.yml`). That
address is unlisted: nothing links to it.

```bash
bin/ur build-static --out var/static          # build the site
bin/ur serve-static var/static                # play it locally at http://127.0.0.1:8741/
bin/ur playtest --static var/static --out var/static-playtest 43-saved-in-browser
bin/ur playtest --url https://gideonmann77.github.io/mesopotamia-valley/ --out var/pages-playtest 43-saved-in-browser
```

## Test

```bash
npm test            # fast suite (vitest)
npm run typecheck   # tsc, strict
npm run test:slow   # slow suite: the statistical test of the heavens and full bot games (~1 min)
```

## Layout

- `src/back-to-ur/engine/` — pure, deterministic rules; see `engine/CONTRIBUTING.md` for how a
  system plugs in.
- `src/back-to-ur/content/` — loader, schema validator, check-content, bundle; `data/` holds the
  world as JSON (shapes in `data/README.md`).
- `src/back-to-ur/server/` — HTTP API, saves, logs. `src/back-to-ur/cli/` — `bin/ur`.
- `src/back-to-ur/web/` — the client: `src/tiles/`, `src/figures/`, `src/ambient/` (drawing),
  `src/ui/` (frame, overlays, dialogue, title), `src/panels/` (panel host; the interface is in
  `panels/types.ts`), `fonts/` (vendored by `tools/client/vendor-fonts.mjs`), `shots.json`,
  `playtests/` (scripts for `bin/ur playtest`).
- Tests mirror the layout under `tests/back-to-ur/`.

## The townspeople, in play

Everyone in the city is someone (engine §24). A stranger is treated as one: "And you?" or
"Ask about work" brings a person's request, sellers and beggars ask on approach, and some
requests (a witness, a loan, hiding a man) are asked only of someone met on an earlier day,
someone known to his people, or someone who has helped him or his kin. You hold at most three
promises at once; Commissions (`J`) lists what is asked of you, with "Let it go" to drop one,
and what is owed to you, with how each favour is used. People (`P`) lists everyone you have
spoken with, from the game itself (nothing is kept in the browser). `bin/ur people --person ID`
prints a person's storyline with each request's trust rule; `bin/ur session ID` shows what
was heard and done.
