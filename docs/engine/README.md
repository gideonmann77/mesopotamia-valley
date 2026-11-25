# Engine and server

The engine is the game's rules. It is a pure TypeScript function from (content, seed,
ordered list of actions) to a game state, plus a projection from that state to what
the player may see. The server wraps it in a small JSON-over-HTTP API, keeps one save
file per game and serves the client's static files. This document is the complete
specification of both. The overview in [`../README.md`](../README.md) governs; this
spec implements it.

**How to read the numbers.** Every number in this document is a game rule unless the
sentence cites a report. Historical anchors cite the reports in `reports/` by short
name: **R1740** (*Ur 1740 law trade city life*), **Fixer** (*Sumerian fixer roles and
Old Babylon*), **R1738** (*Ur 1738 city and final years*). A rule built on a historical
anchor but simplified for play says "simplification". Law paragraphs from the Laws of
Hammurabi (LH) or Ešnunna (LE) name the translation the report used, because R1740
warns that King's 1915 wordings are approximate.

**Ownership.** The world spec (`docs/world/`) supplies the content tables whose
schemas are defined here (§3). The client spec (`docs/client/`) consumes the API
(§17) and defines the screenshot views; this spec defines the commands (§2).

---

## 1. Package and process layout

```
bin/ur                          bash wrapper: cd to repo root; exec npx tsx src/back-to-ur/cli/main.ts "$@"
package.json                    at the repo root: scripts, dependencies (below)
src/back-to-ur/
  cli/                          main.ts (argument parsing for every subcommand), simulate.ts,
                                screenshots.ts, check-content.ts, play.ts, replay.ts
  engine/                       pure and deterministic; no I/O, no clock, no Node-only APIs
    rng.ts  hash.ts  calendar.ts  view.ts  setup.ts  newgame.ts  bot.ts  simulate.ts
    registry.ts  dispatch.ts  params.ts  schedule.ts  tablet_render.ts  leak.ts ...
    types/                      content.ts  state.ts  view.ts  actions.ts  events.ts
    systems/                    one file per system (time, movement, needs, trade,
                                credit, tablets, literacy, jobs, law, standing, combat,
                                rites, fortune, ending, lessons, …), each registering its
                                actions, dawn/watch hooks and view sections with
                                registry.ts; systems/index.ts imports them
  content/                      content loading and validation
    loader.ts  validate.ts  unicode.ts  schemas/<kind>.schema.json  data/<file>.json
  server/                       HTTP server, saves, logging
    app.ts  saves.ts  logs.ts
  web/                          client (owned by the client spec): TypeScript, CSS, HTML,
                                vendored fonts, shots.json; bundled to web/dist/
tests/back-to-ur/               vitest suites mirroring the layout above (§22)
```

- **Node.js 22 with TypeScript in strict mode** (`"strict": true`), run with `tsx`
  (no separate compile step for the server and CLI). `package.json` at the repo root
  holds the scripts: `npm test` (fast vitest suite), `npm run test:slow` (the
  statistical heaven test and full-game simulations, §22), `npm run build:web`
  (esbuild bundles the client into `src/back-to-ur/web/dist/`; `serve` and
  `screenshots` run it first if `dist/` is missing or older than its sources). The
  unrelated Python template in the repository (`src/email_worker/`, `pyproject.toml`,
  `uv.lock` and its tests) is left untouched.
- **Runtime dependencies: minimal.** The server uses Node's built-in `http` module and
  `JSON`; no web framework. Justification: one player per game, a handful of JSON
  routes and static files. The one content dependency is `@unicode/unicode-16.0.0`
  (official Unicode character names), used only by `check-content` and by the
  content build step that writes resolved code points into the bundle (§3.7).
- **Dev dependencies:** `typescript`, `tsx`, `vitest`, `fast-check` (property
  tests), `esbuild` (client bundle), `fontkit` (font-coverage test), `playwright`
  (Node; used by `bin/ur screenshots` and the client's browser unit tests).
  Setup is `npm install` then `npx playwright install chromium` (documented in
  `src/README.md`; `screenshots` prints that command and exits 4 if Chromium is
  missing).
- The engine must not import `node:*` modules, read `process`, `Date`,
  `Math.random`, `crypto` or anything environmental, so it could also run in a
  browser. A test enforces this by scanning the engine's imports and identifiers.
- **Money is exact.** Grains and sila are integers (JavaScript numbers that must stay
  `Number.isSafeInteger`; balances never hold fractions). Every formula multiplies
  first and divides once with explicit `Math.floor` or `Math.ceil` as stated; no
  floating-point value is ever stored in state.

## 2. The `bin/ur` command

`bin/ur --help` lists the subcommands. All accept `--content-dir DIR` (default: the
packaged `src/back-to-ur/content/data`). Exit code 0 means success.

| Subcommand | Arguments | Behaviour | Exit codes |
|---|---|---|---|
| `serve` | `--host` (default `127.0.0.1`), `--port` (default `8740`), `--data-dir` (default: `$UR_DATA_DIR`, else `/data/back-to-ur` if that directory exists, else `./var`), `--log-level` (`info`), `--no-trace` (the client records no session trace, §21.5), `--no-film` (the client records no session film, §21.7) | Validates content (refuses to start on errors, printing them), then serves the API and `web/` until interrupted. Prints `data dir DIR` (absolute) and `listening on http://HOST:PORT` when ready, and `session trace off` under `--no-trace`, `session film off` under `--no-film`. When the port is taken it says so and how to find the other instance: if `GET /api/health` on that port answers, `another bin/ur serve is already listening on http://HOST:PORT (data dir DIR)` (the health reply names its data dir), otherwise `port PORT on HOST is in use by another program`; then `find it with: lsof -nP -iTCP:PORT -sTCP:LISTEN`. | 0 on clean shutdown; 2 content errors; 3 port in use |
| `session` | `GAME_ID` or `--list`; `--data-dir` (as `serve`); `--json`; `--since` (an ISO time, or `30m` / `2h` / `1d` back from now) | Prints a readable account of a played session (§21.6): a summary header, the friction list, then one line per moment in time order, merging the save's action log (replayed from the seed to get each action's events and the game time), the server log's rejections and the client trace. `--json` prints the same as one object. `--list` prints every game in the data dir, newest first: id, name, last played (the save's or the trace's latest time), actions, real time played and whether a trace exists. | 0 ok; 1 no such game or unreadable data dir |
| `simulate` | `--seed N` or `--seeds A-B`; `--json`; `--repeat K` (run each seed K times and compare final state hashes); `--save-to DATA_DIR` (also write a normal save the server can open, and print `saved <game_id>` for each game); `--reveal` (print the heaven, end day and legal climate in the summary) | Plays complete games with the built-in bot (§20) and prints a summary per seed: days played, actions, cause of ending, final state hash, and a coverage table of the systems in §20. | 0 all games ended and every system exercised; 2 coverage incomplete; 3 nondeterminism under `--repeat`; 1 crash |
| `screenshots` | `--out DIR` (required), `--shots a,b,...` (default all), `--manifest PATH` (default `web/shots.json`), `--port` (default a free port), `--data-dir` (default `<out>/data`) | Starts its own server on that data dir (games are kept so a reviewer can open and play them with `bin/ur serve --data-dir <out>/data`), then for each entry in the manifest (§2.1) creates the game (applying its `setup` in-process), applies its action script through the API and, unless `capture` is false, opens the shot URL in headless Chromium, waits for `document.body.dataset.shotReady == "1"` (timeout 20 s) and saves `{name}.png`. Writes `report.json` (§2.1) and `index.html` (contact sheet). Needs Chromium for Playwright (`npx playwright install chromium`, a documented setup step); if it is missing the tool prints that command and exits 4. | 0 all shots saved; 4 any shot failed (listed) |
| `playtest` | `NAME...` (default all; a script's name, with or without its number, or a path to a `.json` script), `--out DIR` (required), `--port` (default a free port), `--data-dir` (default `<out>/data`), `--cpu-slowdown N` (Chromium's CPU throttling by N, at least 1, default 1: to play the scripts as on a loaded machine) | Plays the scripts in `web/playtests/` (client §11, Playtests) against its own server in headless Chromium **as a player does**: the keyboard, the pointer and the page's own controls; the page's read-only hook `window.__ur` only tells it where things are and when the game is idle. Each step is printed `ok`/`FAIL` with a detail; a failed step saves `{script}--failed-step-{n}.png`, stops that script and goes on to the next. Writes `report.json` (per script: steps, console errors and refused requests with the engine's message, shots, game id), `log.txt` and the PNGs a script asks for; a fresh run of a script first removes its old PNGs. Same Chromium requirement and exit 4 as `screenshots`. | 0 every script passed; 8 a step failed or a console error (listed); 4 Chromium missing |
| `check-content` | `--json` | Validates every content file (§3.18). Prints one line per problem and a summary line. | 0 no errors (warnings allowed); 1 errors |
| `texts` | `--check` (print only the findings), `--json` (`{"texts": [...], "findings": [...]}`) | Lists every player-visible string (§3.19), one per line: its source id (`<entity id>#<field>` for content, `engine/<file>:<line>` for the engine), its class and its text; then each finding of the designer-note check (rule, source, the words that matched, the text) and a summary line `N texts (C content, E engine): F findings`. | 0 no findings; 1 findings |
| `play` | `--url` (default `http://127.0.0.1:8740`), then a verb: `new [--seed N] [--name NAME]`, `list`, `view ID [--raw]`, `act ID JSON`, `content [--raw]`, `audit ID`, `originals ID` (prints the originals the game's ending has opened, §17.1, one per line: id, kind, title) | A thin HTTP client of the API, the complete command-line surface of the game. `view` prints a readable summary (or raw JSON); `content` prints the number of entities per kind in the bundle; `act` takes an action object as JSON and prints the events; `audit` fetches the view and the content bundle and runs the hidden-state leak check of §17.5 against them, printing `audit ok` or each finding. | 0 ok; 5 API error (body printed); 6 audit findings |
| `people` | `--district D` (a district id or its slug, e.g. `karum`), `--day d/M/Y` (a written date, e.g. `1/VIII/10`; default the first day), `--person ID`, `--json` | The operator's reading of the cast (§24.8), from content alone, without playing: for the day, who is where at each watch in each district (or the one asked), each person's current beat (situation and the three lines), change and request (hook), ties, evidence mark and source; `--person` prints one person's whole storyline, hours and ties. | 0 ok; 1 unknown district, person or date |
| `replay` | `SAVEFILE` | Loads a save, replays its action log from the seed and compares the result with the save's snapshot hash. Prints `replay ok <hash>` or the first diverging action index. | 0 match; 3 mismatch; 7 incompatible save |

`play` and `replay` are additions to the four subcommands named in the shared
contract: `play` gives every API operation a CLI spelling (per
`docs/reference/surface-parity.md`) and lets the validation workflow run without
ad-hoc HTTP calls; `replay` checks determinism of real saves.

### 2.1 Screenshot manifest

The client spec owns the list of shots in `src/back-to-ur/web/shots.json`. This spec
owns the format:

```json
{"version": 1,
 "viewports": {"D": [1280, 800], "N": [360, 740]},
 "shots": [
   {"name": "05-first-purchase", "viewport": "D", "seed": 11,
    "actions": [{"type": "talk", "params": {"person": "person.ipiq_marduk", "topic": "greet"}}],
    "setup": {"place": "place.quay_market"}, "capture": true,
    "shot": "trade", "title_screen": false,
    "same_pixels_as": null, "heaven_differs_from": null}
 ]}
```

- `actions` are API actions (§17.4) applied in order; any rejection fails the shot.
- `setup` (optional) is the **scripted-setup mechanism**: an object applied by the
  tool in-process to the fresh state from `new_game` before any action, through
  `engine.setup.apply(state, setup)`, which only `cli/` tools and tests may call. Its
  fields, all optional: `start_day` (day number `d`, §5.1) and `watch`; `place`
  (place id; the district follows); `known_signs` (sign ids, or `"tier:N"` for every
  sign of tiers 1–N); `end_day` (overrides the drawn end day; `start_day = end_day`
  starts in the flight phase); `heaven` (`silent` or a domain id); `climate`
  (§9.6 facts); `job_truths` (job id → `sound` | `void` | `false`, applied when that
  job is drawn); `grant` (`{"silver_grains", "goods": [{"good", "qty"}], "tablets":
  [tablet specs as in §3.16], "loans": [{"debtor", "kind", "amount", "loan_type"?,
  "status": "open" | "due" | "defaulted", "pledge"?: {"person"} | {"field"}}], "donkey": bool,
  "conditions": [{"kind", "days"}]}`; a granted loan is one the player made this month,
  due this month, written, witnessed, enveloped and held by the player, its debt in the
  given status, its pledge held (§9.3); no silver moves and no event fires);
  `offer_jobs` (job ids offered at once); `cases` (`[{"against": person,
  "claim": {...}, "stage": "oath_ordered" | "filed", "swearer": "player" |
  person, "statement_true": bool}]`; `statement_true` fixes whether the statement to
  be sworn matches the case's facts); `standing` (faction → score); `weather` (`{"rain": bool}` for the
  start day). The setup is recorded in the save beside the seed (saves are never
  served) so `replay` reproduces the game; it never appears in a view.
  A `place` other than the scenario's start place, or a `start_day` after 0, starts the
  game **past the toll** (#48, decided): the triggers `arrival`, `royal_pass_shown` and
  `first_silver_weighed` count as fired, silently (no lesson, no errand, the arrival
  thought not pending), so the toll inspector's lessons and errands belong only to a game
  that begins at the toll; and no errand (`mode: errand`, the first-day thread of jobs.md
  "Errands") is offered in such a game, whatever trigger would offer it (#60). `first_silver_weighed` keeps its meaning (§16): the first
  silver weighed out in a game that starts at the toll is the toll.
- `capture: false` makes an entry a **game-only** entry: the game is created and
  kept, its id is reported, no PNG is taken (used for games the validation opens by
  hand, such as a second oath game whose statement is false).
- The page opened is `/#g={game_id}&shot={shot}` (or `/` when `title_screen` is true).
- `expect` (required on every captured entry) lists what must be on screen at
  capture: `[{"selector": css, "text"?: regex}]`, each met by a visible element matching
  `selector` whose text matches `text` (case-insensitive). A mark that is absent fails
  the shot: `report.json` lists it in the entry's `missing` and `ok` is false. This
  catches a shot that captures cleanly but shows the wrong state.
- `same_pixels_as: "28-rite-a"` makes `report.json` record whether the two PNGs are
  identical after decoding; if they are not, the shot fails. `heaven_differs_from: "28-rite-a"` makes the tool
  check, in-process and server-side, that the two games have different heavens; it
  records only `heavens_differ: true|false`, never which heavens.

**`report.json`** (one format, used by both validation workflows):

```json
{"version": 1, "ok": true,
 "shots": [{"name": "29-rite-b", "game_id": "…" , "png": "29-rite-b.png",
            "failed_actions": 0, "console_errors": 0, "overflow": [],
            "fonts_loaded": true,
            "same_pixels_as": {"other": "28-rite-a", "identical": true},
            "heavens_differ": true}]}
```

`game_id` is null for the title screen; `png` and `fonts_loaded` are null for
`capture: false` (no page is opened);
`same_pixels_as` and `heavens_differ` appear only on entries that request them;
`missing` (the absent `expect` marks) and `error` (why the shot failed) only on a
failed entry.

## 3. Content: entity kinds and schemas

Content is JSON under `src/back-to-ur/content/data/`, rendered from the world spec's
tables (`docs/world/`). Each kind is one file holding a JSON array of objects (except
`legend.json` and `scenario.json`, one object each). JSON Schema files
(draft 2020-12, restricted to the keywords `type`, `properties`, `required`,
`additionalProperties`, `enum`, `const`, `pattern`, `minimum`, `maximum`, `minItems`,
`maxItems`, `items`, `$ref` to `#/$defs/...`, `oneOf`) live in `content/schemas/`.
`validate.ts` implements exactly that subset; no external validator is used. Every
object rejects unknown properties.

**Identifiers** follow the world spec: `<prefix>.<slug>`, slug matching
`^[a-z0-9_]{1,47}$`, unique across all content and never changed once published
(saves refer to them). Prefixes and files:

| Prefix | Kind | File |
|---|---|---|
| `district.` | district | `districts.json` (+ `legend.json`, the shared map legend) |
| `place.` | place | `places.json` |
| `person.` | person (principal) | `people.json` |
| `person.` | townsperson (same prefix; ids unique across both files) | `townspeople.json` (§3.20) |
| `spot.` | a named standing place on a district map | `spots.json` (§3.21) |
| `good.`, `item.` | trade good, everyday item (same schema) | `goods.json` |
| `service.` | priced service | `services.json` |
| `month.` | month of the game calendar (`month.si10_08`) | `months.json` |
| `rite.` | festival or public rite | `rites.json` (months refer to rites by id) |
| `yearname.` | year name | `year_names.json` |
| `sign.` | cuneiform sign | `signs.json` |
| `tablet.` | tablet template | `tablet_templates.json` |
| `job.` | commission or errand | `jobs.json` |
| `codex.` | codex entry | `codex.json` |
| `law.` | law | `laws.json` |
| `power.` | god, demon or the dead | `powers.json` |
| `remedy.` | rite, offering, amulet or remedy the player can use | `remedies.json` |
| `event.` | daily, scheduled or eve event | `events.json` |
| `rumour.`, `report.` | rumour; ghost or monster report (same schema) | `rumours.json` |
| `lesson.` | tutorial beat | `lessons.json` |
| — | the protagonist and the start (`docs/world/protagonist.md`) | `scenario.json` |
| — | glossary: `[{term, gloss, source}]`, one plain-English gloss per Akkadian or Sumerian term, rendered from the glosses the world spec already writes (`tools/content/glossary.ts`; client §9) | `glossary.json` |
| `artifact.` | an original behind a citation: a tablet, letter, law paragraph, inscription, object, site record or sign form (§3.22; world `artifacts.md`). Optional: a content directory without it has no artifacts | `artifacts.json` |

**Common fields on every entity** (except where noted): `id`, `mark` (`attested` | `inferred` |
`invented`), `source` (string; required non-empty when mark is `attested` or
`inferred`, e.g. `"R1740: ARCHIBAB 4, p. 81"`), `note` (optional string, never sent
to the client). Text shown to the player is English with Akkadian/Sumerian terms in
the markup the world and client specs agree on; the engine passes text through.

Common types used below: **watch** = `dawn|morning|midday|afternoon|evening|night`;
**date** = `{"yearname": yearname id, "month": 1-12, "day": 1-30}` (the written
date; month numbers are the same under every year name); **grains**, **sila**,
**milli-bulk** are non-negative integers; **bp** = basis points, integer 0–10,000.

**Days written in content.** The world writes days of the month as on tablets: 1,
8, 15 and 22 stand for playable days 1–4 (§5.1). Wherever a content field takes
a playable day (`days`, `day`), the renderer converts a written day `w` to
`1` if `w = 1`, `2` if `w ≤ 8`, `3` if `w ≤ 15`, else `4`; so a documented event on
an unplayed day happens on the next playable day, and days after 22 on day 4.

**Mapping from the world's tables.** Where the world's column names differ from
the fields here, the world file says how each column maps (each world file has a
"Machine data" section). A world prose column that has no field here (aims,
speech, evidence prose) goes to `note` (never sent) or to `public.bio`.

### 3.1 `districts.json` and `legend.json` — district and map legend

`legend.json` is the shared legend: one character → `{"tile": id, "walk": "yes"|"no"|"slow"|"inside"|"beside", "mark", "source"}`,
with tile ids from the world legend (`districts.md`), which the client renders one
for one (client §2.5). `inside` tiles are walkable only by a player who is in that
place (entered through its door); `beside` tiles are not walkable but are used from
an orthogonal neighbour.
Upper-case letters (places) and digits (exits) are not in the shared legend; each
district declares its own.

| Field | Type | Rule |
|---|---|---|
| `name` | string | |
| `outer` | bool | outside the walls (robbery row F9 applies) |
| `map` | array of strings | ASCII tile map; all rows equal length; 16–96 columns, 12–64 rows (the world's are 40 × 28) |
| `places` | object: upper-case letter → place id | |
| `exits` | array of `{"digit": "1"-"9", "at": [x, y], "to": district id, "to_digit", "mode": "walk"|"boat" (default walk), "moments": int 1–18 (default 6)}` | symmetric: the paired exit names this one back with the same mode and moments |

`check-content` requires: every map character is in the shared legend, `places` or
`exits`; every place letter and exit digit is used; each exit's `at` holds its digit;
every place door and exit is reachable from every exit over tiles whose `walk` is
`yes` or `slow` (4-neighbour search); the district graph is connected by walk exits.
The player arriving through an exit appears on the paired exit's tile.

### 3.2 `places.json` — place

`name`, `district`, `letter`, `kind` (the world's list: `house`, `workshop`, `shop`,
`tavern`, `office`, `temple`, `chapel`, `court`, `storehouse`, `market`, `landing`,
`field`, `yard`, `ruin`, `well`), `who` (person ids usually found there), `owner`
(person id, optional), `open` (array of watches when a visitor can enter or use it;
residents always can), `closed_on_festivals` (bool), `dress` (required garment
quality 0–3, default 0), `actions` (the world's verbs, below), `terms` (below), `field`
(for kind `field`: `{"yield_sila": int}`), `sealed` (bool: entering needs an order,
§11.5), `sign` (the sign at its door, client §3.1: `beer_jar`, `balance`, `tablet`,
`guardian`, `loaves`, `copper`, `crescent`, `reed_post`, `jars`, `halter`, `bricks`,
`shield`, `liver`, `house`, or null for an open place with no door: a landing, market,
ruin, well or field). A chapel with `store` keeps tablets for the player, like his house's
store.

**Verbs and the actions they allow** (§17.4):

| World verb | Engine actions |
|---|---|
| `talk` | `talk`, `approach`, `give` |
| `buy` / `sell` | `buy` / `sell` |
| `weigh` | `check_weights` |
| `hire` | `hire` |
| `rent` | `rent` |
| `store` | `store`, `take`, `rent` of storage where `rent` is also listed |
| `lend` / `borrow` / `write` | `lend`, `borrow`, `repay` with receipt, `request_certificate` (elders only) — a scribe is present |
| `read` | `read`, `ask_reading`, `investigate` with `read` or `examine` on a tablet kept here |
| `swear` | `swear` (venue `oath`) |
| `offer` | `rite` |
| `consult` | `seek_healer`, `rite` of kind divination or dream reading, `investigate` with `consult_scribe` |
| `eat` / `drink` / `sleep` | `eat` / `drink` (water at a `well`) / `sleep` (lodging) |
| `work` | `work` |
| `petition` | `sue`, `appear`, `request_order`, `denounce`, `settle` where the place has a `court` term; elsewhere `talk` only |
| `search` | `search` |
| `learn` | `study`, `tutor` |

`terms` (all optional): `goods` (`[{"good", "sells": bool, "buys": bool, "months"?:
[1-12], "watches"?: [watches]}]`; an entry with `months` or `watches` is traded only
in those months and watches: outside them it is not in the view's market and `buy`
or `sell` of it is rejected `not_here`; `keeper`: person id, the keeper of all the
place's goods), `fees` (verb → grains, overriding the engine defaults in this
spec), `court` (`{"venue": "elders"|"judges"|"oath", "days": [1-4], "watches": [watches]}`),
`hire` (service ids offered, including `lodging`, `storage` and `room` services for
`sleep` and `rent`), `remedies` (remedy ids), `healer` (`asu`|`ashipu`), `school`
(bool), `standard_weights` (bool: the temple weights against which scales are
checked), `stall` (bool: donkey stall), `water` (bool).

A verb in `actions` whose engine actions need a term (trade needs `goods`, a court
needs `court`, `consult` needs `healer` or `remedies`, `learn` needs `school` or a
tutor in `who`) without that term is a `check-content` error.

### 3.3 `people.json` — person

| Field | Type | Rule |
|---|---|---|
| `name`, `name_signs` | string; array of sign ids and `{"unlisted": "syllables"}` tokens | how the name is written on tablets, in the game's abbreviated spelling: the personal marker (`sign.n1` DIŠ for men, `sign.sal` MUNUS for women), then the signs of any divine element in the name (e.g. ᵈEN.ZU for Sîn), then the rest of the name as one `unlisted` token (drawn as unlearnable wedges, §10.4) |
| `father` | string or null | the father's name, written on tablets after DUMU ("son of"); rendered with the same rule as `name_signs` |
| `sex` | `m`, `f` | |
| `class` | `awilum`, `mushkenum`, `wardum` | the world's *amtum* is `wardum` with sex `f` |
| `role` | string from the world's role list (e.g. `baker`, `scribe`, `judge`, `elder`, `priest`, `soldier`, `merchant`, `farmer`, `healer_asu`, `healer_ashipu`, `tutor`, `forger`, `toll_inspector`) | |
| `home` | place id | |
| `faction` | `ward`, `merchants`, `temple`, `garrison`, `none` | |
| `leader` | bool | one leader's knowledge counts as the whole faction's (§12.3) |
| `schedule` | object: watch → place id, `"home"` or `"away"` (out of the six districts and unmeetable); all six watches | |
| `schedule_overrides` | array of `{"months": [1-12]?, "days": [1-4]?, "festival": bool?, "from": date?, "until": date?, "watch": watch, "place": place id, "home" or "away"}` | first match wins; `from`/`until` (inclusive) bind an override to one year, since months VIII–III occur twice |
| `traits` | `{"honesty": 0-100, "piety": 0-100, "temper": 0-100}` | hidden |
| `household` | `{"income_grains": int, "expenses_grains": int, "savings_grains": int, "barley_sila": int, "harvest_income_grains": int}` per month | hidden |
| `seal` | `{"formula": string, "signs": [sign ids and unlisted tokens]}` or null | e.g. "servant of Samsu-iluna". `signs` is the inscription: the owner's `name_signs`, `sign.tur` (DUMU) and the father's, then `sign.arad` (ÌR, "servant") and either `sign.lugal` plus the king's name as an unlisted token, or the god's signs |
| `secrets` | array of `{"id", "text", "discover": ["ask_witness"|"visit_debtor"|"rumour"|"talk"], "mark"}` | hidden until discovered |
| `weapon` | good id or null | carried in combat |
| `flight` | `go_with_player_if_asked`, `kin`, `stay` | choice at the ending |
| `rebel_associate` | bool | dealt with the rebel administration (garrison cares) |
| `aims`, `knows` | text; array of `{"fact", "text"}` | used by `talk` and investigation; hidden unless spoken |
| `public` | `{"appearance": string, "bio": string}` | sent in the content bundle |

### 3.4 `goods.json` — good

| Field | Type | Rule |
|---|---|---|
| `name` | string | |
| `written` | string | how a tablet writes the good (`goods.md` "Written on tablets"): its Sumerian logogram, transliterated (§3.8) |
| `unit` | `sila` (volume), `shekel_wt` (weighed, about 8.4 g, R1740), `mina` (60 `shekel_wt`), `count` | base unit of quantity |
| `price_qty` | int | quantity the base price refers to (barley: 300 sila) |
| `base_price_grains` | int | price of `price_qty` units at seasonal factor 1000 |
| `seasonal` | 12 ints, months I–XII, permille, 100–5000 | |
| `lot` | int | smallest tradable quantity (barley: 10 sila) |
| `bulk_milli` | int per base unit | 1 bulk ≈ 5 kg (simplification) |
| `market_depth` | int | units a market absorbs before its price moves 10% |
| `shelf_days` | int or null | null = does not spoil |
| `decay_bp` | int | share lost per day after `shelf_days` |
| `food` | `{"satiety": int, "thirst": int}` or null | per lot |
| `clothing` | `{"slot": "garment"|"cloak", "warmth": 0-2, "quality": 0-3}` or null | |
| `weapon` | `{"attack": -10..15, "damage": 1-3, "guard": 0-10}` or null | |
| `amulet` | `{"domain": domain id}` or null | wearing it counts as the domain's rite (§14.4) |
| `household_god` | bool | carried in the flight as a god |
| `weights` | `true_set`, `false_set` or null | owning one allows `weights: own_true` or `own_false` (§8.4) |
| `material` | bool | straw and clay for `repair_house` with `method: self` (§7.3) |

**Services** (`services.json`): `name`, `kind` (`porter`, `donkey`, `donkey_driver`,
`boat`, `boat_passage`, `scribe`, `scribe_reading`, `witness`, `school`, `tutor`,
`healer`, `diviner`, `plasterer`, `lodging`, `storage`, `room`, `house`, `labour`),
`price_grains` or `price_sila`, `per` (`day`, `use`, `trip`, `month`, `tablet`,
`night`), `mark`, `source`. Where a service exists its price replaces the default
this spec gives for it.

**Barley anchor.** The world's barley good must use `base_price_grains` 180 per
`price_qty` 300 and seasonal 400 for months I–V and 660 for VI–XII, which reproduces
"about 0.40 shekel/gur in months i–v; about 0.66 in months vi–xii" (R1740, price
table, Farber's Samsu-iluna years 1–11 averages). `check-content` warns if not.

### 3.5 `months.json` — month of the game calendar

One entry per month of play, from `month.si10_08` to `month.si12_03` (20 entries;
§5.1 needs VIII Si 10 to II Si 12 at least; month III of Si 12 is defined so that
every day a game can reach has a month, and the end day always falls before it).
`yearname` (id), `number` 1–12, `name` (as the world chooses; R1740 notes the 1740
name of month viii is unverified), `season` (`spring`, `summer`, `autumn`,
`winter`), `tags` (array from the client's season tags: `sowing`, `first-rains`,
`rains`, `mud`, `cold`, `green`, `flood`, `harvest`, `gold`, `stubble`, `heat`,
`dust`, `glare`, `date-harvest`), `farm_work` (text),
`weather` (`{"rain_bp": int, "cold": bool, "hot": bool, "flood": bool, "dust": bool}`),
`weather_text` (the month's weather in words, for the client),
`festivals` (array of `{"rite": rite id, "day": 1-4}`),
`documented` (array of `{"day": 1-4, "text", "mark", "source", "spoiler": bool}`:
dated events from the reports, surfaced as `scheduled` events on their day; a
`spoiler` entry, about the abandonment of Ur, is never surfaced and is used only by
the epilogue's coda).

**`rites.json`** (`rite.`): `name`, `deity` (power id or null), `places` (place
ids, or `"all"`), `closes` (place kinds), `public` (bool: a public festival; only a
public festival closes places, §5.4, makes a day a festival day for
`schedule_overrides` and appears as the view's `time.festival`), `mark`, `source`. Attending a festival
means being at one of its `places` on its day in a day watch (dawn to afternoon);
it counts once per festival day (§12.2).

### 3.6 `year_names.json` — year name (rendered from world `calendar.md`)

`king` (`samsu_iluna`, `hammurabi`, `rim_sin_i`, `iluni`, `rim_sin_ii`), `year`,
`si_equivalent` (`{"year": int, "month_from": 1-12}`: the Samsu-iluna year and month
this year name corresponds to, for ordering dates across kings), `rebel` (bool),
`text`, `signs` (array of sign ids and unlisted tokens), `mark`, `source`. Must
include Samsu-iluna years 10–12, every year name used by a scenario tablet, job or
template, the Iluni year and both Rim-Sin II formulas (R1740: Iluni seals from
28/ix/Si 8; R1738: two parallel Rim-Sin II formulas for one year, Si 9 = 1741).
Several year names may share one `si_equivalent` year.

### 3.7 `signs.json` — cuneiform sign

`unicode_names` (array of one or more official Unicode character names, e.g.
`["CUNEIFORM SIGN KU3"]`), `translit` (e.g. `"kù"`), `reading` (Akkadian), `meaning`,
`tier` (the world's six: 1 numbers; 2 silver, grain and measures; 3 goods; 4 people
and ranks; 5 contract words, including the date words; 6 gods and the city),
`order` (int: the teaching order within the sign's tier, unique within the tier; signs
are taught tier by tier, then by `order`), `numeral`, `fraction`, `unit`, `unit_seq`
(below, §3.8), `mark`, `source`.
Content never states code points by hand. `check-content` and the content build
step (`content/unicode.ts`) resolve each name in `unicode_names` against the official
Unicode 16.0 character names from the `@unicode/unicode-16.0.0` package; the build
writes the resolved code points as `glyph` into the content bundle, and the engine
reads only that. A name that does not resolve, or resolves outside
U+12000–U+1254F, is an error; a code point is never guessed or typed in. (R1740 notes a scribe
could manage with 82 signs; about 80 signs is the target size.)

### 3.8 `tablet_templates.json` — tablet template

`kind` (`loan`, `receipt`, `sale`, `lease`, `partnership`, `pledge`, `verdict`,
`no_claim`, `lost_certificate`, `royal_pass`, `letter`, `exercise`), `loan_type`
(for loans: §9.1), `slots` (object: name →
`person|sum_silver|sum_barley|good|date|month|place|clause|text`; `{day}`, `{month}`
and `{yearname}` are built-in slots filled from the tablet's `date` and are never
declared), `lines` (array of
`{"side": "obverse"|"reverse"|"envelope", "translit": "string with {slot}", "signs": [sign id, "{slot}" or {"unlisted": "token"}], "translation": "string with {slot}", "fact": "kind"|"party"|"sum"|"date"|"due"|"clause"|"witness"|"seal"|null}`),
`text_defaults` (object: text slot name → `{"translit", "gloss"}`, the value of every
`text` slot that is not a name when nothing fills it), `mark`, `source`.

- **Two readings of a slot.** A slot value is an id, a number, a name (a plain string
  in a `text` slot) or a word in its two readings, `{"translit": "…", "gloss": "…"}`.
  Every slot renders to signs, a transliteration (put into the line's `translit`) and
  an English gloss (put into its `translation`), following `tablets.md` "Two readings
  of a slot": names read the same in both; a sum of silver reads "20⅓ GÍN" / "20⅓
  shekels" and a sum of barley "1 GUR 2 BÁN 5 SILA₃" / "1 gur 2 ban 5 sila" (the line
  writes the commodity: "{amount} KÙ.BABBAR" / "{amount} of silver"); a month reads its
  number / its Roman numeral; the year name reads its signs as read / its English text
  (a variant the record gives in brackets is left out); a good reads its `written` form
  (§3.4) / its name in lower case; a two-readings value reads as given, its signs taken
  from its transliteration (numbers by the number rule, a word whose every part is a
  sign's reading by those signs, any other word unlisted). A translation line starts
  with a capital. In "{x} DUMU {father}" a woman is written DUMU.MUNUS, "daughter of",
  and a father written "—" (not known) is left out of both lines. No English word ever
  stands in a transliteration and no logogram in a translation (apart from names).

- `signs` lists, in writing order, the learnable signs of the line (ids from
  `signs.json`) and slots; every other word of `translit` (syllables, names, and the
  **deferred** words KIŠIB, ŠÁM, KAM, DI.KU₅, NA₄) is an `unlisted` token. A deferred
  word is never given a sign id or a code point; it is drawn as unlearnable wedges
  (§10.4) and appears in transliteration only.
- Slot rendering: persons by their `name_signs` (and `father` after `sign.tur`);
  numbers by the signs that carry `numeral` (1–9, 10, 20, 30, 40, 50, 60), written as
  tens then units, sexagesimal above 59 (60 as the sign with numeral 60);
  fractions of a shekel or mina by the signs that carry `fraction` (`1/3`, `2/3`,
  `5/6`), with remaining grains written as a number and the grain unit; units of
  measure by the sign that carries `unit` (`shekel`, `grain`, `mina`, `sila`, `ban`,
  `gur`), or by its `unit_seq` when the unit is written with several signs (MA.NA);
  dates by `sign.iti` + month numeral, `sign.ud` + day numeral, `sign.mu` + the year
  name's `signs`. A number that cannot be written exactly with these signs is
  rendered as the nearest sum and the line is marked `approximate` (never shown).
- **Readability of a line** (§10.4) counts only its sign ids; unlisted tokens never
  count. A line with no sign ids becomes readable when every sign id on the same
  side is known (the reader follows the formula from context), or through a heard
  reading.

### 3.9 `jobs.json` — commission

| Field | Type | Rule |
|---|---|---|
| `title`, `claim_text` | strings with `{debtor}`, `{amount}` slots | what the giver says |
| `giver` | person id | |
| `mode` | `debt`, `scripted`, `errand` | `debt`: facts generated by §18.1; `scripted`: the variants and clues are written in content (below); `errand` (tutorial beat: carry, fetch, pay, greet) has no truth draw and no tablet, and completes when its `goal` is done: `{"action": type, "params": {...}}`, matched when an accepted action of that type that did what it names (a `buy` or `sell` that bought or sold: a refused haggle, which leaves the action accepted but nothing traded, does not count) has at least those params (numbers: at least that value; a `qty` is counted across every such action since the errand was accepted, so two loaves bought one at a time do a goal of `qty` 2, #47; a `talk` goal is also met by `approach` to that person, which greets as `talk` `greet` would, §17.4.1). Errands also carry `offer_on` (a §16 trigger; default: `talk` with `topic: work` to the giver), optional `marks` (place and person ids: where the goal can be done when the goal names no place or person to go to, §16) and are accepted automatically when offered |
| `claim` | `{"kind": "silver"|"barley"|"goods"|"person"|"document"|"defence"|"culprit", "against": person id, role or null, "subject": person or good id?, "amount": {"min", "max"}?}` | what the giver wants from whom. `defence`: the giver is the accused and wants to be cleared; `culprit`: find who did it; `document`: a certificate, a new tablet or an archive |
| `loan_types` | subset of `hubullum`, `qiptum`, `simple`, `partnership` | `debt` mode |
| `truth_weights` | `{"sound": int, "void": int, "false": int}` permille summing to 1000 | not for errands |
| `void_reasons` | subset of `edict`, `paid`, `lost_certificate`, `rebel_doubted`, `renewal`, `crown_review` | `debt` mode |
| `false_kinds` | subset of `forged`, `invented`, `wrong_person` | `debt` mode |
| `variants` | `{"sound": text, "void": text, "false": text}` | `scripted` mode: the hidden facts of each variant (never sent) |
| `clues` | array of `{"method": investigate method, "target": person, place or tablet id or null, "texts": {"sound"?, "void"?, "false"?, "all"?}}` | `scripted` mode: what that method on that target yields under each variant (`all` for a variant without its own text); a variant with neither yields the target's neutral line ("he knows nothing of it"). A `read` or `consult_scribe` row needs no target (it reads the job's tablet); a row with a null target matches any target of its method. Texts never name the variants. `check-content` requires that every two variants with non-zero weight get different texts from at least one row, so that investigation can tell them apart |
| `template`, `tablet`, `tablet_date` | tablet template id; optional slot values per variant (`{"all"?, "sound"?, "void"?, "false"?: {slot: value}}`, a variant's values over `all`'s); optional date per variant (same keys, each a date) | the tablet the giver hands over or that the clues read, if any. It is written when the job is drawn, dated `tablet_date` (default: that day), with the giver and the party `against` as its parties; slots not given are filled from them and from witnesses. A `tablet_date` without a template is a `check-content` error |
| `laws` | law ids | cited in its codex unlocks and its hearings |
| `reward` | `{"percent": int}` of what is recovered, `{"grains": int}`, or `{"goods": [{"good", "qty"}]}` | default 20% (LE §14's "1 shekel in 5", Fixer, profession uncertain) |
| `available` | `{"from": date, "until": date?, "again": date?, "district": id?, "standing": {faction: min}?}` | offered from `from` to `until`; `again`: from that date the job may be offered a second time (a new instance with a new draw) once the first is closed; `district`: where the giver must be met for the offer (§18.1). `check-content` requires the giver's schedule to put him, at some watch, where he can be met in that district (§5.4) |
| `deadline_days` | int | default 16 |
| `beats` | object: beat id → text | optional: `offer`, `accept`, `success`, `void_found`, `false_found`, `fail`; a missing beat uses the engine's stock line for that beat |

**Outcomes of a scripted job** follow §18.3 with the claim in place of a debt: under
`sound`, demanding, suing or the lawful route the world names wins; under `void`, the
party `against` gives the variant's reason and a suit is dismissed; under `false`,
acting against that party is wrongful (seizure, wrongful entry or a false accusation
before the court, which the court treats like a forged claim, §11.3). For `defence`,
the court orders the oath to the giver (§11.4) and the variant decides whether his
statement is true; for `culprit` and `document`, the job closes when the player
reports (`return_job`) or names a person before the court (`denounce`). A `culprit`
job's `against` is the person the sound variant names: naming him before the judges
is upheld under `sound`; under `false` the giver is the culprit and naming the giver
is upheld (the job closes `reported_false`); under `void` there was no crime, any
naming is a false accusation and the job closes by `return_job` with `void`. A
`document` job whose `subject` is a place with the `search` verb is recovered by a
search of that place, lawful with an `enter` order (§11.5) on the job's tablet.

### 3.10 `codex.json` — codex entry

`topic` (`people`, `places`, `law`, `money`, `writing`, `food`, `houses`, `gods`,
`calendar`, `trade`, `history`, `record`), `title`, `body`, `mark`, `source`,
`unlock` (one of: a lesson trigger of §16, including `first_enter:<place>` and
`first_meet:<person>`; `"start"`; `"ask"`, meaning the entry unlocks when the player
uses `talk` with `topic: ask_about` and `subject` = this entry's id, which the
engine offers among the topics of a person whose role knows its topic (§17.4); or
`"ending"`), `ask` (`{"label", "heard"}`, present exactly on the entries of world
`codex.md` "Heard in the town": the ask words and the line the person asked says; an
`"ask"` entry without it is a content error), `spoiler` (bool: never in the content bundle; a spoiler entry's
`unlock` must be `"ending"` and it is shown only under "What the record says" after
the epilogue). An entry listed in a lesson's `codex` also unlocks with that lesson.
The entry with id `codex.coda` holds the historical coda shown after the epilogue
(`spoiler: true`).

### 3.11 `laws.json` — law

`text` (the paragraph as shown), `citation` (e.g. `"LH §114 (King 1915, via Fixer)"`),
`translation_basis` (`roth`, `king`, `westbrook`, `yaron`, `edict`), `mark`, `source`,
`consequence` (one engine rule key from §11.7, or `null` for flavour). Unknown keys
are errors.

### 3.12 `events.json` — random and scheduled event

`kind` (`fortune` | `ambient` | `system` | `scheduled` | `eve`), `row` (for
`fortune`: a row id from §14.2, or `dream_good` / `dream_bad` for dream texts),
`event_type` (for `system`: the §17.3 event type whose text this is, e.g.
`roof_leak`), `months` (for `ambient`: months it may occur), `where` (place id,
district id or null), `date` (for `scheduled`), `text`, `readings` (optional
`{"pious": text, "practical": text}`: both are spoken by people in every game),
`effect` (one of `none`, `close_places:{kinds}`, `price_shock:{good, permille,
days}`, `unlock_codex:{id}`, `wall_work`), `mark`, `source`. Each fortune row needs
at least two texts. **Ambient** events are colour: each dawn one draw on
`ambient/<d>` fires with 2500 bp, choosing uniformly among the rows eligible by month
and the player's district; they apply their `effect` and are never touched by the
heaven.

### 3.13 `rumours.json` — rumour

`text`, `readings` (optional `{"pious", "practical"}`), `about` (person, place or null), `true` (bool, hidden), `foreshadow` (bool),
`from` (date), `weight` (int), `heard_at` (array of place kinds), `mark`, `source`.
`report.` entries (ghost and monster reports) are rumours with `true: false`
omitted (their truth is never stored) and `readings` required.

### 3.14 `remedies.json` and `powers.json` — what the player can do for the gods, and the gods

`powers.json` (`power.`): `name`, `kind` (`god`, `demon`, `ghost`, `dead`),
`spheres` (text), `places` (place ids), `mark`, `source` — sent in the bundle for
the codex; it has no engine effect. The engine's six domains (§14.1) are not content.

`remedies.json` (`remedy.`): `name`, `deity` (power id), `kind` (`offering`,
`purification`, `kispum`, `personal_offering`, `divination`, `dream_reading`,
`other`), `place_kinds` or `places`, `cost` (`{"grains": int, "goods": [{"good",
"qty"}]}`), `moments` (int), `domain` (one of the six in §14.1, or `null`; must match
the table in §14.4), `words` (text spoken), `answers` (for `divination` and
`dream_reading`: `[{"text", "valence": "favourable"|"unfavourable"}]`, at least one
of each), `mark`, `source`. Amulets are goods (§3.4), not remedies.

### 3.15 `lessons.json` — lesson

`trigger` (one of §16), `speaker` (person id, or a role: the first person of that
role present, else the nearest person, else none; or `self`: the protagonist's own
thought, never said by anyone else), `text` (≤ 180 characters),
`reminder` (one line for the Learned list), `codex` (array of codex ids, possibly
empty; each is unlocked when the lesson fires).
At most one lesson per trigger; a trigger with no lesson emits nothing
(`check-content` warns, listing them).

### 3.16 `scenario.json` — the start (one object, rendered from `docs/world/protagonist.md`)

`player` (`{"name", "names_allowed": [names], "names_allowed_signs": {name: sign tokens}, "names_allowed_meanings": {name: text}, "name_signs", "father", "seal": {"formula", "signs"}, "home": place id}`;
`names_allowed_signs` writes each allowed name by the `name_signs` rule, the divine
element given by the world; a name without an entry is one unlisted token;
`names_allowed_meanings` is each name's meaning, shown at the name choice),
`start` (`{"district", "place", "watch", "silver_grains", "goods": [{"good", "qty"}], "donkey": bool, "garments": [good ids], "roof": 0-100, "house_store": [{"good", "qty"}]}`),
`known_signs` (sign ids known at the start), `tablets` (array of tablet specs:
`{"template", "slots": {slot: value}, "date", "holder": "player"|person id,
"kept": "carried"|"house"|"chapel"|"person", "at"?: place id (for chapel or person),
"envelope": {"present", "intact"}, "condition": "intact"|"damaged"|"broken",
"count"?: int (identical copies, default 1), "sealed_by"?: [person id, "player" or
{"formula", "signs"?} for an unnamed official], "witnesses"?: [person ids],
"parties"?: {role: person id or "player"}}`), `household`
(person ids living at the player's house), `standing` (`{"ward", "merchants",
"temple", "garrison"}`). A name chosen at New game must be `name` or one of
`names_allowed`; the seal and tablets then use it, written with the same rule as
`name_signs`.

### 3.17 Public projection (`GET /api/content`)

| Kind | Sent fields |
|---|---|
| district | all |
| place | `id, name, district, kind, open, dress, services` (fees, kinds), `actions`, `sign`, `mark, source` |
| person | `id, name, sex, class, role, title (when the content has one, #58), home, faction, seal.formula, public, mark, source` |
| townsperson | `id, name, meaning, sex, class, role, title, home, district, faction, looks, public, mark, source` (never `beats`, `at_end`, `secrets`, `knows`, `aims`, `voice`, `ties`, `schedule`, `schedule_overrides`, `household`, `traits`) |
| spot | all |
| good | all except `market_depth` and `amulet.domain` |
| month | all except `documented` (its entries reach the player only as `scheduled` events on their day) |
| rite | all |
| year_name | `king, year, text, mark, source` (not `si_equivalent`, not `signs`) |
| sign | `id, glyph, tier, order` only; readings and meanings come in the view when known |
| codex | entries with `spoiler: false` |
| law | all except `consequence` |
| remedy | all except `domain` |
| power, legend, service | all |
| lesson | all |
| scenario | `player.name`, `player.names_allowed`, `player.names_allowed_meanings` (for the New game name choice) and `household_people` (the scenario's `household` person ids under a key of their own, since the key `household` is a hidden-state key of §17.5, so prompts name them alone, client §5.3) only |
| glossary | `glossary`: an object term → gloss (client §9) |
| tablet template | `templates`: `id, kind, loan_type` (null unless a loan), `slots` only (for `commission_forgery` and the loan types the credit form offers; never lines or rendered text) |
| artifact | `artifacts`: every artifact with `spoiler: false`, all fields except `used_by` and `note`; and `artifact_index`: an object from a source line to the artifact ids it leads to (§3.22, "Reaching an artifact"), for every sent entity's `source`, and from `#<entity id>` to the artifacts the notes name for that entity when its source line is shared with other entities; never naming a spoiler artifact |
| job, event, rumour, report | not sent |

Every sent entity also loses `note`, and person `traits`, `household`, `secrets`,
`aims`, `knows`, `schedule`, `schedule_overrides`, `flight`, `rebel_associate`,
`weapon` and `name_signs` (only the listed fields are copied).

### 3.18 What `check-content` checks

1. Every file parses and matches its schema.
2. Ids are unique per kind and every reference resolves (district, place, person,
   good, sign, year name, remedy, power, service, lesson trigger, template, codex
   unlock).
3. Every sign name resolves against the Unicode 16.0 name list (`@unicode/unicode-16.0.0`) into the cuneiform blocks, and the bundled `glyph` equals the resolved characters.
4. Maps: equal row widths, complete and used legends, reachability (§3.1), exits
   symmetric.
5. Schedules: all six watches present; scheduled places exist (or `home`, `away`).
   A place closed to visitors at a scheduled watch is allowed (§5.4).
6. Marks: `source` present for attested and inferred.
7. Goods: 12 seasonal values; barley anchor (warning).
8. Templates: every `{slot}` is declared; translations use only declared slots; no
   deferred word has a sign id; every line has a `fact` or null.
9. Jobs: weights sum to 1000; debt jobs have at least one void reason and one false
   kind if those weights are non-zero, and a template with a `party` line and a
   `sum` line; scripted jobs have a text for each variant with non-zero weight and
   at least one clue per variant; errands have a `goal`.
10. Fortune rows F1–F9, N1, `dream_good` and `dream_bad` each have two or more
    texts; triggers without a lesson are listed (warning); every lesson's trigger is
    in §16; the `codex.coda` entry exists; the scenario's tablets render; remedy
    domains match §14.4.

11. Townspeople and spots (§3.20, §3.21): every townsperson has every field; ids are
    unique across principals and townspeople; every person, place, spot, job, good,
    law, rite, event, rumour and service a townsperson names (ties, hours, beats,
    changes, hooks) exists; beats are in order, do not overlap, leave no gap, the first
    begins no earlier than 1/VIII/Si 10 (a later first beat is a person who comes to Ur
    then, §24.1), and they run to the end (the last beat open, or ending no earlier than
    22/II/Si 12, unless he is gone by then: a death, a departure or a dated `at_end`);
    every spot is reached on foot from its district's exits; spots are unique, on a walkable tile (`yes` or `slow`) of their
    district's map and not a door or exit tile; no two people stand on one spot at one
    watch under the same day's rules (checked for every playable day); no two living
    drawn people share a name unless both are written with their fathers ("… son of …");
    no hour puts a person in a place that is closed to visitors at that watch unless
    the place is his home or lists him (`who`) or he waits at its door (§5.4); a tie
    marked not drawn names nobody who is drawn; every hook has a known kind and the
    fields that kind needs (§24.5.1), a `label` and a `goal`, and every id it names
    (good, item, service, person, place, spot, job, rite, remedy, law, rumour, codex
    entry, lesson) exists; a `cite` names only knowledge the player can gain (no spoiler
    codex entry); every `bring` or `give` good is **obtainable** during the hook's
    window (a place sells it in a month of the window, by `terms.goods`
    `months`; the check names the places, and `bin/ur people` shows them); every
    `deliver`, `escort`, `persuade`, `errand`, `find` and `vouch` target is
    **reachable**: a person in the city (not gone, not away) at some watch of a day of
    the window, a place or spot whose district can be walked to; `reward_grains`, and
    silver a `deliver` or `trade buys` takes from him, do not exceed his savings
    (§3.20); a wardum's rewards are favours or goods; a `talk` hook has its reason;
    every townsperson has at least one hook that is not `talk` (warning otherwise).
    The player's allowed names (`scenario.player.names_allowed`) are borne by no drawn
    person. And, so that the defects of #54 cannot recur: a spot's tile is a **free
    street tile** (not inside any place's region on the map, not a door's front tile:
    the street tile a door opens onto); no two people share a spot at one watch on any
    playable day **including festival days and every day-of-month and month rule**
    (the same rules §24.2 applies); no two drawn people in one district have the same
    `looks` (all nine tokens equal); a Looks line that names the slave's lock ("slave's
    lock", "single lock at the back", *abbuttum*; not "no hair-lock", not a lock "grown
    over") has `head` `hair_lock`, whatever else it says of the hair (world
    `townspeople.md`: a person drawn with the lock says so under Looks, and only they
    are drawn with it); a `trade` hook's
    price (`grains`, when written) is above 0; a `redeem` hook has a `target` and
    `grains` above 0; a `needs.by` names a person.

12. Artifacts (§3.22), when `artifacts.json` is present: ids unique; `part_of` and
    `examples` resolve; a spoiler artifact is named by no non-spoiler entity's
    `examples`; every image's `file` and `thumb` exist under `web/artifacts/`, and its
    `holder`, `creator`, `licence`, `credit` and `source_url` are non-empty and its `rights`
    is one of the allowed classes of world `artifacts.md` "Rights"; every file under
    `web/artifacts/` other than `CREDITS.md` is named by some image (no stray file), and
    `CREDITS.md` lists every image file; a `law` artifact with a transliteration has a
    translation or says why not; `used_by` ids exist (warning).

Output: `ERROR|WARN <file> <id> <field>: <message>`, then
`checked <F> files, <N> entities: <E> errors, <W> warnings`.
With `--json`: `{"files": F, "entities": N, "counts": {"<kind>": n, …}, "errors": [...],
"warnings": [...], "checks": {"<check number 1-10 name>": {"checked": n, "errors": m}}}`
(`counts` gives the entities per content kind, for comparison with the world's Files table), where the
names are `schema`, `references`, `unicode`, `maps`, `schedules`, `marks`, `goods`,
`templates`, `jobs`, `coverage`, `townspeople`, `artifacts`.

---

### 3.19 Player-visible text

Every string the player can read comes from the content (names, scene lines, spoken lines,
job claims and beats, clues, tablet translations, codex entries, glossary) or from the
engine (event lines, spoken lines, refusals). `bin/ur texts` lists them all with their
source, in one of these classes: `scene` (what happens or is said), `name` (a name or
title), `reference` (codex bodies, year-name formulas, sign meanings, and an artifact's about,
translation, correction, unknown, physical notes and image alt text: the game's own
reference voice), `transliteration` (an artifact's transliteration lines: checked only for
the rules that are not about English words, "unfinished" and "a project file"), `source` (the source line of a codex entry, law, good, service, place,
person, district, month, rite, power, remedy, sign or year name, a citation by design),
`tablet` (a tablet line's translation, with its declared `{slots}`), `engine` (a line the
engine writes) and `api` (the engine's answer to a malformed request: an id the client
never offers, a missing parameter, a bad setup; the client never sends one).

None of them may read as a designer's note. The check (an automated test, and
`bin/ur texts --check`) finds:

| Rule | Classes |
|---|---|
| speaks of "the player" | all |
| speaks of "the engine" | all |
| unfinished: TODO, TBD, FIXME, ??? | all |
| a research note: "month unknown", "unknown in Si", "the reports say" | all |
| a raw id (`person.…`, `place.…`, any content id prefix), in the words or in an engine line's placeholder | all |
| a citation (R1740, RFix, N:…) | scene, name, engine, tablet |
| a project file: a name ending `.md`, `docs/`, `reports/`, `research_notes`, "machine data" | all |
| an internal report code (R1740, R1738, RFix, RFug, N:…) not expanded to a readable citation (world `README.md`, "Source lines shown to the player") | source, reference |
| a stage direction or aside in brackets | scene, name, engine |
| a schema word: variant, slot, schema, trigger, truth, valence, domain, heaven, attested / inferred / invented, "for the game" | scene, name, engine |
| a hidden truth named: "the claim is void", "a false claim", "the truth" | scene, engine |
| a probability or a mechanic: a percentage, chance, odds, random, points, score, stats, bonus | scene, name, engine |
| a `{slot}` the text does not declare | all but engine and api |

The townspeople's player-visible texts are their names, titles, name meanings, public
appearance and bio, each beat's `situation` and three `says` lines, and their `knows`;
each hook's `label` and `goal` (§24.5.3) are `scene` texts too; these keep the same rules, and three more: no word on the never-appear
list (client §2.12: camel, coin, iron, horse riding, chariot, glazed brick, glass,
papyrus, scroll, ink, paper, chicken, cat), no line that foresees the abandonment (the
city emptying, falling or being abandoned, "the last days", leaving "for good"), and no
mechanic (a request is said in the person's words; its kind is data, not text). The
`at_end` line, the secret and the evidence prose are never shown and are not listed.

Lines are written in the voice of the world: a job's claim is what its giver says to
you, in his own words; a person's appearance, what is known of him in the city and what
he admits of his secret come from `people.md` (Appearance, Known in the city, Admits, if
pressed); an engine line puts quantities in words ("2 flat breads", "a fifth of what is
recovered", "a shekel of silver"), never as ids, codes or bare numbers in brackets.

### 3.20 `townspeople.json` — townsperson

Rendered by `tools/content/townspeople-convert.ts` from the three district files of
`docs/world/townspeople.md`. A townsperson is a **person** (§3.3): every field of §3.3,
with the rules below for the fields the world's entries do not write, extended with the
fields of the second table. The engine indexes townspeople with the principals by id
(`idx.people`), so every system that looks a person up by id (talk, lend, give, attack,
names on tablets) serves both; systems that **choose** people from the whole cast
(commission parties, witnesses brought to a tablet, the knowers of a deed, the fortune
row N1, household budgets, the scripted encounters of §20) choose among the principals
only (simplification: it keeps the commissions and the law as written and the cost of a
dawn flat).

| §3.3 field | Rule for a townsperson |
|---|---|
| `name_signs`, `father` | as §3.3; `father` is the name after "son of" / "daughter of" in the heading, else null |
| `role` | a role word of the world's list, from the entry's title by the converter's role table (`fisherman`, `boatman`, `porter`, `soldier`, `mason`, `labourer`, `farmer`, `shepherd`, `gardener`, `scribe`, `student`, `priest`, `temple_official`, `diviner`, `baker`, `brewer`, `cook`, `weaver`, `potter`, `smith`, `craftsman`, `merchant`, `lender`, `toll_inspector`, `widow`, `child`, `slave`, `beggar`, `midwife`, `barber`, `tavern_keeper`, `elder`, …) |
| `home` | a place id or a spot id |
| `schedule`, `schedule_overrides` | as §3.3; a value may also be a spot id; an override may carry `festival: true` |
| `traits` | 50 / 50 / 50 (the world gives none; hidden) |
| `household` | income and expenses 0; savings by class: awīlum 1800 grains, muškēnum 540, wardum 0; barley 300 sila, 0 for wardum (invented; hidden) |
| `seal`, `weapon` | null |
| `secrets` | one: `{"id": "<slug>_secret", "text": the Secret line, "discover": [], "mark"}` — no way to learn it is written yet, so it is never told |
| `flight` | `stay` if `at_end.fate` is `stays`, else `kin` |
| `rebel_associate`, `leader` | false |
| `aims`, `knows` | the Wants line; the numbered Knows items (ids replaced by names) |
| `public` | `appearance`: the Looks line in words; `bio`: the Role line |

| Extra field | Type | Rule |
|---|---|---|
| `meaning` | string | the meaning of the name, as the entry gives it |
| `age` | int | years, from "about N" |
| `title` | string | the role words after the name in the entry's heading ("fisherman of Nanna") |
| `district` | district id | the district of his home (a place's or a spot's district) |
| `looks` | `{build, age, sex, garment, colour, trim, head, beard, carried}` | tokens of client §2.8, reduced from the Looks line by the converter's word table; `colour`/`trim` are the first and second palette cloth tokens it names |
| `voice` | string | how he speaks (designer note; never sent) |
| `ties` | array of `{relation, person}` or `{relation, name, drawn: false}` | every person id in "Kin and ties" with the words before it; a named kinsman marked "(not drawn)" is a tie with `drawn: false` and no id: he is never scheduled or drawn |
| `drawn` | bool | true for every entry |
| `at_end` | `{fate: "stays" \| "leaves" \| "dead", date: date \| null, text}` | from "At the end": `leaves` with the month it names (else null: he leaves with the city) ; hidden |
| `beats` | array of beat, 4–6 | below |

A **beat**: `{"from": date, "until": date | null, "situation": text | null, "says": {"greet",
"news", "self", "alt"?}, "changes": [change], "hook": hook | null}`; `until` null is "the
end"; `situation` is null when the world writes none for the beat. `says.alt` is
`{"hook", "greet"?, "news"?, "self"?}`: where the world writes two lines for one moment
(`"A" (or) "B"`), the second is the line and the first is the line once the request
`hook` (the latest hook of the person at or before that beat) has been taken (§24.5).
A **change**: `{"kind", "date", "person", "text", "if"?}` where `kind` is one of
`death`, `flight` (leaves the city for good), `away` (absent until `until`), `move`
(new `home`), `marriage` (`with`), `birth`, `illness` (at home until `until`), `debt`,
`sale`, `pledge`, `quarrel`, `lawsuit`, `event` (a happening with no effect on where he
is); `date` is the date the text names, else the beat's `from`; `person` is whom it
befalls (default the entry's person; a change that befalls another person is a mention
only); `to` (words, "Larsa") for a flight; `if` is `{"hook", "outcome": "taken" |
"not_taken"}` when the storyline gives two ways (§24.5). A **hook**: `{"id":
"hook.<slug>_<beat>", "kind", "text", "label", "goal", …kind fields, "reward_grains"?,
"reward_goods"?, "favour"?, "favour_goods"?, "reason"?, "invented"?, "needs"?,
"raise"?}` (§24.5); `text`
is the world's designer line and is never sent; `label` and `goal` are shown only for a
request asked or taken; `invented` marks a hook the world added for a person whose
written life had none; `needs` (`{"days"?, "band"?, "by"?}`, or absent: asked of anyone)
and `raise` (`"first"` | `"asked"`) are §24.5.6's trust and pacing, written by the
converter from the form or its defaults by kind.

### 3.21 `spots.json` — spot

`{"id": "spot.<district slug>.<slug>", "district", "x", "y", "what"}`: a named standing
place on a district map that is not a place (a mooring post, a well's edge, a booth);
`what` is shown to the player (the info card of a person standing there). Rendered from
the Spots tables of the three townspeople files.

### 3.22 `artifacts.json` — artifact (the originals)

Rendered by `tools/content/artifacts-convert.ts` from the two research notes of
`research_notes/Original artifacts/` and the staged images, by the rules of world
`artifacts.md`. Each artifact:

`id` (`artifact.<slug>`), `kind` (`tablet` | `letter` | `law` | `inscription` | `object` |
`site` | `sign`), `title`, `cites` (citation keys, world `artifacts.md` "Citation keys"),
`phrases` (named works: a source line containing one leads here), `about` (2–3 sentences
written for the game), `date`, `findspot`, `holder`, `museum_no`, `physical` (each a string or
null), `images` (array of `{file, thumb, w, h, alt, view, creator, holder, licence,
licence_url, credit, source_url, rights}`; `file` and `thumb` are paths under `web/artifacts/`;
`rights` is the allowed class: `commons`, `met`, `yale`, `bm`, `paper`), `texts`
(`{"translit": {"lines": [string], "source", "licence"} | null, "rendering": {"text",
"status": "published" | "working" | "summary", "source"} | null, "correction": string |
null}`), `links` (array of `{label, url}`), `rights` (the notes' rights text), `unknown`
(array of strings), `corrected` (string or null: the visible note of a wrong citation),
`part_of` (an artifact id or null: a law paragraph's collection, whose images it shows),
`examples` (the tablet kinds, engine §10 / client §5.6, it is the real example of),
`used_by` (game element ids the notes name; never sent), `spoiler` (bool). No `mark`: an
artifact is the record itself.

**Reaching an artifact.** A thing with source line *s* leads to the artifacts whose `cites`
meet the citation keys of *s* (a law citation none of whose paragraphs has an artifact leads
to the collection), or whose `phrases` *s* contains, or whose `used_by` names the thing (which
includes world `artifacts.md` "Further links"); spoiler artifacts only after the ending. The
`used_by` rule is keyed by the thing's id when other things share its source line (most
source lines are a shared summary), so that one thing's originals never reach another's
mark. `content/artifact-index.ts` computes this for the bundle (`artifact_index`); the
client applies the keys and phrases rules to source lines that are not in the index (the
tablet viewer's line, §5.6), with the same `content/cite-keys.ts`.

## 4. Determinism and randomness

- **Game = fold.** `state_n = apply(state_{n-1}, action_n)`; `state_0 = new_game(content, seed)`.
  `apply` either returns a new state and a list of events, or throws
  `ActionRejected(code, message)` leaving the state untouched and consuming no
  randomness. The same content digest, seed and action list always give a
  byte-identical canonical state (sorted-key JSON, no whitespace, integers only; its
  SHA-256 is the **state hash**).
- **Seed:** integer 0 ≤ seed < 2³² (an unsigned 32-bit value, exact in JavaScript).
  If none is given the server draws one with `crypto.randomInt` (outside the engine).
- **Generator:** xoshiro128** (Blackman and Vigna), implemented in `engine/rng.ts`
  with 32-bit integer arithmetic (`Math.imul`, `>>> 0`), never `Math.random`, so
  results are identical on every platform and in the browser. Primitives: `u32()`;
  `below(n)` for 1 ≤ n ≤ 2³² (unbiased by rejection: reject draws ≥ 2³² − (2³² mod n));
  `chance(bp)` = `below(10000) < bp`; `weighted(pairs)` (one `below(sum)` draw).
- **Named sub-streams.** A stream is identified by a string key; its four 32-bit
  state words are the first 16 bytes (big-endian words) of SHA-256 of the UTF-8
  string `"{seed}|{key}"`, computed by `engine/hash.ts` (a pure TypeScript SHA-256,
  also used for the state hash); an all-zero state is replaced by the words of
  SHA-256 of `"{seed}|{key}|z"`. Streams are created on
  demand and are never shared between systems. Keys:

| Key | Used for |
|---|---|
| `heaven` | the heaven (§14) |
| `ending` | the end day (§15) |
| `legal` | the legal climate (§9.6) |
| `weather/<day>`, `weather/<day>/kind` | that day's rain; its drawn weather kind (§5.3) |
| `ambient/<day>` | ambient colour events (§3.12) |
| `fortune/<day>/<row>` | one draw per fortune row per day (§14.2) |
| `npc_fortune/<day>/<person>` | NPC misfortune row N1 |
| `dream/<day>`, `dream/<day>/text` | dream occurrence and valence; which dream text |
| `divination/<action_seq>` | divination answers |
| `market/<day>/<district>/<good>` | price drift |
| `household/<month_index>/<person>` | NPC household shocks |
| `job/<instance>` | everything about one commission instance |
| `court/<case>` | witness behaviour, forgery detection, NPC oaths |
| `trade/<action_seq>` | haggling, weights, cheating |
| `combat/<combat>/<round>` | combat rolls |
| `spread/<day>/<deed>` | knowledge spread |
| `rumour/<day>` | rumours |
| `eve/<day>` | eve signs of the ending (§15.2) |
| `illness/<day>` | illness kind and length |

`<action_seq>` is the index of the action in the game's log. Because every draw is
keyed by system and day or action, adding a system adds new keys and leaves every
existing sequence unchanged. **Rule:** a draw is consumed whether or not its result
matters (for example a fortune row whose condition is false still draws), and a
domain of the heavens changes only thresholds, never the number or order of draws.

## 5. Time and calendar

### 5.1 Units of time

- **Watches:** `dawn, morning, midday, afternoon, evening, night` (overview: five
  watches and a night). Each watch has **6 moments**. A day is 36 moments.
- **Days:** four playable days per month (overview). **Months:** 12 per year, no
  intercalary month (simplification; R1740 does not discuss intercalation).
- **Day number** `d` = 0 at day 1 of month VIII, Samsu-iluna year 10. With
  `k = 7 + d // 4`: `month = k % 12 + 1`, `year = 10 + k // 12`, `day = d % 4 + 1`.
  Regnal years change at month I. Day 68 is day 1 of month I of year 12.
- **Absolute time** `t = d·36 + watch·6 + moment`. Every action has a cost in
  moments (§17.4); applying it advances `t`, running the hooks of every watch and
  day boundary crossed, in order.
- **Tablet dates.** A tablet written on game day 1, 2, 3 or 4 is dated day 1, 8, 15
  or 22 of the month (simplification for display). The view's `time.date_day`
  carries this written day, and the client shows it, so the top strip and the
  tablets agree.
- **Calendar simplifications** (accepted by the operator; the world's codex entry
  `codex.calendar_simplified` states them to the player): no intercalary month;
  four playable days per month, written 1, 8, 15 and 22; the 1742 edict dated
  day 1 of month III of Si 8; twenty months defined (VIII Si 10 to III Si 12); the
  end day falls in months I–II of Si 12 (§15.1).

**The watch turns in the world.** At each watch boundary from morning to night, while the
player is awake and not fighting, an `ambient` event (data `watch`) says the watch has
turned and what it means in the city: "Morning: the sun is over the walls, and the shops
and the House of the Quay open." / "Midday: the heat drives people indoors, and men eat at
the cook-shop." / "Afternoon: the lanes fill again, and the Reed Boat opens." / "Evening:
lamps are lit and doors close. Be home before dark." / "Night: the streets belong to the
watch and to thieves." The line of a watch is said once even when a faint or a long action
passes the same boundary twice in one action (identical `ambient` lines within one action
are kept once). Until `first_night_home` has fired, the afternoon line adds where to
eat and sleep: "Eat before evening: the cook-shop and the Reed Boat sell bread. Tonight you
can sleep in your house in {district}, or on a mat at the Reed Boat for 2 grains."

### 5.2 Boundary hooks (fixed order)

At each **dawn**: (1) month and year rollover events; (2) weather; (3) fortune rows
for the player, then N1 for each living NPC in id order; (4) market drift; (5) on
day 1 only: household budgets, loan due-date checks, harvest yields in month III;
(6) needs, spoilage, roof and clothing wear; (7) knowledge spread; (8) rumours;
(9) job offers; (10) ending check; (11) lesson triggers. At each **watch** start:
needs decay; schedules re-evaluated; places open or close; court sessions open.

### 5.3 Weather and seasons

Rain on day `d` if `chance(month.weather.rain_bp)` on `weather/<d>`. Rain: walking
exits cost +2 moments; roof wear +4; clothing wear +2. `cold` months need a cloak
(§7.2). `hot` months: thirst decays 2 faster per watch. `flood` months close `field`
places whose district is `fields` on rain days. Weather is engine state (operator
ruling) and the view always carries it.

**Weather kind** for drawing, from the same day: a second draw `w2 = below(10000)` on
`weather/<d>/kind` (drawn every day). Rain days: `heavy_rain` if `w2 < 2500`, else
`rain`. Dry days: in a `dust` month `dust` if `w2 < 2000`; otherwise `wind` if
`w2 < 1500` (cold months: 2500); `cloud` if `w2 < 4000` (rain months, `rain_bp ≥
1000`: 6000); else `clear`. The kind has no rule effect beyond rain. The client
derives dawn mist itself (client §2.7).

### 5.4 Schedules and opening hours

A person's place at (day, watch) is the first matching `schedule_overrides` entry,
else `schedule[watch]`; then engine conditions override in this order: dead,
fled, detained, ill (at home), pledged to the player (at the player's house),
in combat. A place is enterable if the current watch is in `open` and it is not a
public festival day (§3.5) with `closed_on_festivals` or listed in the festival's
`closes`. A
person scheduled at a place that is not enterable at that watch is **inside** it
(unmeetable) if the place's `who` lists them or it is their home, and otherwise
**waits at its door** in the street, where the player can approach them. `away`
people are in no district.
At night only places whose `open` includes `night`, and the player's house, can be
entered.
**Word left at a house** (`leave_word`): a private house (kind `house`, not the player's,
with a `who`) where the player has left word with the servant is also enterable whenever its
master (the first of its `who`) is there by his schedule, at any watch but the night, until the player has
spoken with him or four days have passed; its master then counts as at home, not shut
inside, so he is in `district.people` and can be met.

**Townspeople** (§24.2) keep hours the same way, except that an hour may name a **spot**
(§3.21) instead of a place: a person at a spot is in that district's street, on that
tile, meetable from the street; at night a person at his home spot is indoors and
unmeetable. A townsperson's storyline decides first whether he is in the city at all
(dead, gone, away, ill at home: §24.2).

### 5.5 Sleep and night

`sleep` is allowed from evening onward or when fatigue < 25; it advances to dawn of
the next day. Fatigue is restored to 100 at home or a lodging, 70 elsewhere. The
dream roll happens on sleep (§14.3). Acting during the night watch costs fatigue
12 per watch instead of 8.

## 6. Movement and carrying

- The client walks freely inside a district. The engine tracks the player's
  `district`, `place` (or null: in the street) and `with_person` (or null).
- `travel` to an adjacent district costs the exit's `moments` (+2 per rain day if
  walking). A boat exit requires a hired boat or a `service.boat_passage` hired at a quay
  (world `goods.md`: 30 grains per trip, invented). If the load exceeds capacity, `travel` is
  rejected (`overloaded`).
- `enter` a place costs 1 moment; `approach` a person present costs 0; `leave` 0.

**Capacity in bulk** (1 bulk ≈ 5 kg, simplification):

| Carrier | Capacity | Cost | Basis |
|---|---|---|---|
| The player | 5 | — | invented |
| Porter (hired) | 6 | 6 grains a day | day labourer's 6 grains (LH §273, King, via Fixer) |
| Donkey (owned) | 15 | 10 sila barley a day | "at least 10 litres of barley a day and carried about 75 kg" (R1740) |
| Donkey (hired) | 15 | 10 sila a day plus 10 for its driver | LE §10 via Fixer: a donkey "1 seah … a day, plus as much again for its driver" |
| Boat (hired) | 400 | 30 grains a day | ⅙ shekel a day for a boat (LH §277, King, via R1740); 10-kurru boats ≈ 1.9 t (R1740) |

Load = Σ quantity × `bulk_milli` / 1000 over carried lots. Silver weighs 0.1 bulk per
mina (≈ 0.5 kg at R1740's 8.4 g shekel): `ceil(grains × 100 / 10800)` milli-bulk.
Tablets weigh 100 milli-bulk each. Boats carry only along boat exits; goods left on a boat
stay at the quay district. Goods may also be **stored** at the player's house,
without limit.

## 7. Needs (light by design)

### 7.1 Body

| Need | Range, start | Decay | Restore |
|---|---|---|---|
| satiety | 0–100, 80 | −4 per day watch, −2 at night | food goods: `food.satiety` per lot |
| thirst | 0–100, 80 | −6 per day watch (−8 hot months), −2 at night | water at a `well` or a place with `terms.water` (free, 1 moment): +40; drinks: `food.thirst` |
| fatigue | 0–100, 100 | −8 per day watch, −12 at night if awake; travel −4 extra per exit | sleep (§5.5); `rest` +15 per watch |

**Meals.** At a place with the `eat` verb that sells food (a cook-shop, a tavern, the quay
booths), `buy` with `eat: true` buys the food and eats it at once (the `eat` effects, one
moment in all, not two); the events are `bought` and then `ate` ("You eat the stew at the
counter."). The view's here verbs offer it as `eat_meal` (§17.2).

**Warnings before a faint.** When a need first falls below 25 (within any action), the
`need_low` event says it plainly and where to mend it now: for food, "You are hungry. Eat
something soon: {the food carried, "the bread you carry"}, or a meal at {the nearest open
place selling food this watch, in this district first, with its district}." (and when none
is open, when the nearest opens); for drink the same with drink and water; for rest, "You
are worn out. Sleep at home tonight, or rest a watch." `rest` and `wait` stop at the end of
the watch in which a need first becomes low (the player is told before the next watch
passes); `sleep` does not stop. They also stop after any watch that leaves food or drink very low
(below 15), saying "You are too hungry to go on resting; eat first." ("too thirsty", "drink
first"), and one begun with food or drink already below 15 while the player carries something to
eat (or drink) is refused (`refused`, "You are too hungry to rest; eat first.", "too thirsty
to wait; drink first."), so a faint is never the first word of a need and a rest never runs
into one that a bite would have prevented (with nothing to eat, time may still be passed).

Below 25 a need is **low**: lesson trigger on first occurrence; combat hit chance
−10; haggle refusal +1000 bp; study teaches half. At 0 the player **faints**: the
current watch ends, then satiety and thirst are each raised to at least 10 and
fatigue to at least 15 (so one faint does not chain into the next watch). Six consecutive watches with a
need at 0 cause the illness `weakness` (2 days). Needs never kill. The view gives
each need as a level 0–3 (0: ≥ 60, 1: 35–59, 2: 15–34, 3: < 15) to match the client's
four drawn states.

### 7.2 Clothing

Two slots: `garment` and `cloak`. Each worn item has `wear` 100 → 0: −1 per day,
−2 more on rain days. Quality drops one step at wear 50 and at 20; at 0 the item is
rags (quality 0, warmth 0). In a `cold` month without warmth ≥ 1, the fever row F1
gets a mundane ×2. Entering a place whose `dress` exceeds the garment's quality:
temple standing −1 (at most once a day) if the place is a temple; court evidence −1
(§11.3). The view gives clothing level 0–3 from the worse of the two items.

### 7.3 The house

The player's house has `roof` 0–100 (scenario start, typically 35: years of
absence). Decay −1 a day, −4 more on rain days. On a rain day with roof < 30 the
house **leaks**: stored goods decay at double rate that day and each stored tablet
with no envelope has a 500 bp chance to break (fortune stream `fortune/<d>/leak`).
At roof 0 the house **collapses**: no sleeping or storing there until rebuilt
(3 shekels, 4 watches; ward standing −3 when known). `repair_house` with
`method: "self"` costs straw and clay goods worth about 30 grains and 2 watches;
`method: "hire"` costs 6 grains a day of a plasterer plus materials and 1 watch of
the player's time; either adds +50 (max 100). R1740 anchors: mud roofs of poles,
matting, reeds and mud; rains November–April; lanes turn to quagmire.

### 7.4 The donkey

Fed automatically at dawn with 10 sila from carried barley, else stored barley,
else not fed. Days unfed: 1 → capacity halved; 3 → will not carry; 6 → dies. Lame
(row F7): cannot carry for 3 days. A donkey may be bought, sold or stalled.

### 7.5 Illness and injury

Conditions: `fever` (3–6 days, fatigue capped at 60), `flux` (2–4 days, thirst decays
double), `weakness` (2 days), `bruised` (1 day), `wounded` (4 days, combat −15),
`grievous` (10 days; only rest, wait, sleep, talk, rite, seek_healer allowed, and
`ack_lesson`; any other action is rejected `refused`).
Lengths are drawn on `illness/<d>`. A **healer** (`asu`) costs the place's fee and
cuts remaining days by 40% (floor) in every game. An **āšipu** performs the purification
rite (§14.4). An untreated `grievous` condition carries a death chance of 2000 bp per
day from its fifth day; death ends the game (§15.5). R1740 lists healers (*asû*,
*āšipu*) among topics its sources did not cover, so these rules are invented.

## 8. Trade

### 8.1 Prices

For good `g` in district `D` on day `d`, with `m` the month:

```
market(g, D, d) = base_price_grains × seasonal[m] / 1000 × drift[D][g] / 1000      (per price_qty units)
ask  = market × (1000 + 50 − 50·h) / 1000      player buys, haggle level h ∈ {0,1,2}
bid  = market × (1000 − 50 + 50·h) / 1000      player sells
total to pay (buy)  = ceil(qty × ask / price_qty)
total received (sell) = floor(qty × bid / price_qty)
```

All arithmetic is exact integer arithmetic on numerators (multiply first, divide
once, round only at the end as stated).

**Worked example.** Barley in month VIII (seasonal 660), drift 1000, buying 300 sila at
h = 0: market = 180 × 660 / 1000 = 118.8 grains per gur; ask = 118.8 × 1.05 =
124.74; total = ceil(124.74) = **125 grains**. Selling 300 sila at h = 0: bid =
118.8 × 0.95 = 112.86; **112 grains**. In month II (seasonal 400) the same gur costs
ceil(72 × 1.05) = **76 grains**: buying after the harvest and selling before the next
is the barley trade R1740's price table implies.

### 8.2 Supply and demand drift

`drift[D][g]` is permille, clamped to 800–1250, starting at 1000. Each dawn:
`drift += (1000 − drift) // 10 + (below(41) − 20)` on `market/<d>/<D>/<g>`. After the
player buys `q` units: `drift += 100 × q // market_depth`; after selling, `drift −=`
the same. A `price_shock` event multiplies drift by its permille for its days.

### 8.3 Haggling

The player chooses `h` = 0 (accept), 1 (offer 5% better), 2 (offer 10% better). The
counterparty refuses with `refuse_bp = [0, 2000, 4500][h] + 30 × temper − 40 × max(0, merchants_standing)`,
clamped 0–9000 (temper 0–100), plus 1000 if a need is low. A refusal ends trade of that good
with that counterparty until the next day (event `haggle_refused`). The client's
"offer less / offer more" maps to `h`; the view quotes `ask` and `bid` for all three
levels.

### 8.4 Weights, honest and false

Silver is weighed (R1740: shekel ≈ 8.4 g; hand scales accurate to about 5%; loans
weighed "by the weight of the temple of Nanna"). Each trade names whose weights are
used: `theirs`, `own_true` (requires owning a true weight set) or `own_false`
(requires a false set; it shifts the silver 10% in the player's favour, more than
the scale's 5% error so that it can be caught).

- **Cheating by the player:** detection chance 1500 bp per trade (+1000 if the
  counterparty's role is `merchant`; ×1.5 under the Šamaš domain, §14). Detected:
  the trade is undone, the counterparty may sue for three times the cheated amount
  (simplification echoing the multiple restitution of LH §§100–107, King, via
  Fixer), and a `false_weights` deed is created with everyone present as witnesses.
- **Cheating by others:** with `theirs`, an NPC cheats with chance
  `(100 − honesty) × 50` bp, taking 5–10% (one `below(6)`). The player notices at
  once with 1000 bp (2000 under Šamaš). Otherwise `check_weights` at a place with
  `terms.standard_weights` or with an own true set (1 watch) reveals every short trade of the last
  4 days, each becoming a claim the player may sue on.

### 8.5 Spoilage

Each lot records the day acquired. After `shelf_days`, a lot loses
`floor(qty × decay_bp / 10000)` per day, at least 1 unit if `qty > 0` (double in a
leaking house). Spoiled quantity is destroyed (ledger account `world:spoilage`).

### 8.6 Money conservation

All silver and barley moves through a double-entry ledger of accounts (`player`,
`person:<id>`, `place:<id>`, `world:market`, `world:wages`, `world:spoilage`,
`world:court`, `world:temple`, `world:fortune`). Every transfer debits one account and
credits another by the same integer amount. The sum over all accounts never changes.
NPC trades with the player use the keeper's account; market depth beyond NPC
holdings is supplied by `world:market`.

## 9. Credit

### 9.1 Loan types

| Type | Rate | When it applies | Basis |
|---|---|---|---|
| `hubullum` (interest-bearing) | silver 20%, barley 33⅓% of principal, flat for any term ≤ 12 months | from the start | R1740: interest loans at Ur in silver at 20%; Fixer: 33⅓% on barley in OB law. Flat per term is a simplification |
| `qiptum` (interest-free with penalty) | 0 until due; then a once-only penalty of 20% (silver) or 33⅓% (barley) | after due date | R1740: late-payment clauses add 20% or 33⅓%; at Ur barley loans were interest-free |
| `simple` (interest-free, no penalty clause) | 0 | — | R1740: "simple interest-free loans" not mentioned by edicts |
| `partnership` (*tappûtum*, *harrānum*, purchase advance) | the lender's agreed share 10–50% of profit, settled at the due date as a fixed sum written on the tablet | — | R1740: commercial capital survives edicts |

For barley, the interest-free loan with a one-third late penalty (`qiptum`) is the
usual form at Ur and is the default `loan_type` offered for barley; the 33⅓%
interest loan (`hubullum`) is also available (operator ruling; overview). For
silver, the default is `hubullum` at 20%.

Interest and penalties are `floor(principal / 5)` for 20% and `floor(principal / 3)`
for 33⅓%. **Example:** 10 shekels (1,800 grains) lent as `hubullum` due at harvest:
due 2,160 grains. 1 gur (300 sila) of barley as `hubullum`: due 400 sila. 10 shekels
as `qiptum`, unpaid at due date: owed 2,160 grains from then on.

**Due dates** are a month (`{"month", "year"}`) or `harvest` (= month II of the next
spring; R1740: harvest in months i–iii). A loan is **due** at the end of its due
month and checked at dawn of day 1 of the following month. `extend` sets a new due
month; for `hubullum` it adds `floor(principal × rate × months / 12)`.

### 9.2 Making a loan

`lend` and `borrow` require a scribe (a place with the `write` verb, or a hired
scribe present) and two witnesses: the scribe supplies them at the `witness`
service price (default 3 grains each, invented), or the player names two people
present. The scribe's fee (`scribe` service, per tablet; default 18 grains) is charged;
the tablet (§10) is sealed by the debtor and witnesses, enveloped, and given to the
creditor. Clauses the player may add: `pledge`, `joint_liability` (two debtors),
`not_seize` ("the creditor of PN₁ shall not seize PN₂", R1740), `after_decree`
(automatic on all loans made in play, since they postdate the edict).

**Who would borrow.** An NPC consents to borrow when the sum is more than they have
spare (`available`, §9.4). So that a player can find a borrower without trying every
door, a person with a budget of their own (`income_grains` > 0, not held or pledged)
whose `available` silver is below 360 grains (invented) says so when asked about
work (`talk`, topic `work`): "Silver is short in my house. Lend me {n} before a
scribe and two witnesses, and I will seal the tablet.", where n is the whole shekels
just above what they have spare (at least one), a sum they will accept. Rich people
never say it; anyone may still be offered a larger loan.

### 9.3 Pledges

| Pledge | Held by | While held | On default |
|---|---|---|---|
| object (good lot) | creditor | cannot be sold or used | `forfeit_pledge`: becomes the creditor's |
| field | creditor has usufruct | its `yield_sila` at dawn of III/1 goes to the holder | usufruct continues until redeemed |
| person (debtor's dependant) | creditor's house | works at `none`, `light` or `hard`; light work credits 6 grains a day against the debt, hard 10; creditor must feed them 2 sila barley a day | stays until redeemed; may not be sold if free (invented) |
| slave (*wardum*) | creditor's house | as above | `forfeit_pledge`: becomes the creditor's |

A pledged person's health: −1 a day under hard work, −3 a day unfed; at 0 they die.
Death in custody is a legal matter (§11.6). Pledged people have names and voices and
may talk, ask to be released or run away (chance 300 bp a day if unfed or at hard
work).

### 9.4 The debtor's ability to pay

Each NPC household runs a monthly budget at dawn of day 1:
`savings += income − expenses + shock`, with `shock = (below(41) − 20) × income / 100`
from `household/<m>/<person>`, plus `harvest_income_grains` in month III. Debts due
are then settled in due-date order:

- `available = max(0, savings − expenses)` (they keep one month's living).
- If `available ≥ owed`: they pay in full (when the creditor asks with `collect`,
  or automatically to the player if the player is at their door that month).
- If `available ≥ owed / 2`: they pay half and ask for an extension.
- Else: **default**. They plead hardship; under the edict rules (§9.6) they may claim
  the debt is void.

### 9.5 Default, extension, forgiveness

On default the creditor may `extend`, `collect` again later, take the pledge,
`sue` (§11), distrain (§11.5), or `forgive`. Forgiving breaks the tablet (R1740:
cancelling a debt meant physically breaking its tablet). The player's own debts
follow the same rules; NPC creditors extend once if the player's merchants standing
is ≥ 20, otherwise sue.

### 9.6 The 1742 edict and the hidden legal climate

R1740: Samsu-iluna's second edict (month iii of Si 8, 1742) "probably voided most
interest-bearing and *qīptum* loans made before it", left commercial capital
untouched; plain interest-free loans "possibly still collectable"; whether it ran at
Ur, and how rebel-dated documents stand, is silent. The engine models this as a
hidden, per-game **legal climate** drawn on stream `legal` at game start, in this
order:

| Fact | Values (bp) | Effect |
|---|---|---|
| `edict_at_ur` | true 8000 / false | if true, pre-edict `hubullum` and `qiptum` debts are void |
| `rebel_dates` | `accepted` 6000 / `doubted` | if doubted, a tablet dated by a year name with `rebel: true` (Iluni or Rim-Sin II) is enforceable only if at least one of its witnesses testifies, and counts −2 in court |
| `renewals` | `new_debt` 5000 / `look_through` | if look_through, a post-edict tablet with clause `renewal_of` (a rewritten pre-edict debt) is judged as the original |
| `crown_review` | `reviewed` 5000 / `left` | if reviewed, a sale or grant whose party is the rebel palace is void (R1740 inference: crown land the likeliest target) |

The edict date for comparisons is **III/1, Si 8** (the day is unknown;
simplification). A tablet's date is converted to a Samsu-iluna-equivalent
(year, month) through `year_names.si_equivalent`.

`legally_void(tablet, climate)` is true if any of:
1. the tablet is broken, or a verdict or no-claim tablet sealed against it exists;
2. it is a `hubullum` or `qiptum` loan dated before III/Si 8, has no `after_decree`
   clause, and `edict_at_ur`;
3. clause `renewal_of` points to a debt void under (2) and `renewals = look_through`;
4. it is a sale or grant by the rebel palace and `crown_review = reviewed`;
5. it is rebel-dated, `rebel_dates = doubted`, and no witness of it is alive and in
   the city.

A **paid** debt is not void but discharged: a receipt exists. The climate is never
shown. Verdicts reveal outcomes, not the rule; the codex records each verdict the
player witnesses as a precedent entry ("At the Ningublaga courtyard the judges held
a loan of Si 7 void…"), so the player can learn the climate the way people did.

## 10. Tablets

### 10.1 Fields

| Field | Content |
|---|---|
| `id` | `tab_<n>` |
| `kind`, `template` | §3.8 |
| `date` | yearname, month, day (§3 date type; written day per §5.1) |
| `parties` | role → person id (`creditor`, `debtor`, `seller`, `buyer`, `holder`, `claimant`, `defendant`, …); the player is `player` |
| `witnesses` | person ids (or names of the dead) |
| `seals` | `[{"owner": id, "formula": text, "genuine": bool}]` |
| `sums` | `{"silver_grains", "barley_sila", "goods": [...]}` |
| `loan_type`, `due`, `clauses` | for loans; clauses from `interest`, `penalty`, `pledge:<ref>`, `joint_liability`, `not_seize`, `after_decree`, `renewal_of:<tab>`, `rebel_palace` |
| `envelope` | `{"present": bool, "intact": bool, "matches_inner": bool}` (R1740: inner tablet and envelope can differ, DCS 103) |
| `condition` | `intact`, `damaged` (some signs lost), `broken` |
| `status` | `valid`, `voided`, `settled` |
| `location` | `held` (by `holder`), `stored` (player's house), `hidden` (house vault), `lost`, `destroyed` |
| `authenticity` | `genuine` or `forged` with `tells` (hidden) |
| `lines` | rendered sign ids per line, with each line's `fact` tag |
| `damaged_signs` | indices of signs lost to damage |
| `uncollectable` | set at the flight (§15) |

**State words** for the client: `held`, `settled`, `broken`, `voided`, `lost`,
`hidden`, `uncollectable` (first that applies, from `location`, `status` and
`condition`).

### 10.2 Documents with a special role

- **Lost-tablet certificate.** `request_certificate` before elders, with two
  witnesses, declares a missing tablet void and "to be broken when found" (R1740:
  Ur certificate UET 5 586, about Si 8; the 1761 tablet "destined to be broken").
  A creditor's tablet countered by a certificate is worthless clay.
- **Receipt.** Written on payment if the debtor asks (NPCs always ask; the player
  may skip it to save the scribe's fee, and then cannot prove payment).
- **Verdict** and **tablet of no claim.** Written after judgment (§11.4).
- **Royal pass** ("tablet of the king"). The player starts with one (scenario);
  showing it raises garrison standing +5 the first time (R1740: a toll pass would
  itself be proof of loyal standing, inference).

### 10.3 Forgery

A forged tablet carries one or two **tells**, drawn from:
`seal_mismatch` (detectable if the player has seen the named owner's real seal),
`dead_witness` (a witness was dead at the date; detectable by asking about him),
`bad_year_name` (a year name that does not exist; detectable when the date line is
read, at tier 4), `fresh_clay` (detectable by a scribe's examination, 50%).
R1740 found no forgery case from the south: all forgery rules are invented.
The player can commission a forgery from a person with role `forger`
(`commission_forgery`: 2 shekels, ready next day, tells drawn on `trade/<seq>`).

### 10.4 Perception

What the player can see about a tablet is computed per sign, not per tier:

- **Always:** kind of object (tablet, envelope), size, condition, damage, number of
  seals, whether the envelope is present and intact, the sign glyphs, and for each
  seal whether it matches a seal the player has seen.
- **Per sign:** a sign is *readable* if it is in `known_signs` and not damaged.
  The view sends, for each line, the glyph list with each sign's id only if known,
  and for known signs the transliteration. An unlisted token (§3.8) is sent as
  `{"unlisted": n}` (n = its syllable count, which the client draws as that many
  short wedge clusters) and never with its text unless the line is readable.
- **Seals:** each seal impression carries its inscription (`seal.signs`) under the
  same per-sign rule, plus `matches_seen`.
- **Per line:** if every undamaged sign id of a line is known (or the line has no
  sign ids and its side is readable, §3.8), the view sends the line's
  transliteration and translation and adds the line's `fact` to the tablet's
  `facts_read` (e.g. the date and year name, the sum, the parties).
- **Heard:** after `ask_reading`, the view includes the reader's spoken version of
  each line marked `heard_from: <person>`. A reader with honesty < 30 who has been
  paid by an interested party may misstate one fact.
- **The inner tablet** of an intact envelope is not visible; `open_envelope` breaks
  the envelope (its state becomes `intact: false`), reveals the inner text, and costs
  2 evidence points in court (§11.3).
- **Never** sent: `authenticity`, `tells`, whether the debt was paid, whether it is
  legally void.

## 11. Law and courts

### 11.1 How disputes arise

- **By the player:** `sue` names a defendant, a claim (debt, goods, wrongful
  seizure, injury, cheating) and evidence. Small claims (≤ 10 shekels) between
  residents go to the **elders** at the gate; others and all capital matters to the
  **judges**.
- **Against the player:** an NPC sues when the player defaults and their extension
  rule fails, when the player's false weights are detected, after a seizure the
  victim believes wrongful, after an injury, or when a deed reaches an official.
  The event `summons` names the venue and session day.
- Before any hearing the parties may **settle at the gate** (R1740: parties
  "frequently settled at the gate of the oath").

### 11.2 Venues and sessions

| Venue | Place (world supplies) | Sessions | Hears |
|---|---|---|---|
| Elders and mayor | `place.gate_of_nanna` (venue `elders`; R1740: elders "at the gate of Nanna", near Larsa) | days 1 and 3, morning | claims ≤ 10 shekels; ward disputes; lost-tablet certificates; witnessing; settlements |
| Judges | `place.ningublaga_temple`, its courtyard (R1738: trials sat there; R1740: an oath "before the weapon of Ningublaga") | days 2 and 4, morning and midday | all other claims; capital charges (LE §48: "a charge concerning life belongs to the king", via Fixer, so with "servants of the king" present); orders (§11.5) |
| Oath | `place.dublamah` (R1740: oaths required by judges were sworn there); also the Ningublaga courtyard before the god's weapon, during a judges' session | Dublamah: any day, morning; Ningublaga: judges' sessions | oaths ordered by either court; a judges' oath may be sworn at once before the weapon if the swearer is present |

A case filed is heard at the first session at least one day later. A court sits
only on a session day on which its place can be entered at the session's first
watch (§5.4): a public festival that closes the place moves the session to the next
session day on which it is open, both when the session is set and, should a closure
come later, when the day arrives (no case is decided by default on such a day). A party who is
not at the venue at the session loses by default (a party detained or grievously ill
is excused once).

### 11.3 Evidence

Each side's score is the sum of:

| Evidence | Points |
|---|---|
| Sealed tablet, envelope present and intact | +6 |
| Tablet without envelope, or envelope opened | +4 |
| Tablet damaged | +2 |
| Broken tablet held by the debtor (debt cancelled) | +6 to the debtor |
| Receipt, lost-tablet certificate, verdict or tablet of no claim | +6 to the side it favours |
| Each witness who appears and supports the side | +2 (max +6) |
| Rebel-dated tablet when `rebel_dates = doubted` | −2 |
| Standing with the venue's faction (elders: ward; judges: mean of merchants and temple): `clamp(standing // 25, −2, +2)` | −2 to +2 |
| Dress below the venue's `dress` | −1 |

Before scoring, the court applies two checks: if `legally_void` (§9.6) holds for the
claimant's tablet, the claim is dismissed and the tablet broken ("his tablet is
broken; he shall not collect", Ammi-ṣaduqa's edict, R1740, law only and later); and
each tell of a forged tablet is detected with 3000 bp (4500 under Šamaš) on
`court/<case>` — any detection dismisses the claim and opens a forgery charge.

**Witnesses.** An NPC witness appears if alive, in the city and not hostile
(standing with their faction above −50). A witness tells what they know; asked to
support a false claim, they lie with chance `(100 − honesty) × 40` bp, +3000 if
bribed (`give` of at least 1 shekel beforehand, which is itself a deed).

**Decision.** `diff = claimant − defendant`. `diff ≥ 4`: claimant wins.
`diff ≤ −4`: defendant wins. Otherwise the court orders an **oath**, to the
defendant (R1740: "usually by the defendant", "always dispositive"), unless the
defendant is a *wardum* or shunned by the venue's faction, then to the claimant
(invented).

**Worked example.** The player sues a baker for 6 shekels on a sealed, enveloped loan
of Si 10 (+6), with one witness appearing (+2), merchants 30 and temple 10 (mean 20
→ 0): 8. The baker holds nothing, witnesses none, standing 0: 0. diff 8 → the player
wins. Had the envelope been opened (+4) and no witness appeared: 4 vs 0 → wins. Had
the loan been dated Si 7, `hubullum`, with `edict_at_ur`: dismissed before scoring.

### 11.4 The oath

The swearer, at an oath venue (§11.2), swears a **statement**: as defendant "I owe nothing /
I have paid / I did not do it", as claimant "the debt is owed and unpaid / he did
it". The statement is **objectively true or false** by hidden state (payment,
authenticity, the act), regardless of what the swearer believes.

- The player, when ordered to swear, chooses `swear` (the view's `case.statement`
  states the sentence he would swear; whether it is true is for him to know; there
  is one swear action, never a "true" and a "false" one), `refuse_oath` (loses), or
  `settle`.
- An NPC ordered to swear swears if its statement is true; if false, it swears with
  chance `(100 − piety) × 100` bp, else offers settlement at 50% of the claim.
- Swearing wins the case. It is never reopened (R1740, TS 58: a sealed decision held
  under a later king). The loser seals a **tablet of no claim** held by the winner;
  a new suit on the same matter is dismissed while that tablet exists (if it is
  lost, the matter can be reopened: R1740 notes re-litigation was always possible).
- A **false oath** creates a deed known to those who know the true fact (a witness
  to the loan, the other party); if it becomes public (§12.3) it costs the standing
  in §12.2. Under the Nanna domain it changes fortune odds (§14.2).

**Settlement.** `settle` offers an amount. An NPC claimant accepts ≥ 60% of the
claim if its claim is true, ≥ 20% if false. An NPC defendant's own offer (above)
appears in the view as `case.offer`; `accept_offer` takes it.

### 11.5 Seizure and orders

Distraint is self-help, lawful only with a real claim behind it, and never written
down (R1740, Moore). The engine's rules:

| Act | Lawful when | Otherwise |
|---|---|---|
| Seize goods of the debtor | claim not void, debt due and unpaid, the player holds the tablet, two witnesses present (hired or standing) | wrongful seizure |
| Seize a dependant or slave of the debtor | as above | wrongful seizure; if a free person dies in custody, capital |
| Enter a house, hold a free person more than 4 days, or take a field | as above **and** an order from elders or judges (`request_order`: granted if the evidence score diff ≥ 4, the court scoring the tablet the player shows as a claim against the debtor, or, for a commission whose claim names no one, against the party the job's tablet names) | wrongful entry: fine 5 shekels, ward −10 (invented; R1740 infers orders were needed) |
| Clause `not_seize` names the person | never | wrongful seizure |

### 11.6 Penalties

Fines are paid from silver; if short, stored goods are taken at bid price; any
remainder becomes a `qiptum` debt to the court (account `world:court`) due in two
months. There is no debt prison (R1740: no real debt prison is attested in the south).

| Offence | Penalty | Basis |
|---|---|---|
| Wrongful seizure | 20 shekels to the victim; release; restitution | LH §114 "⅓ mina" (King, via Fixer) |
| Free distrainee dies in custody, no valid claim | capital | LE §24 (Roth/Yaron, R1740 and Fixer) |
| Free distrainee dies of hard work, valid claim | 60 shekels to the family and ward −30 (invented substitute: LH §116 kills the distrainer's son and the player has none) | LH §116 (Roth, R1740) |
| Slave distrainee dies of hard work | 20 shekels to the owner | LH §116 (Roth's "20 shekels", R1740) |
| Distrainee dies naturally, valid claim | none | LH §115 (Fixer) |
| Collecting a void debt (once voidness is established) | restitution plus a fine equal to the sum | simplification of the edicts' multiple penalties (Ammi-ṣaduqa, R1740, law only) |
| False weights | three times the cheated sum to the victim | simplification of LH §§100–107 multiples (King) |
| Presenting a forged tablet | 10 shekels; merchants −25 | invented |
| Perjury exposed | no legal reopening; standing only (§12.2) | oath dispositive (R1740) |
| Injury and killing | §19.3 | invented |
| Capital conviction | death: the game ends (§15.5) | — |

**Detention.** A player charged with a capital matter is held at the venue until
the next judges' session (invented; R1740 finds no prison for the period). While
held, only `wait`, `sleep`, `talk` (to people who come), `settle` and `give` are
allowed.

### 11.7 Law consequence keys

`laws.json` entries may point at: `wrongful_seizure_fine`, `distrainee_death_capital`,
`distrainee_death_substitute`, `slave_distrainee_fine`, `natural_death_no_claim`,
`edict_void_interest_loans`, `edict_keeps_capital`, `tablet_of_no_claim`,
`oath_dispositive`, `false_weights_restitution`, `capital_to_king`,
`lost_tablet_certificate`, `after_decree_clause`, `night_intruder` (LE §§12–13: killing
an intruder at night in a house is not charged, §19.3).

## 12. Standing and knowledge

### 12.1 Scores and bands

Four independent integer scores, −100 to +100: **ward**, **merchants**, **temple**,
**garrison**. Scenario start values (default 0, 10, 0, 0). The view, the events and
the epilogue show only the **band**, never a number (operator ruling): shunned ≤ −50; suspect −49 to −20; unknown −19 to 19; known 20 to 49;
trusted ≥ 50.

| Band reached | ward | merchants | temple | garrison |
|---|---|---|---|---|
| known | neighbours witness for you free | NPC creditors extend once (§9.5) | temple lends silver (as *simple* loans of god's silver, R1740: loans "from the god Nanna") | soldiers witness seizures for 3 grains |
| trusted | elders count you +2 | chief merchants offer partnership jobs | priests read tablets aloud free | garrison grants orders for house entry with diff ≥ 2 |
| suspect | water carriers and neighbours refuse to witness | asks +10% | no temple loans | stopped and questioned at the gate (+6 moments) |
| shunned | ward elders deny certificates | merchants refuse to trade except at +25% | priests refuse witness at the Dublamah (oaths still available) | goods searched at the gate; 1000 bp a visit of a false charge |

Rites and oaths are never refused or priced by standing (overview: rites cost the
same in every game).

### 12.2 What changes standing

Deltas apply **to a faction only when the deed becomes known to it** (§12.3).

| Deed | ward | merchants | temple | garrison |
|---|---|---|---|---|
| Repay a debt on time | +2 | +3 | 0 | 0 |
| Default on a debt | −3 | −8 | 0 | 0 |
| Collect a sound debt lawfully | 0 | +3 | 0 | 0 |
| Forgive a debt of a *muškēnum* or *wardum* | +5 | −1 | +2 | 0 |
| Lawful seizure of a person | −3 | +1 | 0 | 0 |
| Wrongful seizure | −10 | −5 | −3 | −5 |
| Distrainee dies in custody | −15 | −5 | −5 | 0 |
| False weights detected | −5 | −15 | −3 | 0 |
| Win a case / lose a case | 0 / −2 | +2 / −3 | 0 | 0 |
| Settle at the gate | +2 | +1 | +1 | 0 |
| False oath becomes public | −15 | −15 | −20 | −5 |
| Forgery exposed | −20 | −25 | −10 | −5 |
| Rite or offering (max +6 a month) | 0 | 0 | +1 | 0 |
| Attend a festival | +1 | 0 | +2 | 0 |
| Wound an *awīlum* or *muškēnum* | −10 | −5 | −3 | −8 |
| Kill anyone (not self-defence) | −30 | −20 | −10 | −20 |
| Kill or drive off a robber | +5 | 0 | 0 | +3 |
| Denounce a false or forged claim to judges | +3 | +5 | +2 | 0 |
| Witness for someone | +3 | 0 | 0 | 0 |
| Do business with a `rebel_associate` | 0 | 0 | 0 | −2 |
| House collapses through neglect | −3 | 0 | 0 | 0 |

### 12.3 Witnesses and spread

Every act that can change standing creates a **deed**: `{kind, actor, victim,
place, t, witnesses, known_by, public_in}`. `witnesses` are the people present at
the place (or in the street of the district) at that watch, plus the victim if they
are aware. `known_by` starts as the witnesses.

Each dawn, for each deed younger than 30 days and each knower, with 3000 bp on
`spread/<d>/<deed>` the knower tells one contact: the first person, by id order, who
shares the knower's home district or faction and does not know yet. A faction
learns a deed when two of its members, or one `leader`, know it; the deed's deltas
for that faction then apply once, and `public_in` records it.

**Unwitnessed** acts start with `known_by` empty. If the victim discovers the loss
(automatic for seizures and injuries, on detection for cheating), they identify the
player with 2000 bp + 1000 per person who saw the player in the same district that
watch (cap 8000; ×1.5 under Šamaš, cap 9000); if identified, the victim becomes a
knower and may sue.

The player hears about his own deeds only as rumour (an NPC who knows mentions it
in `talk`, at most once per deed per person), never as numbers.

## 13. Literacy

### 13.1 Learning

| Way | Cost | Teaches |
|---|---|---|
| `study` at a place with `terms.school` | the place's `fees.learn` (default 30, invented; R1740 found no fees) and 2 watches | the next 3 unknown signs by `(tier, order)` |
| `tutor` with a person of role `scribe` or `tutor` | 20 grains and 1 watch | 2 unknown signs chosen from a tablet the player names, lowest tier then lowest `order` first |
| Exposure | `ask_reading` (a scribe's fee or free from a priest at temple trusted) | each distinct sign on the tablet gains 1 exposure; at 3 exposures it is known |

Low needs halve what `study` and `tutor` teach (round down, min 1). A **tier** is
reached when 80% of its signs are known (lesson trigger). Tiers do not unlock
anything by themselves; perception is per sign (§10.4). Schooling at home is
attested at Ur (R1738: No. 7 Quiet Street).

### 13.2 What a tablet shows by level

| Player knows | Typically perceives on a loan tablet |
|---|---|
| no signs | it is a sealed tablet; how many seals; envelope intact or not; damage |
| tier 1 (numbers) | the numbers, but not what they count |
| + tier 2 (silver, grain, measures) | the sums and quantities ("5 shekels of silver") |
| + tier 3 (goods) | what goods a sale or receipt concerns |
| + tier 4 (people and ranks) | that a man or woman is named, "son of", "servant of the king", "before" (the witness lines), the merchant |
| + tier 5 (contract words) | the kind of contract ("he has received"), interest, *qīptum*, the month-day-year date frame and the due month |
| + tier 6 (gods and the city) | the divine elements of names, oaths by Nanna and Šamaš, "Ur", "after the decree of the king" where written with known signs: with tier 5, enough to check a date against the edict |

The client's tablet viewer shows exactly what the view sends for each line and
sign (client §5.6); it never infers readability from tiers. The protagonist starts
knowing tier 1 and the first signs of tier 2 (scenario `known_signs`).

This table describes typical content; the engine computes perception from the
actual signs (a name line written with a tier-3 sign needs that sign).

## 14. The hidden heavens

### 14.1 The draw and the domains

At game start, on stream `heaven`: if `below(10000) < 3500` the heaven is
**silent**; otherwise the domain is `below(6)` into this list (each 10.83%):

| Id | Power | Area of play | Anchor in the reports |
|---|---|---|---|
| `oath_nanna` | Nanna, at the Dublamah | oaths | oaths sworn in the Dublamah, Nanna's emblem at oaths (R1740) |
| `justice_shamash` | Šamaš | fraud and its discovery | Šamaš's throne at Ur, a silver loan from Šamaš, letters invoking Šamaš (R1740) |
| `dreams_ningal` | Ningal | dreams and divination | Ningal's temple and Gipar (R1740) |
| `sickness_enki` | Enki | sickness and purification | Enki temple and purification priests at Ur (R1740) |
| `personal_god` | the personal god | daily luck in trade and the street | seals show the owner led by his personal god (R1740) |
| `family_dead` | the family dead | the house, its stores and nights | vaults under houses; *kispum* for buried priestesses (R1740; household *kispum* at Ur undocumented, R1738) |

The assignment of a domain to an area and every effect below is invented game
design. The heaven is stored only in hidden state. These six are canonical
(operator ruling); the world's further beliefs (the moon's signs, the house
guardians, the river) are belief only and touch no domain (§14.4).

### 14.2 The fortune table (runs in every game)

Each dawn, each row draws once on `fortune/<d>/<row>`. It fires if the draw is below
its threshold and its condition holds. The threshold is
`min(9500, base × mundane / 1000 × heaven / 1000)` with permille factors; mundane
factors apply in every game.

| Row | Event | Base bp/day | Condition | Mundane factors | Heaven factor applies under |
|---|---|---|---|---|---|
| F1 | fever or flux begins | 150 | not already ill | ×2000 cold month without cloak; ×1500 a need low | `oath_nanna`, `sickness_enki` |
| F2 | purse lost or cut: 10% of carried silver (min 18 grains) | 60 | carrying ≥ 360 grains | ×1500 at a market | `oath_nanna`, `personal_god` |
| F3 | windfall: a find, gift or early payment worth 5% of silver held (18–360 grains) | 80 | — | — | `personal_god` |
| F4 | house mishap: 10% of stored goods spoil, or roof −15 | 80 | has a house | — | `oath_nanna`, `family_dead` |
| F5 | disturbed night at home: sleep restores 60, not 100 | 100 | slept at home | — | `family_dead` |
| F6 | accident: `bruised` | 40 | — | ×1500 rain day | none (control row) |
| F7 | donkey lame for 3 days | 30 | owns a donkey | — | none |
| F8 | a stored tablet goes missing (`lost`; 1000 bp a day of turning up again) | 20 | ≥ 1 tablet stored | — | `family_dead` |
| F9 | robbers attack (combat) | 30 | in an `outer` district at evening or night | — | none |
| N1 | an NPC falls ill or suffers a loss (feeds rumours) | 50 | per living NPC | — | `oath_nanna` |

Texts come from `events.json` rows (§3.12) and are the same in every heaven.

### 14.3 Domain effects

Factors are permille; all unlisted rows stay 1000. In a silent game every factor is
1000.

| Domain | Exposure | Factors |
|---|---|---|
| `oath_nanna` | the player swore an objectively false oath within the last 12 days | F1, F2, F4 ×2000 |
| | an NPC swore falsely within the last 12 days | that NPC's N1 ×2000 |
| `justice_shamash` | always | player's false weights detected 1500 → 2250 bp; noticing NPC cheating 1000 → 2000; court tell detection 3000 → 4500; identification of the player for unwitnessed acts ×1500 |
| `dreams_ningal` | dreams and divination | see dream rule below |
| `sickness_enki` | purified within the last 16 days | F1 ×500 |
| | not purified within 16 days | F1 ×1250 |
| | treated by an āšipu | remaining illness days −50% (0% in other heavens) |
| `personal_god` | offering to the personal god within the last 8 days | F3 ×1600, F2 ×600 |
| | no such offering within the last 24 days | F3 ×700, F2 ×1400 |
| `family_dead` | no *kispum* within the last 4 days | F4, F5, F8 ×2000 |

**Dreams.** On each `sleep`, two draws on `dream/<d>`: the dream occurs if the first
`< 3000`. Its valence is bad if the second draw is below 5000 in every heaven except
`dreams_ningal`, where it is below 6000 if an **omen is pending** and 4500 if not.
An omen is pending if any of F1, F2, F4, F8 would fire on any of the next three days
by its raw draw against its base threshold (the engine reads those future draws by
key; this consumes nothing). The dream's text comes from content (`events.json`
kind `fortune`, row `dream_good`/`dream_bad`, chosen by a third draw on
`dream/<d>/text`) and is equally confident in every game.

**Divination** (`rite` of kind `divination`) uses the same rule on
`divination/<seq>` for "the coming days": unfavourable below 5000, or under
`dreams_ningal` below 6000/4500 by the pending omen. The answer's text is drawn
from the remedy's answers of that valence (world `heavens.md`, each answer marked
favourable or unfavourable). **Dream reading** by a diviner restates the last
dream's valence with an answer of that valence.

### 14.4 Rites, offerings and amulets

| Kind | Cost (default; world may set) | Effect in every game | Additional effect only under its domain |
|---|---|---|---|
| `offering` at a temple | content | temple +1 (cap §12.2) | none, unless its `domain` is set |
| `purification` (āšipu or Enki temple) | content | temple +1; records `purified_at` | `sickness_enki` factors |
| `personal_offering` (to the personal god, at a chapel or the house) | content | records `personal_offering_at` | `personal_god` factors |
| `kispum` at the house vault | content | records `kispum_at` | `family_dead` factors |
| `divination`, `dream_reading` | content | an answer with a valence (§14.3) | correlation as in §14.3 |
| `other` (a vow, a dedication, temple sleep, a door plaque, a new seal) | content | temple +1 if at a temple; temple sleep makes the next `sleep` there | none |
| amulet (worn good with `amulet.domain`) | purchase price | none | counts as that domain's rite while worn (personal god, Enki, family dead) |

The rite's record is kept in every game; only the factor reads it. Oaths, rites,
offerings and amulets cost the same and are offered identically in every game.

**Mapping of the world's rites, remedies, powers and beliefs to domains** (operator
ruling: this table is canonical; `check-content` enforces each `remedy.domain`).
A rite mapped to "none" still exists, costs the same and looks the same in every
game; it simply touches no odds.

| World entity (`docs/world/`) | Engine form | Domain it can touch |
|---|---|---|
| `remedy.chapel_offering` | remedy, kind `personal_offering` | `personal_god` |
| `remedy.kispum` | remedy, kind `kispum` | `family_dead` |
| `remedy.purification`; healer `ashipu` treatment | remedy, kind `purification` | `sickness_enki` |
| `remedy.extispicy`, `remedy.oil_omen` | remedy, kind `divination` | `dreams_ningal` |
| `remedy.dream_reading` | remedy, kind `dream_reading` | `dreams_ningal` |
| `remedy.temple_offering` | remedy, kind `offering` | none |
| `remedy.ex_voto` | remedy, kind `other` | none |
| `remedy.tithe_ningal` (fixed 180 grains) | remedy, kind `other` | none |
| `remedy.temple_sleep` | remedy, kind `other` | none (the dream rule of §14.3 applies to all sleep) |
| `remedy.guardian_plaque` | remedy, kind `other` (sets `item.clay_plaque` by the door) | none |
| `remedy.seal_god` | remedy, kind `other` (a new seal) | none |
| The oath (world's former `remedy.oath`) | the `swear` action (§11.4), not a remedy | `oath_nanna` |
| The great lamentation (world's former `remedy.lament`) | festival attendance (`rite.great_lamentation_i`, `rite.great_lamentation_iv`) | none |
| Festivals (`rite.*`) | festival attendance (§3.5) | none |
| Amulets `item.amulet_lamma`, `item.amulet_enki`, `item.amulet_dead` | goods with `amulet.domain` | `personal_god`, `sickness_enki`, `family_dead` |
| `power.nanna` | power | `oath_nanna` |
| `power.shamash` | power | `justice_shamash` |
| `power.ningal` | power | `dreams_ningal` |
| `power.enki` | power | `sickness_enki` |
| `power.personal_god` | power | `personal_god` |
| `power.family_dead` | power | `family_dead` |
| `power.ningublaga`, `power.inanna`, `power.hendursag`, `power.ninshubur`, `power.ningishzida`, `power.ninazu`, `power.amurrum`, `power.marduk` | power | none |
| World beliefs `moon_signs`, `house`, `river` (`heavens.md`) | belief in speech, rumours and reports only | none |
| Ghost and monster reports (`report.*`) | rumours (§3.13) | none (their texts never change) |

Powers have no engine effect at all (§3.14); the power rows say only which domain a
character's talk about that power is about.

### 14.5 Keeping the heaven unknowable

- The heaven, and anything derived from it (factors, pending omens), is never in the
  view, events, content bundle, logs or error messages. Saves contain it but are
  never served.
- Because the domain changes only thresholds on draws that are consumed in every
  game, two games with the same seed and actions differ only in the outcomes of
  domain-affected rows. A test checks that, for a fixed seed and action list,
  the views of a game forced silent and of the same game forced to each domain are
  byte-identical up to the first event whose firing differs (test in §22).
- Event texts, timings, moment costs and the order of events do not depend on the
  heaven.
- `new_game(content, seed, heaven_override=None)` accepts an override only from
  tests and `tools/`; the server never passes one.

## 15. The ending

### 15.1 The end day

At game start, on stream `ending`: `end_day = 68 + below(8)`, i.e. a day in months I
and II of Samsu-iluna year 12 (overview: early spring of year 12; R1740: around
spring 1738 residents fled north). Hidden.

### 15.2 Foreshadowing

Rumours with `foreshadow: true` are drawn by calendar, never by the end day: chance
per dawn on `rumour/<d>` of 1500 bp in months IX–X of year 11, 3000 in XI–XII, 5000
in year 12. The world supplies them from R1740's list (the slighted wall, rumours of
revolt in Kisurra and beyond, Nippur's panic selling, Uruk left empty, families
moving tablets into vaults). `eve` events fire on day `end_day − 1` and, with 3000
bp on `eve/<d>`, on each other day from day 68: the eve signs are ambiguous by design.

### 15.3 The flight

At dawn of `end_day` the phase becomes `flight` and the event `city_empties` is
emitted. All other actions are rejected (`wrong_phase`) except `flight_take`,
`flight_leave`, `flight_hide`, `flight_ask`, `flight_depart`, `ack_lesson`.

- **Capacity:** the player 5, the donkey 15 if fed and not lame, porters hired that
  morning at 3× price (if a `hire` place is open), and each person who comes along
  adds 5.
- **Choices:** silver (in shekels), goods lots, tablets, household gods (goods with
  `household_god`), and people: household members, pledged people and slaves held, and
  at most four townspeople the player has helped (§24.7). Principals the player has only
  met are not offered.
  `flight_ask` asks a person: they come if their `flight` is
  `go_with_player_if_asked`; free pledged people with `kin` go to their kin; a
  townsperson answers from his `at_end` (§24.7).
- `flight_hide` puts silver, goods or tablets into the house vault (marked
  `hidden`; R1740: looters robbed family vaults immediately after the houses were
  abandoned. The epilogue says what became of hidden things in the coda's terms,
  not per item).
- The sequence has no clock. `flight_depart` ends it (or the start of the evening
  watch).

### 15.4 Debts and the epilogue

On departure every tablet becomes `uncollectable`; debts the player owes are left
behind. The **epilogue record** is a neutral list built from the player's actions
only, never from hidden truths:

- days in the city; districts visited; signs learned;
- goods bought and sold (counts and totals in silver);
- loans made, collected, extended, forgiven, defaulted; debts owed and left;
- pledges taken; people seized, released, carried north, left;
- commissions taken and how the player closed them (his report, not the truth);
- cases brought and faced, oaths sworn (count), settlements, fines paid;
- fights, people wounded or killed;
- rites performed by kind;
- the townspeople the player met: who was still in Ur, who had gone, who had died (§24.7);
- what was carried north and what was hidden.

Each line is a fixed template with numbers, written as a plain past-tense sentence, e.g.
"You lent 7 times; 4 debts were collected and 2 debts were forgiven." A clause whose
number is zero is left out, and so is a line with nothing to count (days, districts and
signs always stand; the flight always says what was carried north, "nothing" if so).
Counts agree in number ("1 debt", "2 people"; "once", "twice", "3 times"). No adjective,
no total score. The final view then
includes the `codex.coda` entry.

The epilogue never reveals a hidden truth the player did not discover in play
(operator ruling): not the heaven, not the legal climate, and not whether a claim
he acted on was sound, void or false. A commission's line reports only what the
player reported (`return_job`) and what courts decided in his presence. The coda
(`codex.coda`) is the same text in every game.

### 15.5 Other endings

Death by wound (including untreated illness after a wound) or by sentence ends the
game early (operator ruling): phase `ended`, the cause in the view, and an
epilogue of its own: an opening line for the cause (`death_wound` or
`death_sentence`, from content), then the same neutral record of §15.4 up to that
day, then the coda. Nothing about the flight appears, because it did not happen.

## 16. Lesson triggers

The engine emits `lesson` events; each trigger fires once per game, in the order the
underlying events happen. Triggers: `arrival`, `royal_pass_shown`,
`first_silver_weighed` (the first time the player weighs out silver to anyone: a
toll, a fee or a purchase), `first_unreadable_tablet`, `first_purchase`,
`first_sale`, `first_haggle_refused`, `first_overloaded` (a load above the player's
own capacity, or an `overloaded` rejection), `first_price_season_turn` (barley's
seasonal step), `first_sign_learned`, `first_tier_reached`, `first_reading_heard`,
`first_envelope`, `first_tablet_written`, `first_loan_made`, `first_loan_taken`,
`first_pledge`, `first_payment_received`, `first_default`, `first_pre_edict_tablet`
(a pre-III/Si 8 date read or heard), `first_rebel_date`, `first_job_offered`,
`first_clue`, `first_witness_asked`, `first_search_attempt` (a `search`, or an
`enter` refused at a house that is not open to the player), `first_summons`,
`first_hearing`, `first_oath_ordered`, `first_oath_sworn`, `first_settlement`,
`first_verdict`, `first_seizure`, `first_cheated_noticed`,
`first_false_weights_detected`, `first_need_low`, `first_rain` (the first rain day the player spends in his house:
he is in it at a dawn of a rain day, or enters it on one), `first_roof_leak`,
`first_cold_without_cloak`, `first_illness`, `first_combat`, `first_wound`,
`first_festival`, `first_rite`, `first_dream`, `first_evening_home` (after any action that leaves the player inside his own house in the evening or at night, the first time), `first_night_home`,
`first_standing_band`, `first_rumour_heard`, `first_rumour_about_player`,
`first_codex_entry`, `flight_begins`; and three parametric families, each member
firing once: `first_enter:<place id>` (the first `enter` of that place),
`first_meet:<person id>` (the first `talk` or `approach` of that person, the household
included though it is known from the start) and `first_secret:<person id>` (the first time
that person tells one of his secrets). Pending lessons appear
in the view until acknowledged with `ack_lesson`. A trigger with no lesson is silent
(operator ruling); every lesson must name a trigger listed here.

**Refused attempts.** Two triggers are the occasion of a refusal: `first_overloaded`
(any `overloaded` rejection) and `first_search_attempt` (an `enter` rejected `closed`
at a house that is not the player's). While such a trigger has not fired, the
refusal is instead accepted as a *refused attempt*: the world is unchanged, no time
passes, the trigger fires (with its `lesson` event, which says why), and the action
is saved like any accepted action. Once the trigger has fired, the same refusal is an
ordinary rejection (§21: not saved, nothing changes).

A trade is never a refused attempt: an accepted `buy` always bought (a `bought` event), or
carries the event that says why nothing changed hands (`haggle_refused`,
`false_weights_detected`). An `overloaded` purchase is an ordinary rejection whose message
says it plainly, with the way round it: "You cannot carry straw and clay for re-plastering a
roof as well as what you carry (2 of 2 loads); a donkey carries more: the donkey yard hires
them, or store goods at home." (session `7a582f6daf4aaf71`: Buy straw and clay was accepted
as a refused attempt, nothing was bought, no silver moved and nothing was said.)

**The first five minutes** (client §7) rest on these triggers and the world's
lessons, in this order: `arrival` → `lesson.arrival` (the opening scene; his own thought:
who he is, why he is here, and the toll inspector first),
`royal_pass_shown` → `lesson.kings_tablet` (the tablet is also the
`first_unreadable_tablet`, which has no lesson), `first_silver_weighed` (the toll,
`job.errand_weigh_silver`) → `lesson.weigh_silver`, `first_purchase` (bread and beer
from Bēltāni at the quay booths, where she is at dawn) → `lesson.buy_bread_beer`,
`first_sale` (tin or cloth to Sîn-rēmēni, who meets the boats at the landing steps
at dawn and in the morning) → `lesson.first_sale`. The scenario starts the player at
the toll station at dawn, where Ipiq-Marduk is; `arrival` is the first trigger of
every game (it fires at the opening dawn before any other trigger can). The sequence
(show the pass 1 moment, read it 0, pay the toll 1, enter the booths 1, buy bread
and beer 1 each, enter the landing steps 1, sell 1) takes 7 moments, so all four
lessons fire on the first morning, before the midday watch. A test plays this
sequence on the real content.

**The first day** is carried by people, as errands (jobs.md "Errands"; each is in the
Commissions with its goal, marks where it is done on the map, `jobs[].markers` first,
and can be ignored: nothing waits on it, and errands never count toward the three
commissions of `accept_job`). When the toll is paid (`first_silver_weighed`) the toll
inspector says where to go: food (`job.errand_eat`: the quay booths at dawn, later the
cook-shop or the Reed Boat), the tin (`job.errand_sell_tin`: Sîn-rēmēni at the landing
steps, later the House of the Quay) and home (`job.errand_go_home`: the Lane of the
Booths in the Old Quarter). Entering the family house (`first_enter:place.family_house`)
gives `lesson.homecoming` (Amat-Ninsun: the roof before the rains, the dead under the
floor, where he sleeps), her bread-and-beer errand and `job.errand_present_to_elder`;
meeting Erība-Sîn gives `job.errand_learn_signs` (how the day ends here, who lends, the
school and its fee); meeting Awīl-ilim gives `job.errand_find_work`. An open errand's
`jobs[].markers` are where its goal is done, and only those (not its giver, unless the goal
names him): the place its goal names; else the person its goal names, where his schedule
has him this watch (his home when he is away); else each of its `marks` in turn (a place
as itself, a person where his schedule has him this watch, skipped while he is away). Each
marker says whether it can be done `now`: a place that can be entered this watch and,
for a `buy` goal, sells that good this watch (`terms.goods[].watches`); a person who is at
that place this watch and not shut inside, and, for a `buy` or `sell` goal, at a place that
trades that good with him this watch (Sîn-rēmēni at the Quay Booths in the afternoon buys
no tin: not `now`). Markers that can be done now come first, the rest in the order given.

**Errands are spoken** (session `427e3f98daa5773d`: the inspector's three errands and
Amat-Ninsun's two went only to the log, which was never opened). When an errand is offered,
the engine emits, before its `job_offered`, a `said` event of its giver in his own words
(the errand's claim text, `"{Giver}: \"…\""`) with `data.person` the giver, `data.job` the
errand's id and `data.task` its title; the `job_offered` of an errand carries `data.spoken: true`. The client shows
the line in the open conversation with the giver and, under it, a quiet sub-line "New task:
{title}" (client §5.4); nothing that matters exists only in the log.

**The homecoming is a conversation.** The first `enter` of the player's house while
Amat-Ninsun is there (she is at home from the morning on, world `people.md`) is also an
`approach` of her (the player's `with_person` is she; the `entered` event's
`data.greeted_by` names her): she is met and greets him with her homecoming greeting (world
`people.md` "Greeting, first meeting": she knows him by his father's face), then
`lesson.homecoming` (the roof, the dead under the floor, where he sleeps) as her line, then
her errands (`first_enter:place.family_house`) spoken as above: what the house needs (bread
and beer) and the ward overseer. The client opens that conversation instead of the here view
(client §5.0 rule 1).

**Usual places** (`jobs[].usually`, client §5.7). Each open errand carries one stable
sentence of where and when its goal can be done, the same whenever it is read, built from
the content and never from the present watch: for a person mark, the places his schedule
puts him at in the day watches (dawn to evening) where the goal can be done with him, with
those watches ("Sîn-rēmēni buys tin at the Landing Steps at dawn and in the morning, and at
the House of the Quay at midday and in the afternoon."); for place marks, each place with
the watches it trades the good or is open ("Flat bread is sold at the Quay Booths at dawn,
at the Cook-Shop from dawn to evening, and at the Reed Boat from the afternoon."); for a
goal that names a place or person, that place ("Your Father's House, in the Old Quarter, on
the Lane of the Booths."). The names and the hours agree with the giver's words; a check in
`check-content` holds each first-day errand's giver text to name the places its `usually`
names.

**The buyer calls out** (`jobs[].call`). An open errand whose world row has a `call` line
(world `jobs.md`) carries `call: {person, text}` while its person marker can be done `now`;
the client says it as one line above his head when the player passes within four tiles,
once per watch (client §5.3).

**Goals that count what is carried.** A goal with `action: "have"` (`good`, `qty`) is met
after any action that leaves the player carrying at least `qty` of the good, counting what
he has eaten of it since it was asked: the eat errand is met by a loaf carried, bought
anywhere, before or after it was asked. A goal with `action: "give"` and `goods`
(`[{good, qty}]`, a good written `"a|b"` accepts either) is met by handing them over:
`give` with `person` and `job` (the errand instance), which moves the goods from what he
carries to that person and is rejected (`not_enough_goods`) unless he carries them all. The
bread-and-beer errand is two loaves and a bowl of beer, bought in any order, at any place,
before or after she asked; at home the here view offers it as a verb ("Give Amat-Ninsun the
bread and beer", §17.2 `here.verbs` `give_errand`, primary) while she is present, and its
markers lead to where the first good still wanting is sold, then to her once all is
carried. A sale goal's person or place marker is `now` only where that place buys this
watch something the player carries (Sîn-rēmēni at the tavern buys no tin).

**The guide** (`view.guide`, computed here so it is the same in every client and in tests;
client §5.3 draws it). `guide.primary` is one target `{job, title, district, place, person}`
(`job` null for the house), `guide.others` the other open errands' first markers, and
`guide.why` a sentence when the lead is not the first open errand (below). The ranking:

1. Before the toll is paid: nothing (the inspector's prompt is the only thing lit).
2. Evening and night: the player's house, once it is named (an errand names it or he has
   been inside it), unless he is in it. In it: nothing.
3. Otherwise the open errands that can be done **now** (their first marker is `now`) and
   are **wanted** — an errand to eat while the food need is at its best is not wanted; an
   errand already met by what he carries leads to where it is handed over — ranked: one in
   the district he is in before one elsewhere, then in the order given.
4. With none doable now: the house when named and he is not in it; else nothing.

Every open errand that is not doable now has `next`: when it next can be, from `usually`
("Sîn-rēmēni buys tin at the Landing Steps at dawn and in the morning, and at the House of
the Quay at midday and in the afternoon; now he has gone home for the night."). `guide.why`
names why the first open errand is not the lead: its `next`, or "You have eaten; there is
no need of it now." The client says `why` once, as the player's thought, when the lead
changes (client §5.3).

**The way home at evening.** From the evening watch line on, while the player is not in his
house, the line ends with the way: "Your house is in the Old Quarter, west of here." (the
side of the map he is on that the first exit of the shortest walk home leaves by: an exit
on the left edge is west, the right east, the top north, the bottom south; world
`districts.md` exit links) or "Your house is here in the Old Quarter." when he is in its
district. At night, the first time the player is abroad in the
street, one person present says the point in his own words (world `townspeople.md`
"night word"; else a watchman: "Off the street, stranger. The watch takes men who walk at
night; go home and bar your door.").

**Redeem your father's tablets** (`job.errand_redeem_tablets`, world `jobs.md`). Amat-Ninsun's
confession (`first_secret:person.amat_ninsun`: her "And you?" or being asked of herself)
offers it, spoken as above: pay Ili-ippalsam the shekel she borrowed on the pledge and a
fifth (`give` 216 grains to him) and take back what was pledged. When it is done the
errand's `returns` (world `jobs.md` "Errand returns") are handed to the player with the
success beat: each tablet written from its template, date and slots (`tablet_received`),
held by the player, so they appear in Tablets & debts. While it is open the errand's view
row has `concerns: "tablets"` and the client marks the Tablets & debts button (client §5.3).
Its tablets are pre-edict loans of his father's, a first matter to look into.

## 17. HTTP API

### 17.1 Routes

| Method, path | Body | Response |
|---|---|---|
| `GET /api/health` | — | `{"ok": true, "engine_version", "content_digest", "trace": bool, "film": bool, "data_dir"}` (`trace` false under `serve --no-trace`, `film` false under `serve --no-film`; `data_dir` so a second `serve` can name the first, §2) |
| `GET /api/content` | — | the content bundle (§3.17) plus `{"engine_version", "content_digest"}`; `ETag` = digest |
| `GET /api/games` | — | `[{"game_id", "day_label", "phase", "updated"}]` (for Continue); the server rescans `<data-dir>/saves/` on each call, so games written by `simulate --save-to` while it runs are listed |
| `POST /api/games` | `{"seed": int?, "name": string?}` (`name`: the protagonist's name, one of the scenario's allowed names, §3.16) | 201 `{"game_id", "seq": 0, "view", "events"}` (opening events) |
| `GET /api/games/{id}` | — | `{"game_id", "seq", "view"}` |
| `GET /api/games/{id}/originals` | — | `{"artifacts": [...], "artifact_index": {...}}`: after the game's ending (phase `ended`), the spoiler artifacts (§3.22) and the index entries that lead to them, for the source lines of the spoiler codex entries and of every sent entity; before it, both empty. 404 `game_not_found` |
| `POST /api/games/{id}/actions` | `{"type", "params", "expect_seq": int?}` | 200 `{"game_id", "seq", "view", "events"}` |
| `POST /api/games/{id}/trace` | `{"session": string, "records": [object, …]}` (§21.5; at most 500 records, 64 KiB) | 204; the records are appended to the game's trace file. 404 `game_not_found` for an unknown game; 400 `bad_params` for a malformed batch; 204 and nothing written under `--no-trace` |
| `POST /api/games/{id}/film` | `{"session": string, "frames": [frame, …], "inputs": [input, …]}` (§21.7; at most 8 MiB, the only route over 64 KiB) | 204; each frame's picture and overlay are stored as files and one line per frame and input appended to the game's film. 404 `game_not_found`; 400 `bad_params` for a malformed batch, a session id other than 1–32 lowercase letters and digits, or a picture that is not a JPEG; 413 over the limit; 204 and nothing written under `--no-film` |
| `GET /` and static paths | — | files from `web/`; `index.html` for `/`; no directory listing; paths resolving outside `web/` are 404 |

`game_id` is 16 lowercase hex characters from `crypto.randomBytes(8)`. `seq` is the number of
actions applied. JSON is UTF-8; request bodies over 64 KiB are rejected.

### 17.2 The view

`view(state)` is a pure **whitelist projection**: it builds a fresh dictionary
field by field from state; it never copies a state object wholesale.

```
{
 "phase": "play" | "flight" | "ended",
 "time": {"yearname": "yearname.si10", "king": "samsu_iluna", "year": 10, "month": 8,
          "month_id": "month.si10_08", "day": 1, "date_day": 1, "watch": "dawn",
          "moments_left": 6, "season": "autumn", "tags": ["sowing", "first-rains"],
          "weather": {"rain": true, "kind": "rain", "cold": false, "hot": false},
          "festival": null | {"rite", "name", "deity"}},
 "player": {"district", "place", "with_person", "silver_grains",
            "inventory": [{"lot", "good", "qty", "where": "carried"|"house"|"boat"}],
            "carry": {"capacity_milli", "load_milli", "carriers": [{"kind", "capacity_milli", "hire": id|null}]},
            "needs": {"food": 0-3, "drink": 0-3, "rest": 0-3, "clothing": 0-3, "house": 0-3, "donkey": 0-3|null},
            "conditions": [{"kind", "days_left"}], "worn": {"garment", "cloak", "amulet"},
            "standing": {"ward": band, "merchants": band, "temple": band, "garrison": band},
            "detained": bool, "seal": {"formula"}, "name",
            "weights_owned": ["true_set"|"false_set"],
            "visited_places": [ids], "visited_districts": [ids]},
 "district": {"id", "people": [{"id", "name", "role", "title", "place"|null, "at_door": bool, "spot"|null, "x"|null, "y"|null,
                         "looks"|null, "met": bool, "situation"|null, "activity"}],
              "interactables": [{"target", "kind": "person"|"place"|"exit", "verb", "actions": [types]}],
              "places_open": [ids],
              "doors": [{"place", "kind": "closed"|"private"|"expects"|"sealed", "label", "line", "opens": watch|null}]},
 "here": {"place", "market": [{"good", "ask": [h0,h1,h2], "bid": [h0,h1,h2], "per_qty", "refused": bool}],
          "services": [...], "person": {"id", "says", "subjects": [ids], "topics": [{"subject", "label"}], "free": 0-3,
                                        "hook": {"id", "kind", "grains", "good", "target"}|null} | null,
          "empty": text | null,
          "verbs": [{"verb", "label", "action": {type, params}|null, "moments", "grains", "ok": bool, "why": text|null,
                     "primary": bool}]},
 "tablets": [{"id", "kind_known": kind|null, "state_word", "physical": {...},
              "lines": [{"side", "signs": [{"glyph", "id"?, "translit"?, "damaged"?} | {"unlisted": n}],
                         "translit"?, "translation"?, "heard"?}],
              "facts_read": {...},
              "seals": [{"owner_known": id|null, "formula"?, "signs": [same as line signs],
                         "matches_seen": bool|null}]}],
 "credit": [{"tablet", "role": "creditor"|"debtor", "counterparty", "due_label"?, "owed_grains"?, "status_word",
             "pledge": {"kind": "object"|"field"|"person"|"slave", "ref"}|null}],
 "jobs": [{"id", "title", "giver", "claim_text", "reward", "status", "deadline_day", "deadline_label", "tablet": id|null,
           "markers": [{"district", "place"|null, "person"|null, "now": bool}],
           "dossier": [{"method", "text", "source"}],
           "goal": {"action", "params"}|null}],   // an errand's goal as its giver asks it (§3.11); null otherwise
 "cases": [{"id", "venue", "role", "stage", "session", "session_day": int|null, "session_watch": watch|null,
            "counterparty": person id, "claim": {"kind", "amount_grains": int|null, "tablet": id|null},
            "evidence": [tablet ids], "fine_due_grains": int,
            "statement"?, "offer"?, "options": [types]}],
 "literacy": {"known_signs": [{"id", "translit", "reading", "meaning", "tier", "mark", "source"}],
              "exposure": {sign_id: 1|2}, "tiers_reached": [1..6]},
 "codex": {"unlocked": [ids], "extra": [entries delivered at runtime], "precedents": [...]},
 "rumours_heard": [{"text", "where", "day"}],
 "combat": null | {"opponent", "round", "player_vigour": 0-3, "opponent_vigour": 0-3, "moves": [stances]},
 "flight": null | {"capacity_milli", "load_milli", "candidates": [entry], "taken": [entry], "hidden": [entry]}
            (entry: {"item": a flight item as `flight_take` takes it, "label", "bulk_milli"}),
 "epilogue": null | {"cause", "lines": [...], "coda": {codex entry}},
 "lessons_pending": [{"id": "lesson.…", "trigger"}],
 "requests": [...], "favours": [...], "people_met": [...],   // §24.6
 "actions_available": [types]
}
```

**The here verbs** (`here.verbs`, client §5.0 rule 3) are what the player can do where he
stands, in the order the here view lists them, each with what it would cost and whether it
can be done now. The engine works them out by trying each candidate action on a copy of the
state (the same `apply` the action itself goes through, so the view never offers what would
be refused): `moments` is the time it would take and `grains` the silver it would cost;
`ok: false` gives `why`, the engine's refusal said plainly with what would make it possible
(below). Candidates, offered only where they belong (never a verb this place does not have):
`sleep` ("Sleep until dawn"; `primary` at home, a rented room or a lodging in the evening and
at night; at other watches at home it is offered greyed "It is too early to sleep; come back
in the evening"), `rest` 1 ("Rest a watch without sleeping"), `eat` for each food carried
("Eat the bread you carry"), `eat_meal` for each food the place's market sells where the
place has the `eat` verb ("Eat a meal of stew here", `buy` with `eat`), `drink` (water where
there is water; each drink carried), `repair_house` at home ("Repair the roof yourself";
greyed with "needs a bundle of straw and clay: the quay booths and the quay market sell
them" when the materials are missing), `hire` of a plasterer ("Hire a plasterer to repair
the roof"), `work` 1 where the place has `work`, `study` and `tutor` where offered, and
`wait` 1 ("Wait a watch") anywhere. The verbs are computed only for the HTTP view; `simulate`
skips them (they change nothing the bot reads).

**Plain refusals** (#60, client §5.0 rule 7). An engine message says what stands in the
way and, where there is one, what would make it possible, in the player's terms: "You do
not carry enough silver: it needs 3 grains and you have 1." "You need a bundle of straw and
clay; the quay booths sell it." "It is too early to sleep; come back in the evening." The
client shows it without a prefix.

**The household is known.** The people of the player's own household (his father's
household at `place.family_house`: the scenario's `household` people) are `met` from the
start of a game, so their names are shown from the first moment (client §5.3).

Facts the player knows enter the view only through `facts_read`, heard readings,
dossier clues and discovered secrets. Vigour is reported as a level, not a number.
`district.people` gives every person in the player's district, principals and
townspeople, with the place they are at this watch (or `at_door` of it, §5.4) or the
spot they stand on, and the fields of §24.6; people elsewhere are not sent.
`district.doors` answers every place of the district that cannot be entered now, so the
client never sends an `enter` it knows will be refused: a `closed` place says when it
next opens and who keeps it ("The Reed Boat — shut until the afternoon"; "The Reed Boat
is shut now. Bēltāni keeps it and opens in the afternoon."); a `private` house (kind
`house`, not the player's) is answered by a servant who names the master, where his
schedule has him this watch ("At this hour he is at {place}; find him there", or "he is out
of the city"), when the house receives, and that the player can leave word (`leave_word`);
once word is left the door's kind is `expects` and its label says when the master expects
him ("{house} — he expects you in the evening"), and the house is entered then (§5.4); a `sealed` house (kind `house`, no
`open` watches and no `who`) shows the palace seal on the door and a neighbour's opinion.
The player's own house and a room he rents are never in `doors`.
`here.empty` is set inside a place (not the player's house) where nobody is this watch:
"Nobody is here at this hour. {keeper} is here at {watches}; come back then." (the first of
the place's `who` whose schedule brings him there today, at a watch the place is open), else,
in a house with no `who`, "Nobody lives here now; the house stands empty.", else "Nobody is
here at this hour, and nothing can be done here now." The client's place card shows it where the
people present would be listed.
`jobs[].markers` are the places and people the player has learned are involved
(giver, the party `against`, clue targets already visited; for an errand, where its goal
is done, §16), each with `now`: true when that place can be entered, or that person met
there, this watch. `time.date_day` is the
written day (1, 8, 15, 22). `here.person.subjects` are the subjects that person can speak
of (§17.4 "What a person can speak of"), most relevant first; the client's "Ask about…"
lists these and nothing else. `here.person.says` is the last thing that person said to
the player: the quoted words of the latest `said` event naming them, without the
name (narration such as "You show him the tablet" is not speech); it is "" until they
speak.

Fields for the panels (client §5): `carriers[].hire` is the id `dismiss` takes (null
for the owned donkey); `credit[].pledge` is what is pledged on the debt (a lot id, a
field place id or a person id); `jobs[].deadline_label` is the deadline as a written
date ("8/IX/Si 10"), the form the client shows; `jobs[].status` is a code the client
puts into words: `offered`, `accepted`, `investigating`, `returned`, `expired`, or, for a
closed job, `closed_` and its outcome (`closed_recovered`, `closed_reported_void`, …);
`cases[].session_day` and
`session_watch` give the session as a game day and watch (`session` is the same in
words); `cases[].counterparty`, `claim` (the claim as brought; its `tablet` only if
the player holds it), `evidence` (the tablets the player showed and still holds)
and `fine_due_grains` (what the player still owes, the amount `pay_fine` takes) let
the court panel show both parties and the matter. `here.market` prices are for `per_qty`;
the engine prices any other quantity by the §8.1 formula with that quantity, so a
client shows "about ⌈qty × ask[h] / per_qty⌉" and the exact sum arrives in the
`bought` or `sold` event. Loans are not quoted before `lend`/`borrow`; their interest
and penalty are §9.1's fixed rates, which the client may state.

### 17.3 Events

Each event is `{"type", "t": {"day", "watch"}, "text", "data"}`; `text` is final
English from content templates; `data` holds only player-visible ids and numbers.
Types: `time_passed`, `day_began`, `month_began`, `year_began`, `weather`,
`festival`, `scheduled`, `ambient`, `arrived`, `entered`, `met`, `said`, `bought`, `sold`,
`haggle_refused`, `cheated_noticed`, `weights_checked`, `false_weights_detected`,
`spoiled`, `loan_written`, `payment`, `default`, `extended`, `forgiven`,
`pledge_taken`, `pledge_forfeited`, `pledge_ran`, `tablet_received`,
`tablet_broken`, `tablet_lost`, `tablet_found`, `envelope_opened`, `reading_heard`,
`sign_learned`, `tier_reached`, `job_offered`, `job_accepted`, `clue`,
`job_closed`, `summons`, `hearing`, `oath_ordered`, `oath_sworn`, `settled`,
`verdict`, `fine`, `detained`, `released`, `standing_band`, `rumour`,
`dream`, `divination`, `rite_done`, `misfortune`, `windfall`, `illness`,
`recovered`, `need_low`, `ate`, `fainted`, `roof_leak`, `house_collapsed`,
`donkey`, `combat_began`, `combat_round`, `combat_ended`, `death`,
`codex_unlocked`, `lesson`, `city_empties`, `flight_choice`, `departed`,
`game_over`, and the townspeople's `hook_taken`, `hook_done`, `hook_refused`,
`hook_lapsed` and `favour_used` (§24.5). Clients ignore unknown types (client spec).

Event `data` for the client's scenes and panels: `bought`/`sold` carry `person` (the
keeper dealt with), `good`, `qty`, `grains`; `rite_done` carries `remedy`;
`divination` carries `remedy` and `valence` (`good`|`bad`, as the answer says);
`dream` carries nothing (its text is the scene; the client draws its dream scene for
every dream); `fine` carries `case` and `grains`; `summons` carries `case`,
`venue` and `session_day`.

### 17.4 Actions

Every action is `{"type": string, "params": object}`. "X service here" in the tables
means the current place's `actions` and `terms` provide X (§3.2). Common rejections:
`bad_params` (schema), `unknown_action`, `wrong_phase`, `game_over`, `detained`,
`in_combat` (only `stance` allowed), `not_here` (target not present), `closed`
(place not open), `stale` (`expect_seq` mismatch). Costs are in moments; "W" = one
watch = 6 moments.

**Time and body**

| Type | Params | Preconditions | Effects | Cost |
|---|---|---|---|---|
| `wait` | `watches` 1–5 | — | time passes; stops early as `rest` does | n W (fewer if stopped) |
| `sleep` | — | §5.5 | to dawn; dream roll; restore fatigue | to dawn |
| `rest` | `watches` 1–5 | not in combat | fatigue +15/W; stops early at the end of the watch in which a need first becomes low (§7.1) | n W (fewer if stopped) |
| `eat` | `good`, `lots` | good held, has `food` | satiety/thirst up | 1 |
| `drink` | `source`: `water` or good id | water service here, or good held | thirst up | 1 |
| `wear` / `remove` | `good` / `slot` | held clothing or amulet | worn changes | 1 |
| `seek_healer` | `place` | healer service here; fee | §7.5 | 1 W |
| `repair_house` | `method` | at house; materials or a hired plasterer | roof +50 | 2 W / 1 W |
| `store` / `take` | `lot` or `tablet`, `qty`? | at the house; not collapsed | moves item | 1 |

**Movement and hiring**

| Type | Params | Preconditions | Effects | Cost |
|---|---|---|---|---|
| `travel` | `district`, `mode` | exit exists; load ≤ capacity; boat available for boat mode | district changes; place null; `arrived` says "You reach {district}." — and when the way crossed the night into a new lived day, says so: "You walk through the night and reach {district} at dawn of the {ordinal} — the days between pass quietly." (never a silent jump of the date) | exit moments |
| `enter` | `place` | in district; open | place set | 1 |
| `leave` | — | in a place | place null | 0 |
| `leave_word` | `place` | in its district, in the street; a private house (kind `house`, not the player's, with a `who`) that cannot be entered now; no word already left there | the servant says when the master is at home; the house receives the player then (§5.4) | 1 |
| `approach` | `person` | present here | with_person set; meets him (`met`, `first_meet:<person>`); **greets**: his greeting is said, as `talk` `greet` would say it (§17.4.1) | 0 |
| `hire` | `kind`, `days` 1–8 | hire service here | carrier or helper joins; pay up front | 1 |
| `dismiss` | `hire` | — | leaves; no refund | 0 |
| `rent` | `what`: `storage` or `room`, `months` 1–3 | `rent` verb here; fee per month from the place's `storage` or `room` service (defaults 20 grains storage, invented, and 10 grains a room, the world's upstairs-room rent of 0.66 shekel a year by the month, R1740) | storage: goods and tablets may be stored here; room: sleep restores 100 | 1 |
| `work` | `watches` 2–5 | `work` verb here; day watches only | earns 6 grains for a full day (4 watches), pro rata (LH §273, King, via Fixer); fatigue −10 per watch | n W |

**Talk and trade**

| Type | Params | Preconditions | Effects | Cost |
|---|---|---|---|---|
| `talk` | `person`, `topic`: `greet`, `news`, `work`, `self` ("And you?", §24.3), `ask_about` (+`subject`: a person, place, job or codex id), `show_seal`, `show_pass` | present | speech; rumours; job offers and who would borrow (§9.2); seen seals; secrets if discoverable. A greeting from a person whose role checks the king's tablet (`toll_inspector`, `gatekeeper`, `soldier`) asks for it until `royal_pass_shown` has fired | §17.4.1: 0 for `greet`, `self`, `show_seal`, `show_pass` and the first three other questions put to this person in a watch; 1 after |
| `buy` / `sell` | `good`, `qty` (multiple of `lot`), `eat` (buy only: true eats it at once, §7.1 meals), `haggle` 0–2 (0 the asked price; 1, 2 offer less when buying or ask more when selling), `weights` (`theirs`, `own_true`, `own_false`; the own sets need `weights_owned`) | trade service here, sells/buys; silver or goods sufficient; capacity | §8 | 1 |
| `check_weights` | `person`? | weights service here, or own true set | §8.4 | 1 W |
| `give` | `person`, `silver_grains` or `lot` | present | transfer; a deed if a bribe | 1 |
| `answer_hook` | `hook`, `choice`: `take` or `refuse` | the hook's person present; it is his current beat's request, he has made it, it is not answered | §24.5 (`not_here`, `unknown_target`, `already_decided`, `cannot_read`, `not_enough_silver`, `not_enough_goods`, `refused`, `closed`) | 1 (`work`: its watches) |

**Credit and tablets**

| Type | Params | Preconditions | Effects | Cost |
|---|---|---|---|---|
| `lend` / `borrow` | `person`, `kind` silver/barley, `amount`, `loan_type`, `due`, `pledge`?, `clauses`?, `witnesses`? | §9.2; NPC consents if their budget needs it (lend) or player's merchants band ≥ unknown and pledge offered (borrow) | tablet written; funds move | 1 W |
| `collect` | `tablet` | player holds it as creditor; debtor present or at their home | §9.4 | 2 |
| `repay` | `tablet`, `amount` | player is debtor; creditor present | funds move; receipt if asked (`receipt: true`, scribe fee) | 1 |
| `extend` | `tablet`, `months` 1–6 | creditor; debtor present | new due; interest | 1 |
| `forgive` | `tablet` | creditor holds it | tablet broken; deed | 1 |
| `forfeit_pledge` | `tablet` | defaulted; object or slave pledge | ownership moves | 1 |
| `set_work` | `person`, `level` | pledged person at player's house | §9.3 | 0 |
| `release` | `person` | held by the player | goes home | 1 |
| `read` | `tablet` | held, or shown by someone present | lessons; facts_read refresh | 0 |
| `ask_reading` | `tablet`, `person` | scribe/priest present; fee (`scribe_reading` service, default 10 grains; free from a priest at temple band trusted) | heard reading; exposure | 1 W |
| `open_envelope` | `tablet` | held; envelope intact | §10.4 | 1 |
| `break_tablet` | `tablet` | held | condition broken | 0 |
| `hide_tablet` / `retrieve_tablet` | `tablet` | at house | location changes | 1 |
| `request_certificate` | `tablet_ref` (a lost tablet or a creditor's claimed tablet), `witnesses` | elders' session here | certificate tablet | 1 W |
| `commission_forgery` | `person`, `template` (a tablet template id; the bundle's `templates` lists them), `slots` (slot → value, the template's declared slots) | forger present; 2 shekels | forged tablet next day | 2 |

**Literacy**

| Type | Params | Preconditions | Effects | Cost |
|---|---|---|---|---|
| `study` | — | school service here, open; fee | §13.1 | 2 W |
| `tutor` | `person`, `tablet` | tutor/scribe present; fee | §13.1 | 1 W |

**Commissions**

| Type | Params | Preconditions | Effects | Cost |
|---|---|---|---|---|
| `accept_job` / `decline_job` | `job` | offered, ≤ 3 active commissions (errands do not count) | status; the giver hands over the tablet (if any) | 1 / 0 |
| `investigate` | `job`, `method`: `read`, `consult_scribe`, `ask_witness` (+`person`), `check_date`, `visit_debtor`, `check_seal` (+`person`), `examine` (+`target`: a place, person or tablet: a mark, a token, a door seal, a stack) | target present where needed (`examine` of a place: being in or at it); scribe fee (`scribe_reading` service, default 10 grains) for `consult_scribe` | clue (§18.2) | 0, 1 W, 2, 2, 2, 2, 2 |
| `demand` | `job` | debtor present | §9.4 rules on the job's debt; void debts are refused with the debtor's reason | 2 |
| `seize` | `job` or `tablet`, `target`: `goods`/`person`/`field`, `item`? | §11.5 | lawful or wrongful; deed | 2 |
| `request_order` | `job` or `tablet`, `kind`: `enter` (a house), `hold` (a person), `field` | court session here | §11.5 | 1 W |
| `search` | `place`, `for`: person, lot or tablet | `search` verb on the target; a valid order for that place, or else wrongful entry (§11.5) | finds what is there; deed | 2 |
| `return_job` | `job`, `report`: `recovered`, `void`, `false`, `failed` | — | reward if recovered (handed over); giver's reaction | 1 |
| `denounce` | `job`, `person`? (default the giver) | judges' session here | case against that person: a forged or false claim (the giver), or the culprit of a `culprit` job (§3.9) | 1 W |

**Law**

| Type | Params | Preconditions | Effects | Cost |
|---|---|---|---|---|
| `sue` | `defendant`, `claim`: `{"kind": "debt"\|"silver"\|"barley"\|"goods"\|"theft"\|"injury"\|"false_weights"\|"kill", "amount"?, "tablet"?}` (`kill` is capital, before the judges; a claim on a tablet or a commission is judged on it, any other only as a debt the defendant owes the player), `venue` | court service here (any session day) | case filed | 1 |
| `appear` | `case`, `evidence`: [tablets], `witnesses`: [persons] | session now, at venue | hearing; verdict or oath order | 1 W |
| `swear` | `case` | oath ordered to player; at the Dublamah | §11.4 | 1 W |
| `refuse_oath` | `case` | oath ordered to player | loses | 0 |
| `settle` | `case`, `amount_grains` | case open | §11.4 | 1 |
| `accept_offer` | `case` | offer present | settled | 0 |
| `pay_fine` | `case`, `amount_grains` | fine owed | paid | 0 |

**Rites, combat, ending, meta**

| Type | Params | Preconditions | Effects | Cost |
|---|---|---|---|---|
| `rite` | `remedy`, `question`? (free words, at most 400 characters; the engine does not read them) | the remedy is in the place's `terms.remedies`; cost | §14.4 | remedy's moments |
| `attack` | `person`, `weapon`? | present | combat begins; deed | 0 |
| `stance` | `move`: `strike`, `guard`, `grapple`, `flee`, `yield`, `speak` | in combat | one round (§19) | 0 |
| `after_combat` | `choice`: `spare`, `kill`, `bind`, `take_purse` | opponent down or yielded | §19.3 | 1 |
| `flight_take` / `flight_leave` | `item` (`silver`+`qty`, `lot`, `tablet`, `person`) | phase flight; capacity | carried set | 0 |
| `flight_hide` | `item` | phase flight; house exists | hidden | 1 |
| `flight_ask` | `person` | phase flight; person in household or held, or a townsperson offered (§24.7) | §15.3 | 1 |
| `flight_depart` | — | phase flight | epilogue | — |
| `ack_lesson` | `lesson` | pending; allowed in every phase and situation (detained, grievous, in combat, flight) | removed | 0 |

Specific rejection codes include `not_enough_silver`, `not_enough_goods`,
`overloaded`, `no_scribe`, `no_witnesses`, `refused` (NPC declines),
`no_claim_tablet`, `not_due`, `session_closed`, `capacity`, `no_house`,
`unknown_target`, `too_many_jobs`, `already_decided`.

**Event readings (#40).** Asked for news, a person first gives his reading of an event the
player saw in the last four days (an event of events.md with `readings` that the game showed
him: ambient, fortune or the roof leaking) and he has not yet read for him, the `pious` or
the `practical` reading by the rule below, said as his own words, in a `said` event with data
`reading` and `event` (the event id). Then the topic's own rules follow in the same talk
(his own deeds heard, rumours), the reading counting as something said. A reading of a rumour
carries `reading` and `rumour` (its id), except for a report (F9), whose id is hidden
(§17.5) and is never put in the data.
A documented event of the calendar (the king's order on the walls, and the like) has no
readings of its own (#48, decided): it is told as the record has it, and a person's view of
it comes, if at all, with the rumour on the same matter (`rumour.wall_order` and its
readings) when he passes that rumour on. Nothing is invented to voice it.

**Talk always says something.** A `talk` never answers with a bare "nothing" line; when
the topic's own rules (above, and the hooks of jobs, credit and rumours) produce no
speech, the person says, in this order:

- `news`: one of the following, taking them in turn per person (a counter on the
  person, so two questions running give different lines): his **reading** of a rumour
  or event the player has heard and he has not yet read for him (#40; events.md: the
  `pious` reading from a person of role `priest`, `temple_official`, `diviner` or
  `widow`, or of piety ≥ 60; the `practical` reading from anyone else), said as his own
  words; the day's **festival** ("It is {rite} today", with one pious or practical
  sentence); the **season** (the month's `weather_text`, or today's weather); and **himself**
  (his `public.bio`, told as narration: "{name} talks of himself: …"). Ordinary rumours
  are in the air from their `from` date, the opening day included (the rumours dawn
  hook does not run at the opening dawn, so on day 1 the news hook takes them directly,
  the day's own rumours before older reports; overhearing waits for the next dawn). A person
  who tells a rumour adds his reading of it in the same breath.
- `work`: someone else who has a commission to offer now (by the jobs rules: not
  offered before, available now; never one of the player's own household, whose work a
  man in the street cannot know), named with his role and where he is this watch
  ("… you will find him at {place}" or "… ask at his house, {place}, tomorrow"); else
  why there is none: "I know of no one hiring today; merchants at {the place of kind
  `assembly`} take on men who are known."
- `ask_about`, on a subject he cannot speak of (one not in his `subjects`, below): a
  pointer in character: for a person, who he is and where to find him this watch; for a
  place, its district and its keeper; for a commission, "That is your business with
  {giver}"; for a codex entry or anything else, a pointer to someone who would know, by
  name and place when there is one ("Ask Ipiq-Marduk at the toll; that is his trade."),
  never a refusal without one. The client never offers such a subject.

**What a person can speak of** (`here.person.subjects`, in this order; each answered with
something of its own, never only a pointer):

1. A commission of the player's, not closed, that this person gave: he says its claim again
   in his own words (the job's `claim_text`).
2. Himself: a secret of his discoverable by `talk` that the player has not discovered (as
   above); else he talks of himself (his `public.bio`, told as narration).
3. People the player has met who are tied to him, at most four: a party with him in one of
   the player's commissions, then one of his faction (not `none`), then one whose home is in
   his home's district. He tells who that person is and where he is this watch: "{name}
   tells you of {other}: {other's public.bio} At this hour he is at {place}." (or "…he is out
   of the city" when his schedule has him nowhere).
4. Places the player has visited that he knows, at most three: one he keeps (`who`), then
   one his schedule takes him to, then one in his home's district. He says who keeps it, when
   it is open and what is sold, hired or done there: "{name} tells you of {place}: {keeper}
   keeps it; it is open from {first watch} to {last watch}; {goods, services and rites}."
5. Customs: codex entries unlocked by asking (`unlock: "ask"`) that have a **heard** line
   (world `codex.md` "Heard") and are of a topic his role knows (table), at most three, in
   codex order, labelled by their **ask** words ("the roof before the rains"): he says the
   heard line in his voice, and the entry is unlocked quietly. Entries with no heard line
   (modern questions, scholarship) are never asked of anyone: they are in the codex from the
   start (world `codex.md`).

| Role | Codex topics he explains |
|---|---|
| `priest`, `temple_official`, `diviner` | `gods`, `calendar`, `history` |
| `merchant`, `lender`, `collector`, `toll_inspector` | `money`, `trade` |
| `scribe`, `student` | `writing`, `law`, `history`, `calendar` |
| `ward_overseer`, `landlord` | `law`, `houses`, `people`, `places` |
| `general`, `soldier`, `gatekeeper` | `history`, `places` |
| `tavern_keeper`, `baker` | `food`, `people` |
| `mason`, `labourer`, `smith` | `houses`, `places` |
| `farmer`, `fisherman` | `food`, `calendar` |
| any other role | `people`, `houses` |

A person short of silver who asks for a loan in `work` (§9.2) says it in a `said`
event with data `request: "lend"` and `request_grains` (the sum he asks), and, where no
scribe writes here, adds where the scribes are ("the scribes at the House of Tablets
write loans, and they find the witnesses"), so the client can offer the loan at once.

When a watch turns while the player is with a person (`with_person`) and the person's
schedule takes him elsewhere, he takes his leave in a `said` event (data `left: true`):
"{name} takes his leave: "It is {watch} already; I must be at {place}. Find me there.""
and `with_person` is cleared, so the client closes the talk instead of offering topics
the engine would refuse (`not_here`).

These lines never carry hidden state (a schedule's public place and a person's
public bio only).

#### 17.4.1 One conversation (the calm interface, client §5.0)

**Opening.** `approach` greets: it meets the person and says his greeting (what `talk`
`greet` says, including the word left at his house and a pass checker's demand for the
tablet of the king), for no time. `talk` `greet` stays valid (it says the greeting again)
but the client does not offer it.

**What talk costs.** A conversation must not eat the day. `greet`, `self` ("And you?"),
`show_seal` and `show_pass` take no time. `show_seal` is the player showing **his own** seal
(world/protagonist.md: "{player}, son of {father}, {player.seal.formula}"), which proves who
he is: the person reads it aloud ("He reads your seal: "Nūr-Sîn, son of Nanna-mansum, servant
of Nanna."") and, if he has a seal of his own, rolls it in return for the player to see
(`seals_seen`, for telling a forged seal later). Nobody answers it with "I have no seal". Of the other topics (`news`, `work`,
`ask_about`), the first three put to one person within one watch take no time; each further
one takes 1 moment. The count is kept per person and resets when the watch turns
(`player.talk_count`: `{watch_start, counts}`, where `watch_start` is the first moment of
the watch it counts). The view gives `here.person.free` (how many of the three are left),
so the client can say "(a while)" on a choice that will take time. So six conversations of
"And you?" and two "Ask about…" each take no time at all, and a long one takes a moment a
question after the third. A question whose answer is his request (a `said` with data
`request` or `hook`, §9.2, §24.5.6) takes no time either, so a person never makes a request
and takes his leave (below) in one reply: the player always has the chance to answer it.

**Ask about: topics in the world's terms.** `here.person.topics` is the list the client
offers, each `{subject, label}` in the order of "What a person can speak of" above:
- a commission he gave: its title;
- himself: "What you know" while he has `knows` items not yet told, else "Yourself";
- a person (tied, or met and of his district, or named in one of his `knows`): "{Name}"
  and, for a tie, the tie from his side: "Narāmtani (his daughter)";
- a place: its name;
- a custom: the codex entry's ask words.
Labels never name a scholarly topic, a codex title that is a question, or an id.

**Answers in his voice.** Every answer to `ask_about` is a `said` event in his own words
(`{Name}: "…"`), never narration ("{Name} tells you…") and never a stub:
- *himself*: his next unspoken `knows` item that is not about another person, voiced by
  the voicing rule (world `townspeople.md` "Knows, spoken"); when all are spoken, his
  `says.self`; a principal: his bio in the first person when written so, else the
  pointer to his trade ("I keep the toll; ask me of tolls and boats.").
- *a person*: for a tie, "{Name}? My {tie}." and then what has befallen him, or his
  `knows` item that names that person, voiced; else who he is and where he is this watch,
  in the speaker's words: "{Name}? {he/she} is {title}; you will find {him} at {place} at
  this hour."; a principal speaker answers so too.
- *a place*: "{Place}? {keeper} keeps it; it is open from {watch} to {watch}; {what is
  sold, hired or done there}." in his voice.
- *a custom*: the codex entry's heard line; the entry is unlocked (`codex_unlocked`).
- *a commission*: its claim again in his words, as before.

**Asked again.** A subject he has answered before (this game) gets "As I said: " and the
same substance again (the last answer he gave on it, shortened to its first sentence when
long), not a new item; a fresh `knows` item is given on the topic "What you know" while any
remain. The engine keeps the last answer per person and subject
(`player.answers[person][subject]`). "And you?" is the same: asked again and answered in
the very words of last time, he says "As I said: " and that answer's first sentence (kept
under the subject `topic:self`); a new answer (a fresh confession, a new turn of his story)
is said whole.

**Never said.** "Listen, then.", "Ask a scribe or a priest about that; I only know what
everybody knows.", "tells you:", "Ask about" titles that are questions, and the words
attested, inferred, invented: `texts --check` (§3.19) fails on any of them in any answer
the engine can give, and a test asks every person (principals and the 167 townspeople) of
every topic offered on day 1 and checks each answer (§24.9).

### 17.5 Hidden-state leak check

Used by tests and `bin/ur play audit`: serialize the
view or bundle to text and fail on any of: a key named `heaven`, `domain`,
`end_day`, `climate`, `edict_at_ur`, `rebel_dates`, `renewals`, `crown_review`,
`truth`, `authenticity`, `tells`, `forged`, `secrets` (except discovered secrets
under `discovered`), `honesty`, `piety`, `temper`, `household`, `traits`,
`legally_void`, `paid`, `pending_omen`, `factor`, `job_truths`, `setup`,
`truth_weights`, `variants`, `beats`, `at_end`, `says`, `voice`, `ties`; any `report.` id; the id or body of any spoiler codex entry before the ending; any of the six domain ids (they may appear in content only in `remedy.domain` and `good.amulet.domain`, both stripped from the bundle; `check-content` rejects them anywhere else); the id or about of any spoiler artifact (§3.22) before the ending (its citation may appear: other things cite the same tablet);
the literal end day in `day_number` form; or (in tests) any sentinel string planted
in hidden state.

## 18. Commissions

### 18.1 Lifecycle

`offered` → `accepted` → (`investigating`) → `acting` → `closed`
(`recovered`, `reported_void`, `reported_false`, `failed`, `expired`,
`abandoned`). Jobs are offered when the player `talk`s with `topic: work` to a giver
whose job is available (date; the player and giver in `available.district`;
standing) and not yet offered (or, with `available.again`, offered once and closed);
at most one new offer per day; a giver with several jobs offers the first by id. This section describes `mode: debt` jobs. Scripted jobs (`mode: scripted`) follow
the same states; their instance draws only the truth (by `truth_weights`) and a
variant, and investigation answers come from the job's `clues` rows by truth
(§3.9). Errands (`mode: errand`) have no truth: they close as `recovered` when their
goal event happens. Each debt **instance** `job/<n>` draws, in order: the target person;
the amount (uniform in range, rounded to lots); the **truth** by `truth_weights`;
then the facts consistent with that truth under this game's legal climate:

| Truth | Facts generated |
|---|---|
| sound | genuine tablet, not legally void, unpaid; date after III/Si 8 or loan type `simple`/`partnership`; witnesses alive |
| void | genuine tablet, and one reason from `void_reasons` that is valid in this climate: `edict` (requires `edict_at_ur`; date before III/Si 8, `hubullum`/`qiptum`), `paid` (debtor holds a receipt), `lost_certificate` (debtor holds a certificate), `rebel_doubted` (requires `doubted`; rebel date, witnesses dead or fled), `renewal` (requires `look_through`), `crown_review` (requires `reviewed`). If none is valid, redraw the truth from the remaining weights |
| false | `forged` (forged tablet with tells), `invented` (no tablet: the giver says it is lost; listed witnesses deny), or `wrong_person` (genuine tablet naming a different debtor than the giver accuses, detectable when the party line is read) |

### 18.2 Investigation answers

| Method | sound | void | false |
|---|---|---|---|
| `read` (own literacy) | facts read | facts read; for `edict`, a pre-edict date and loan type if those lines are readable | facts read; `wrong_person` shows a different name; `bad_year_name` visible at tier 4 |
| `consult_scribe` | full heard reading | heard reading; for `edict`, the scribe adds "this was before the king's decree; some say such loans are broken" (true in every climate as a statement of opinion) | heard reading; `fresh_clay` found 5000 bp |
| `ask_witness` | confirms | for `paid`, says he saw it paid; otherwise confirms the loan | denies, or for `dead_witness` people say he died before that year |
| `check_date` (elders or scribe, needs the date read or heard) | "after the decree" | for `edict`: "before the decree"; for `rebel_doubted`: "dated by Rim-Sin; nobody knows what that is worth" | for `bad_year_name`: "there is no such year" |
| `visit_debtor` | admits the debt, pleads poverty | shows the receipt or certificate, or cites the decree | "I never borrowed from him" / "that is not my name" |
| `check_seal` | seal matches | matches | `seal_mismatch` revealed if the player has seen the owner's seal |
| `examine` | debt jobs: the tablet's clay and envelope (`fresh_clay` found 3000 bp); scripted jobs: the clue row for that target | as left | as left |

Clues are recorded in the job's dossier as statements with their source; the engine
never labels the truth. NPC debtors with honesty < 30 may also deny a sound debt.

### 18.3 Acting and outcomes

- **Sound:** lawful `demand` or `seize` recovers; the player hands over and earns the
  reward. Suing works.
- **Void:** demanding meets the debtor's reason; seizing is wrongful if voidness is
  later established in court (debtor sues; 7000 bp if the debtor holds a receipt or
  certificate, else the court's rules); `return_job` with `void` ends it without
  reward; the giver's standing reaction is −2 with that giver's faction only if
  the giver is a merchant (they lose face), recorded as a normal deed.
- **False:** acting is wrongful seizure; presenting a forged tablet in court risks
  the forgery charge falling on the presenter (the player, if he presents it);
  `denounce` with a forged tablet in hand and a detected tell puts the giver on
  trial.

## 19. Combat

### 19.1 Rounds

Combat is one opponent at a time. Each side has **vigour** 6 (player: −2 if
`wounded`, −1 if any need is low). Each round both choose a move; the NPC chooses
on `combat/<c>/<r>` by temper: aggressive NPCs strike 50%, grapple 20%, guard 30%;
others guard 50%, strike 30%, speak 20%; any NPC at vigour ≤ 2 yields 50% or flees
30%.

Hit chance of an attacking move (strike or grapple) against the other's move, in
percent, before weapons:

| Attacker \ defender | strike | guard | grapple | flee | yield/speak |
|---|---|---|---|---|---|
| strike | 50 | 25 | 60 | 40 | 70 |
| grapple | 30 | 60 | 40 | 50 | 70 |

Weapon modifiers: + attacker's `attack`, − defender's `guard` if guarding; low needs
−10. A hit deals the weapon's `damage` (unarmed 1), +1 if the roll is in the lowest
tenth of the hit range. Both sides attack in the same round if both chose attacking
moves.

- **flee**: succeeds 6000 bp (−2000 if vigour ≤ 2); the pursuer's attack this round
  is resolved first.
- **yield**: ends combat; the winner chooses (NPC: a robber takes the purse; others
  leave).
- **speak**: ends combat with chance `(100 − temper) × 50` bp if the speaker has not
  struck this combat.
- At vigour ≤ 0 a side is **down**. Combat also ends after 6 rounds (both
  disengage).

### 19.2 Wounds

After combat, vigour lost sets the condition: 1–2 `bruised`, 3–4 `wounded`, ≥ 5
`grievous` (§7.5). NPCs suffer the same and are absent while ill.

### 19.3 After combat and the legal aftermath

`after_combat` when the opponent is down: `spare`, `bind` (lawful only as a §11.5
seizure; otherwise wrongful), `take_purse` (theft deed), or `kill`.

| Victim | Wounded | Killed |
|---|---|---|
| *awīlum* | 10 shekels to the victim | capital charge |
| *muškēnum* | 5 shekels | capital charge |
| *wardum* | 2 shekels to the owner | 25 shekels to the owner (≈ R1740 average adult male slave, 24.53 shekels) |

Not charged: harm to an NPC who attacked first and was not killed after yielding;
killing an intruder at night in the player's house (LE §§12–13 via Fixer, the
notes' inference). A capital charge is tried by the judges; conviction if the
claimant's score reaches +4 (two witnesses suffice); the victim's family accepts
composition of 1 mina instead with 5000 bp if the player offers it (invented;
compare the 1 mina for a life in LH §24, King, via Fixer). All injury and killing
amounts are invented, shaped only by the class distinction. Unwitnessed harm is
handled by §12.3.

## 20. The bot and `simulate`

`engine/bot.ts` is a deterministic policy (it reads only the view, never hidden
state, and uses no randomness of its own). It plays a full game: each day it eats,
drinks, sleeps, keeps the roof above 40 and the donkey fed, wears a cloak in cold
months, trades barley and one other good on seasonal prices, studies until tier 3,
lends twice and borrows once, takes every offered commission and investigates with
every method before acting (it acts only if no clue contradicts the claim),
collects, sues at least once, completes at least one scripted job and one errand,
uses `investigate` with `examine` once, attends every hearing, swears when ordered if its
dossier supports the statement and otherwise settles, performs each rite kind at
least once, fights when attacked (strike until opponent vigour ≤ 2, then speak),
and at the flight carries silver, tablets and household gods, then departs.

To guarantee coverage, the scenario places one scripted encounter per uncovered
system if it has not occurred by day 60 (a robbery on the way to the fields, a
summons over a debt, a job offer). Exactly, at dawn of day 60: if the player has
never fought, robbers fall on him on his next journey, whatever its destination;
if no case has reached an ordered oath, the first living merchant (by id) not of
the household brings a claim of one shekel with no tablet (a false claim), before
the elders, its session at least three days ahead (§11.2 moves it past closed
days); if no standing band has changed, one member of each faction learns every
deed of the player touching that faction that no member knows; if no commission
has been accepted, the first debt job (by id) not yet offered is offered.
The bot also: asks for work, when it has no open commission, of a giver whose job
is on offer that day (by the content's dates), where the giver's schedule puts
him; rests when exhausted except on a session day; on the eve of a hearing spends
the night in the court's district; goes to its court on the session day; swears
an ordered oath at the Dublamah the next morning it can; and when penniless with
nothing to eat works for bread money. Coverage is of the systems listed below; it
is not required that every action type be reached (the slow test lists those
that are not, with the reason). `simulate` records which of these systems were
exercised: time and calendar rollover, weather, festivals, movement and carrying,
needs, house, donkey, illness, trade, haggling, weights, spoilage, credit, pledges,
edict and legal climate (a tablet judged under it), tablets, literacy, commissions,
investigation, scripted jobs, errands, courts, oaths, standing bands, knowledge spread, combat, rites,
dreams, fortune rows, rumours, foreshadowing, lessons, townspeople, flight, epilogue.
Exit code 2 lists any that were not. **Townspeople** (§24): every drawn townsperson
was in the city at some watch of some day played, the bot spoke with at least 20
townspeople, and it took at least 3 requests and saw at least 1 done. The bot speaks
each day with up to two townspeople present where it is (greet, news, "And you?",
work): one a day in the first 20 days and two after, so the first weeks keep their time
for trading, credit and pledges; it asks a townsperson for work once in the first 30
days and again once in each 12 days after (his storyline moves on, and the view does
not say when). It answers no request on the first two days, and takes one that costs
silver or goods (`hire`, `give`, `redeem`, `loan`, `bring`, a `shelter` of goods) only
from day 14 and while 2,500 grains and the request's silver remain; it refuses the
rest. It takes the requests it can do and does them on its way, in the afternoon once
its goals leave the time: `errand`, `find`,
`witness`, `report`, `trade`, `give`, `read`, `hire`, `work`, `cite` and `redeem`
when it has what they need; `bring` when the good is sold where it is or carried;
`deliver`, `escort`, `vouch` (a person) and `persuade` by walking to the target or
place; `quarrel`, `vouch` (a venue) and `rite` on the session or festival day it is in
the district; `shelter` of goods it carries; a `loan` within its lending; it calls in
each favour once (`talk` `work`). With three requests taken and open (§24.5.6), it lets
the one it has held longest go (`answer_hook` `drop`) once it has held it two days, so
the cap never stops it being asked again; while three are open it asks no one for work. A townsperson
asked for work who made no request is asked once more two days later (one who holds his
request back from a stranger, §24.5.6, may make it then). From day 20, once an afternoon in the
street, it also asks one townsperson standing at his spot whom it has not met. It takes an
`errand` or a `find` only when the man it names is in the district at that watch. **Requests by kind**: `simulate --seeds` also
reports, across all the games of the run, the kinds of requests taken and done, and
exits 2 if any kind of §24.5.1 other than `talk` was never taken in the run (the
per-game coverage stays as above). A request asked and never answered, which lapses at
the dawn after its window, is not counted as taken (#58 item 4, decided).

## 21. Saves, errors and logging

### 21.1 Save files

One file per game: `<data-dir>/saves/<game_id>.json`, written atomically (temp file,
`fsync`, rename) after every accepted action.

```json
{"format": "back-to-ur-save", "version": 1, "engine_version": "1.0.0",
 "content_digest": "sha256:…", "game_id": "…", "seed": 123, "created": "ISO-8601 UTC",
 "actions": [{"type": "…", "params": {}}],
 "snapshot": {"seq": 40, "state_hash": "…", "state": {}}}
```

- Loading replays `actions` from the seed (the snapshot is an optimisation used only
  when `content_digest` and `engine_version` match, and is always verifiable by
  `bin/ur replay`).
- `version` is the save format. An older version is migrated by a chain of pure
  functions `migrate_n_to_n+1`; a newer one is refused (`save_incompatible`).
- If the content digest differs, the server replays the actions under current
  content; if any action is rejected the save is marked incompatible and not served.
- Saves contain hidden state and are never served over HTTP.

### 21.2 Error model

Errors are JSON `{"error": {"code", "message", "details"?}}` with:

| HTTP | Codes |
|---|---|
| 400 | `bad_json`, `bad_params`, `unknown_action`, `body_too_large` (413) |
| 404 | `game_not_found`, `not_found` |
| 409 | every action rejection code of §17.4; `stale`; `game_over`; `save_incompatible` |
| 500 | `internal` (message "internal error"; details logged server-side only) |

A rejected action changes nothing and is not saved (a refused attempt, §16, is an
accepted action and is saved).

### 21.3 Concurrency and caching

Actions on the same game are serialized through a per-game promise queue. Up to 32 games are kept
in memory (least recently used evicted); others load from saves on demand.

### 21.4 Logging

A small logger in `server/logs.ts` (no logging library), one JSON object per line, to stderr and to
`<data-dir>/logs/ur.log` (rotating, 5 MB × 3). Fields: `ts`, `level`, `event`
(`request`, `action`, `rejected`, `saved`, `loaded`, `error`, `listening`), `game_id`, `seq`,
`action_type`, `status`, `ms`. A `rejected` line also carries `params` (the action's
params as sent) and `message` (the engine's message, the words the player is shown), so a
session can be read from the log alone. Logs never contain the heaven, the end day, the
legal climate, job truths, traits or secrets, at any level.

### 21.5 Session trace

So that a played session can be read exactly afterwards, the client records what the
player saw and did (client §11, "Session trace") and posts it in batches to
`POST /api/games/{id}/trace`. The server appends each record as one JSON line to
`<data-dir>/traces/<game_id>.jsonl`, adding `recv` (the server's ISO time) and `session`
(the client's random id for this page load). Rules:

- **Local only.** Records go only to the game's own server; nothing is sent elsewhere.
- **On by default.** `serve --no-trace` turns it off: `/api/health` says `trace: false`, the
  client then records nothing, and the route writes nothing.
- **No hidden state.** A record holds only what the page holds (the view, the events, the
  content bundle, the player's input), never more; text typed into a field is recorded only
  as its length. The trace files pass the §17.5 check (a test plays scripted games with
  sentinels planted in hidden state and checks the records the client builds).
- **No effect on the game.** Tracing never changes a view, a save, a state hash or the
  order of actions; a failed trace post is dropped silently and never shown to the player.

### 21.6 Reading a session (`bin/ur session`)

`bin/ur session GAME_ID` merges three sources by time: the save (each action, with the
events and the game time obtained by replaying it from the seed under the current content;
when the save's content digest or engine version differs from the current build it says so
in the header, because the events shown then may differ from what the player saw), the
server log (accepted and rejected actions with their real times; rejections with params
and message), and the trace (§21.5). Each line reads
`HH:MM:SS +M:SS  [watch d/M] at PLACE-OR-DISTRICT (x,y) what happened`, for example
`16:57:13 +2:45  [dawn 1/VIII] at The King's Toll (12,9) pressed "Ask someone to read it" → refused: "Ipiq-Marduk cannot read" (shown inline in the tablet panel)`.
Without a trace the tool says `no client trace for this game: positions, clicks, panels and
messages shown are unknown` and uses the save and the log.

**Summary header:** real duration (first to last record), game time elapsed (watches and
days), districts and places visited, people spoken to, the townspeople among them
(`townspeople met`), the requests heard, taken, done, refused, failed and lapsed (§24.5), in
all and by kind, the requests heard per game day (`requests heard by day`, e.g. `0:2 1:3
2:1`), the favours held at the end (their labels) and used, what the client's `person`
trace records (client §11) say: `spoken with N people, asked "And you?" of M, requests
seen S, taken T, refused R, info cards opened C`, panels opened with total dwell,
actions accepted and rejected by type, lessons seen, silver at start and end, needs at the
end, and yes/no for: traded (a `buy` or `sell`), ate (`eat`, or a food bought and eaten),
slept, found home (entered the player's house), learned a sign, took a job (accepted a
commission or errand beyond the toll); the three longest idle gaps.

**Friction list** (each with its time and count): repeated identical rejections (the same
type, params and code more than once); doors tried while closed (a `closed` rejection
only; #48, decided: a door notice the client shows without sending anything counts only
under the last rule but one, when repeated more than twice); talk that returned a no-content line (a `said` text
that is one of the engine's bare refusals, §17.4 `talk`); places entered and left with no
other action between and nothing shown there (nobody present, no `here.empty` line saying
why, and nothing on entering but "You enter …"; replayed under the current build; #48,
decided: this is the intended measure, so an old session replayed under a build in which
every place says something lists none); panels opened and closed within three seconds; interactions the
client answered without an action (a closed door, a refusal shown before sending) only
when repeated more than twice; client errors.

### 21.7 Session film

The trace (§21.5) says what was done and shown, in words; the film keeps what the screen
looked like. The client (client §11, "Session film") takes a **frame** after every
screen-changing trace record (records that come within a quarter second make one frame) and
about once a second while anything moves (the player walking, or within 1.5 s of a step), and
posts frames and timestamped raw input in batches to `POST /api/games/{id}/film`. A frame is:

- `n`, `t` (page clock ms), `at` (wall ms), `gt` (game day and watch), `reason` (the record
  kind that asked for it, or `tick`) and `reasons` (all of them);
- the window: `w`, `h`, `dpr`, the page `scroll` and the scroll offsets of scrolled panels
  and notices (`scrolls`, each a child-index path), `focus` (a short selector of the focused
  element) and `pointer` (its last position);
- `image`: the canvas, drawn at half size and encoded as JPEG (base64);
- `dom`: the overlay — every element of the page but the canvas, scripts and the live
  region, as HTML, with the root's and body's attributes — sent only when it changed
  (`dom: null, dom_same: true` otherwise), and `texts`, the words on screen by kind (prompt,
  notices, panels, dialogue, choices, bubbles, lessons, status strip, guide label);
- `ms`, what the capture cost the page.

An input is `{k, t, at, …}` for `keydown`/`keyup` (`code`, `key`, `repeat`; in a text field
`field: true` and no code or key), `pointerdown`/`pointerup`/`click` (`x`, `y`, `button`,
`target`), `pointermove` and `wheel` and `scroll` (at most ten a second each), `resize`,
`focus` and `blur`.

The server stores each picture as `<data-dir>/film/<game_id>/<session>/fNNNNN.jpg`, each
overlay gzipped as `dNNNNN.html.gz`, and appends one line per frame (picture and overlay by
file name; an unchanged overlay names the last one stored) and per input to
`<data-dir>/film/<game_id>/film.jsonl`, adding `recv`. Rules:

- **Local only, on by default**, as the trace: `serve --no-film` turns it off (`/api/health`
  says `film: false`, the client records nothing, the route writes nothing).
- **Never in the way.** A capture runs in idle time after a frame is drawn, never two at
  once; one asked for while another is under way is dropped, not queued. When captures cost
  more than 12 ms on average the intervals double (up to eight times) and come back down when
  they are cheap. A failed post is dropped silently.
- **A size cap.** Each game's film may take 400 MB (`filmCap`); over it, the pictures of the
  oldest walking (`tick`) frames are removed until it is under nine tenths, a `thinned` line
  names them, and frames for screen changes are always kept.
- **No hidden state, no effect on the game,** as the trace: the film holds only what the page
  holds; typed text is never recorded; filming never changes a view, a save, a state hash or
  the order of actions. The §17.5 check covers `film.jsonl` and every stored overlay.

### 21.8 The filmstrip

`bin/ur session GAME_ID --film [--out DIR]` re-renders every recorded frame to PNG in a
headless browser at the recorded window size: the overlay laid out by the game's own
stylesheets and fonts, the recorded scroll offsets restored, over the frame's picture as the
canvas. Frames are named `NNNN-mmss-what.png` (index, real minutes and seconds since the
session began, what it follows). It writes `frames.json` (per frame: index, file, real and
game time, district, place and tile from the trace, the trace records since the frame before
as a caption, the texts on screen, window, scroll, focus, pointer, whether the picture was
thinned, what the capture cost; and the film's bytes and bytes per minute, and the §17.5
findings over it) and `index.html`, the **filmstrip**: thumbnails in time order with their
captions; a click opens a frame full size; left and right arrow keys step, Escape closes.
`--frame N` prints frame N: time, place and tile, window, scroll, focus, the status strip,
prompt, each panel's text, choices, notices, lessons, bubbles and the picture's file.

A session played before filming has no film. `--reconstruct --server URL` rebuilds one from
the trace: against a running server of the build that was played (the content digest must
match the save's), it starts a new game with the save's seed and name at the recorded window
size and replays the trace in headless Chromium — walks as arrow-key steps to each recorded
tile, keys, clicks on the control the trace names, choices, panels, resizes — pacing by the
recorded gaps. Each action the page sends is checked against the next recorded one and each
reply against the recorded reply; an action the page sends that differs is replaced by the
recorded one, one the operator's page did not send is not sent, and recorded actions the page
did not send are sent as recorded and the page reloaded from the game (re-sync), so the
reconstructed game ends at the save's state hash. It takes a frame after every
screen-changing moment, marks every frame `reconstructed: true` and lists each divergence
(an inferred input, a person not where the operator saw them, a position differing, a
control not found or off-screen, a re-sync) on the frame it affects, and `frames.json` ends
with the state hash comparison. Reconstructed frames show the build's real screens for the
same game state; they are not what the operator saw where the frame lists divergences.

## 22. Testing strategy

Tests live in `tests/back-to-ur/` (mirroring `src/back-to-ur/`) and run with vitest:
`npm test` runs the fast suite; `npm run test:slow` runs the slow suite (files named
`*.slow.test.ts`: the statistical heaven test of §22.1, the full-game
simulations, and every other test that plays a whole game, such as the text and tablet
checks over a played game). A fast test plays at most the first 400 actions of a game
(a whole game takes several seconds alone and many times that on a loaded machine); the
same check over a whole game, and `bin/ur simulate` run to an ending, go in the slow suite. The client's browser unit tests run in the fast suite through
Playwright (client spec §11).

| Area | Tests (each derived from a section above) |
|---|---|
| RNG | xoshiro128** reference outputs for the published test vector and for streams `heaven` and `weather/0` of seeds 0 and 1; SHA-256 matches Node's `crypto` on fixed inputs; `below` unbiased; stream keys independent (adding a key leaves others unchanged) |
| Calendar | day 0 = VIII/1/Si 10; day 20 = I/1/Si 11; day 68 = I/1/Si 12; tablet day mapping |
| Each system | the worked examples in §§8.1, 9.1, 11.3 exactly; drift clamp; haggle refusal formula; spoilage; weights detection; pledge work credit; household budget outcomes; every row of `legally_void`; evidence table; seizure table; penalties; standing deltas and bands; spread thresholds; literacy perception per sign; combat hit table; wound thresholds; flight capacity |
| Actions | every action type: one accepted case and each rejection code it lists |
| Determinism (property, `fast-check`) | random valid action sequences from a generator over the available actions: applying twice gives the same state hash; a rejected action leaves the hash unchanged; save → load → same hash |
| Conservation (property) | after every action the ledger sums to its initial total |
| Purity | the engine package imports nothing forbidden (§1) |
| Hidden-state leak | for 50 seeds × 300 bot actions, with sentinel strings planted in every hidden field (secrets, traits, rumour truth, job truth, climate, heaven, end day), the serialized view, events and content bundle pass the §17.5 check; the HTTP responses of a live test server pass the same check |
| Heaven indistinguishability | for 20 seeds, a game forced silent and the same game forced to each domain, under the same bot actions, give byte-identical views and events up to the first differing fortune outcome |
| Heaven statistics (slow) | §22.1 |
| Full game | `simulate` on seeds 1–5 reaches the ending with full coverage; seeds 1–20 never crash |
| Townspeople | §24.9 |
| Content | `check-content` passes on shipped content; deliberately broken fixtures (bad sign name, ragged map, dangling reference, bad weights sum) each produce the expected error |
| Server | routes, status codes, error bodies, static path traversal refused, `expect_seq`, restart reloads saves |

### 22.1 Statistical test of the heavens

A harness `heavens.trial(seed, heaven, measure)` runs the real fortune, dream and
detection functions over 75 days with a fixed exposure script (exposure switched on
and off in alternating blocks: 12 days for M1, 16 for M4, 8 and 24 for M5, 4-day
months for M6), using the same stream keys as a game. For each condition (silent and
each domain) it runs seeds 1–2000 and pools counts:

| Measure | Statistic | Silent and other domains | Its domain |
|---|---|---|---|
| M1 oath | F1+F2+F4 rate, exposed / unexposed | 0.85–1.18 | 1.75–2.30 |
| M2 Šamaš | false-weights detection rate (non-merchant counterparty) | 0.135–0.165 | 0.20–0.25 |
| M3 dreams | P(misfortune within 3 days ∣ bad dream) / P(… ∣ good dream) | 0.85–1.18 | 1.40–2.20 |
| M4 Enki | F1 rate, purified / unpurified | 0.85–1.18 | 0.33–0.48 |
| M5 personal god | F3 rate, recent offering / neglected | 0.85–1.18 | 1.90–2.75 |
| M6 family dead | F4+F5+F8 rate, unfed / fed | 0.85–1.18 | 1.75–2.30 |

It also checks that in every condition the pooled rate of each row not affected by
that condition is within ±10% of its base rate, and that F6, F7 and F9 are within
±10% of base everywhere. Seeds are fixed, so the test is deterministic; a failure is
a defect, not bad luck. In one game, by contrast, a player sees perhaps 20 dreams and
a handful of misfortunes: suggestive at best, as the overview requires.

## 23. Open questions for the operator

The operator's rulings on barley loans, death, standing bands, the epilogue, weather,
the six domains, the extra subcommands, validation ownership, the calendar
simplifications and the legal-climate probabilities are applied in the sections
above. What remains open:

1. **LH translations.** The fines for wrongful seizure (LH §114, "⅓ mina") and the
   agent multiples (§§100–107) rest on King's 1915 translation, which R1740 calls
   approximate. A modern translation (Roth) should confirm them.
2. **Domain areas.** Šamaš is given fraud and its discovery and Ningal dreams and
   divination; the reports anchor the gods at Ur but not these attributions, which
   are design choices.
3. **Deferred signs.** KIŠIB, ŠÁM, KAM, DI.KU₅ and NA₄ (and the identification of GÍN
   and ITI with their code points, world `signs.md`) wait for a cuneiformist. Until
   then they stay unlisted on tablets (§3.8) and no code point is guessed.
4. **Month names.** Which month-name series Ur used in 1740 is not settled (world
   `calendar.md`); the game shows Ur's Sumerian names as the world spec gives them.

## 24. Townspeople

The overview's pillar "Everyone is someone": the 167 townspeople of world
`townspeople.md` (content §3.20, spots §3.21) live in the city beside the 46
principals. Each has hours and a storyline of dated **beats**; the date chooses the
beat, the beat decides what he says and whether he is in the city, and a beat may
carry one **request** (a hook) the player can take or ignore.

### 24.1 The current beat

A beat's `from` and `until` are written dates; they become game days by §3's rule
(`dayOfContentDate`; `until` null is after the last day). The current beat of a
townsperson on day `d` is the one whose span holds `d` (the beats leave no gap,
§3.18 check 11). Before his first beat a townsperson is not yet in Ur: he is in no
district and has no lines (he comes later in the story). Beats after the current one
are never read for the view, events or the bundle.

### 24.2 Where a townsperson is

In this order, for (day, watch):

1. **Gone or dead.** A `death` or `flight` change of his, dated on or before the
   day, or an `at_end` with fate `leaves` (or `dead`) and a date on or before the day,
   or his last beat ended before the day: he is in no district, for good. At the dawn of that day the engine also marks him in
   state (`alive` false for a death, `fled` true for a departure), so every system
   agrees; nothing is announced.
2. **Away.** An `away` change whose span holds the day: in no district.
3. **Ill.** An `illness` change whose span holds the day (or the state's illness):
   at home.
4. **His hours** (§5.4): the first matching `schedule_overrides` entry, else
   `schedule[watch]`; `home` is his home as of that day (the latest `move` change
   with a new home, dated on or before the day, else the content home).
5. A **spot** puts him on its tile in its district's street; at night at his home
   spot he is indoors. A **place** follows §5.4 (inside, or waiting at the door).

A change with an `if` (§24.5) counts only when its hook's outcome matches. A change
whose `person` is someone else is never applied to that person (his own entry
carries what befalls him); it is only spoken of.

**Present** (§17.4 preconditions): a townsperson is present with the player when
he is in the player's district and either in the player's place, or (the player in
the street) at a spot or waiting at a door. The other systems' notion of who is
present to witness a deed or a tablet (§12.3, §9.2) stays the principals'
(simplification, §3.20).

### 24.3 Talk with a townsperson

`talk` (§17.4) with a townsperson:

- `greet`: the current beat's `says.greet` (or its `alt`, §3.20), in his own voice (the toll's demand for
  the king's tablet stays with the principals who check it).
- `news`: first, his reading of an event the player saw (#40, as for anyone); then
  the current beat's `says.news`, the first time he is asked in this beat; then, once
  each, what he has to tell of the people **tied** to him (`ties`) and of his
  **neighbours** (people whose home is a spot or house of the same district) who
  have died, left, gone away, married, fallen ill or had a child since the game began
  (a `death`, `flight`, `away`, `marriage`, `illness` or `birth` change already in
  effect): an engine line by kind ("Have you heard? Imgur-Sîn has gone to his fate;
  they buried him in the vault of his house.", "… has gone to Larsa; the house is
  shut.", "… is married to …", "… is sick and keeps to the house.", "… has a child."),
  the tied before the neighbours; then his `knows`, one item per question, spoken in
  his voice (§17.4.1); then the rumours and the fallbacks of
  §17.4 as for anyone. So a news question never comes back empty.
- `self` ("And you?", a topic every person answers, principals included): the
  current beat's `says.self`; a principal talks of himself (his `public.bio`), said in the
  first person: a bio that opens with what he is ("The sābītum who keeps…", "Coppersmith:",
  "Grandson of…") opens "I am …"; one that opens with what he does ("Keeps the cook-shop",
  "Has served your family") opens "I keep", "I have served"; one that opens "Once …" opens
  "I was once …"; and every verb of which he is the subject agrees ("I grind grain, fetch water
  and keep the storeroom"; "since I was a girl"), by the voicing rule of world/townspeople.md.
- `work`: his request, if the current beat has a hook the player has not answered
  (§24.5), said in his words with data `hook` and `request` (its kind); else the
  hooks of §17.4 (jobs, loans) and the fallback (someone else with work, or why
  none). A townsperson asks for a loan only through a `loan` hook.
- `ask_about`: his subjects (§17.4) are himself, then the people tied to him (met
  people first, at most four), then the places and customs as for anyone; each answered
  in his voice (§17.4.1). Asked of himself ("What you know") he tells his next `knows`
  item, spoken by the voicing rule (world `townspeople.md` "Knows, spoken"), then his
  `says.self`. Asked of a tied person he names the tie when it is a kin word ("My
  sister."), else says he knows him well, and adds what has befallen that person (the
  mention lines above). Asked again, "As I said: …".

After any talk with him in a beat, the beat's `situation` is **known** to the player
(it is the town's common knowledge of his life, written as the narrator's sentence) and
the view shows it (§24.6). Nothing a beat says reveals hidden state: no secret, no
future beat, no `at_end`, no truth of a claim; the world's lines are written so, and
`texts --check` (§3.19) holds them to it.

**Mentions after a change** need no text in the world: they are derived from `ties`
and homes, so the dead and the departed are spoken of by their kin and neighbours.

### 24.4 Storylines and the existing systems

- **Rumours.** A townsperson takes part in the rumours system as any person does
  (the world's rumours name him where he is their source).
- **Standing.** Requests done or refused change standing only as §24.5 states;
  talk alone never does.
- **Principals.** A principal's hours, jobs, lessons and errands are untouched by the
  townspeople; a townsperson's beat that names a principal's commission offers that
  commission only through the jobs system's own rules (`job` hooks, §24.5).
- **Money.** Every grain moves through the ledger (§8.6); a townsperson's savings
  are his household's (§3.20).

### 24.5 Requests (hooks)

Each written hook carries one **kind** (world `townspeople.md`, "Machine-readable forms":
the hook's `*Form:*` where the world writes one, else the converter's reading of its
words), mapped onto an existing system; a hook that fits none is `talk` (the person's
lines carry it and nothing else happens; the world says why in the form). A hook's
**window** is its beat. In `work` (above) the person asks; the player answers with
`answer_hook` (`hook`, `choice`: `take` or `refuse`) while the person is present, or
ignores it. A taken hook not done by the end of its window **lapses** at the next dawn
(with the exceptions of `shelter` and `vouch` surety below).

A taken request can also be **let go**: `answer_hook` with `choice: "drop"` (no presence
needed, no time passes) closes it at once as if its window had ended (§24.5.5: outcome
`not_taken`; a `deliver` gives back what the player still carries of it, a kept thing is
returned from the house; only those rules of the kind's lapse apply, nothing more), with
`hook_lapsed` `reason: "dropped"`. Refused `already_decided` for a request not taken or
already closed.

#### 24.5.1 The kinds

Fields not named are absent. "Paid from his savings" is always
`min(owed, his balance)` moved by the ledger (§8.6); where he has nothing left the reward
becomes +1 standing with his faction (ward if none). A **reward** is either
`reward_grains` (silver), `reward_goods` (`{good, qty}`, from the world's stock: bread,
fish, a jar), or a **favour** (§24.5.2); a hook may carry one silver or goods reward and
one favour. The converter gives a hook with neither a default (§24.5.3).

| Kind | Fields | Take: preconditions and what happens | Done |
|---|---|---|---|
| `loan` | `grains`, `target`? | his `work` line is a loan request (`request: "lend"`, `request_grains`); taken | the player lends `target` (else him) at least `grains` (`lend`, §9.2) in the window; he consents whatever his budget |
| `job` | `job` | in `work` he offers that commission (`offerJob`) when the jobs rules would; marked taken | the player accepts it |
| `trade` | `good`, `qty`, `direction` (`buys` \| `sells`), `grains`? | `sells`: the player pays `grains` (absent: the honest market price of §8.1 in the player's district at haggle 0, read when he takes it) and the goods are added, carried; `buys`: the player hands over `qty` he carries and is paid from his savings (refused `refused` if he cannot pay). Refused `not_enough_silver` / `not_enough_goods` | at once |
| `errand` | `target` (person) | taken | the player speaks (any `talk` topic, or the greeting `approach` says, §17.4.1) with `target` in the window; the reward is paid when the giver is next spoken with (`talk` or `approach`) |
| `find` | `target` | as `errand` | as `errand` |
| `witness` | `read`? | `read` needs literacy tier 2 (refused `cannot_read`); +1 standing with his faction | at once |
| `quarrel` | `venue` | taken | the player is where `venue` sits, in session, in the window; +1 ward |
| `report` | `faction` | +1 standing with `faction`, −1 with his own; `refuse` keeps silent and changes nothing | at once |
| `redeem` | `target` (the holder), `grains` | the player pays `grains` to `target` | at once |
| `rite` | `rite` \| `remedy` | taken | the player performs a rite (`rite`) on a day `rite` is held, or performs `remedy`, in the window |
| `give` | `grains` \| `good`+`qty`; `target`? (paid to another on his behalf); `as` (`gift` \| `alms` \| `bribe` \| `payment`) | the player must have it now (refused `not_enough_silver` / `not_enough_goods`); silver moves to `target` (else to him), barley to that account, other goods to the world. `alms`: +1 temple. `bribe`: a `bribe` deed (§12.2) whose victim is none, known to him | at once |
| `bring` | `good`, `qty`; `place`? | taken; if the player already carries `qty`, it is handed over at once | the player, carrying `qty` of the good, speaks with him (or, with `place`, is at that place, §24.5.4) in the window; the goods go to the world |
| `deliver` | `target` (person) \| `place` (place or spot); what: `good`+`qty` \| `grains` \| neither (a word or a letter) | the thing is put in the player's hands: goods added, carried (barley from his barley account; other goods from the world's stock); silver moved from his savings (as much of `grains` as he has) | the player, still carrying it, speaks with `target` or is at `place` (§24.5.4) in the window: the thing goes to `target`'s account (silver, barley) or the world (other goods). Lapsed: what the player still carries of it goes back to him; if less, −1 standing with his faction |
| `read` | `mode` (`aloud` \| `write`); `tier`; `service`? | `aloud`: needs literacy tier `tier` (refused `cannot_read`); `write`: with tier 5 the player writes it himself, else he pays the fee of `service` (default `service.scribe_letter`) to the world's wages (refused `not_enough_silver`) | at once |
| `hire` | `service` \| `grains`; `units` (default 1); `for` (`him` \| `you`); `by` (`him` \| `other`) | the player pays the service's price × `units` (or `grains`): to him when `by` is `him`, else to the world's wages. `for: you` and a carrier service (porter, donkey) adds a hire of `units` days as `hire` does (§6); a `rent_*` service adds a rental of a month at his home place | at once |
| `persuade` | `target` (person; absent: himself); `knows`? (codex, rumour or lesson ids) | taken (absent target: resolved at once) | the player speaks with `target` in the window; then a draw on stream `town/persuade/<hook>`: success with `clamp(4000 + 50 × standing with target's faction + 2000 if the player knows any of `knows`, 1000, 9000)` bp. Success: done. Failure: **failed** (outcome `not_taken`), `hook_lapsed` with `reason: "failed"` |
| `cite` | `knows` (ids: `rumour.*`, `codex.*`, `lesson.*`) | taken; if the player knows one of them, done at once | the player, knowing one of them, speaks with him in the window. **Knows**: a rumour he has heard (`rumours_heard`), a codex entry unlocked, a lesson fired |
| `shelter` | `good`+`qty` \| `target` (a person kept); `risk` (bp per dawn); `law`? | goods: the player must carry them; they move to his house store. A person: nothing moves | at the first dawn after the window, if never found and (goods) still in the house store: done, and the goods go back to him (the world). Each dawn in the window a draw on `town/shelter/<hook>/<day>` at `risk` bp finds it: **failed**, −2 ward (and −1 garrison when `law` is `law.lh_16`); goods not in the house store at a dawn: failed, −1 with his faction |
| `vouch` | `venue` \| `target` (the person spoken to) | taken | as `quarrel` (venue) or `errand` (target); +1 standing with his faction |
| `escort` | `place` (place or spot); `grains`? (what the player pays him for it) | the player pays `grains`, if any, to him | the player is at `place` (§24.5.4) in the window |
| `work` | `watches`; `grains`? (pay) | the player works for him `watches` watches now (time passes, `work` activity); refused `closed` if the watches would run past the night's start; paid `grains` from his savings | at once |
| `talk` | `reason` | not offered | — |

Every kind is answered only through `answer_hook` and the player's ordinary actions; no
other action is added. Refusal codes: those above, `not_here`, `unknown_target`,
`already_decided`.

#### 24.5.2 Favours

A **favour** is a named thing a townsperson will later do for the player, owed when a
request carrying one is done. Kinds:

| Favour | Label (view) | How it is used |
|---|---|---|
| `price` | "{Name} will see you get a better price." | the player's next `buy` in his home district costs a tenth less (rounded down; the market is paid the less) |
| `reading` | "{Name} will have a tablet read for you, free." | the player's next `ask_reading` costs nothing |
| `witness` | "{Name} will stand witness for you when you need it." | the next hearing at which the player names him as a witness (`appear`), he counts as knowing the matter when the player's side is true |
| `warning` | "{Name} will tell you what {he} hears." | called in: he tells the first rumour in the air (§12.3, by id) the player has not heard, as rumours are told; with none, the next item of his `knows` |
| `job` | "{Name} will put work your way." | called in: he names the first commission (by id) the jobs rules would offer that day and that is not yet offered (`offerJob`); with none, he says so and the favour stays |
| `door` | "{Name} will speak for you to {his} people." | called in: +2 standing with his faction (ward if none) |
| `goods` | "{Name} owes you {goods}." | called in: the goods (`favour_goods`) from the world's stock, carried |

A favour is **called in** by `talk` topic `work` with him when he has no open request:
he does it, in a `said` event whose data carry `favour` (its id). `price`, `reading` and
`witness` are used by the action that needs them, the first after it is owed. A used
favour is gone. Favours of the dead or departed are gone with them. Hidden: which rumour,
commission or knowledge a favour will yield is not shown before it is called in.

Every use of a favour is **seen**: an event `favour_used` (data `favour`, `person`,
`kind`, and for `price` `grains_off`) right before the event of the action it served:
`price` "{Name}'s word goes before you: a tenth comes off, {silver} less." (before
`bought`); `reading` "{Name} has it read for you, free." (before `reading_heard`);
`witness` "{Name} stands with you as witness, as {he} promised." (at the hearing, before
its verdict); the called-in kinds (`warning`, `job`, `door`, `goods`) are their `said`
line with `favour` in its data (above) and also emit `favour_used` ("{Name} keeps {his}
word to you.") after it. The client shows the
first three where they happen (the trade panel's line, the reading, the court tableau's
witnesses) and none of them is modal.

#### 24.5.3 Rewards, labels and goals

- **Defaults.** A hook with no reward or favour written gets, by the converter:
  `give`, `bring`, `deliver`, `hire` (for him), `escort`, `vouch`, `persuade`, `cite`,
  `shelter` → favour `door` from an awīlum, `warning` from anyone else; the other kinds
  keep their behaviour above (errand/find 6 grains). `trade`, `hire` for you, `redeem`
  and `talk` carry none.
- **Means.** `reward_grains` and silver `deliver`/`trade buys` never exceed his savings
  (§3.20: awīlum 1800, muškēnum 540, wardum 0); a wardum's rewards are favours or goods.
- **Label and goal.** Every hook carries `label` (a short imperative in the world's
  voice, at most 60 characters: "Bring her a jar of sesame oil") and `goal` (one or two
  sentences: what the player must do and, for `bring`/`give`, where the thing is sold).
  The converter writes them from the kind, the fields and the person's name and sex; a
  form may write its own. They contain no hidden state: no secret, no `at_end`, no later
  beat, no truth of a claim, no draw.
- **Spoken.** When he makes the request (§24.5.6) he says it in his own voice: the kinds
  with a fixed line (§24.5.1) say that line; the others say the label turned to him
  ("Tell him what you know" → "Will you tell me what you know?"), never "Will you do it?".
  A `cite` names what he wants to hear of: a rumour's own words ("They say the general has
  a list of everyone who sealed for Rim-Sin. Is it so? Will you tell me what you have
  heard?") or a codex entry's title ("Do you know anything of lost tablets?"); goods are
  named as §4 names them ("sandals", "2 flat breads"), never "1 sandals".

#### 24.5.4 Being at a place

A request that ends "at a place" (`bring` with `place`, `deliver` or `escort`) is done
after any accepted action at whose end the player is inside that place, or in the street
of its district (at its door: a shut or private house's door counts as reaching it); for
a spot, in the street of its district.

#### 24.5.5 Outcomes, branches and what is said of them

A hook's outcome is `taken` (done) or `not_taken` (refused, failed, ignored or lapsed).
Where the world writes two ways for a storyline ("if the player carries the confession,
…; if not, …"), the converter writes each as a change with `if` on that hook, and only
the matching change takes effect; where it writes one way, that way stands whatever the
player does. Lines written `"A" (or) "B"` follow the same outcome (§3.20 `says.alt`).
Two-way only.

After a request is done or failed, the people **tied** to the person (§24.3 mentions)
speak of it once, in `news`, after the changes they tell: "They say you {did it} for
{Name}." (done) or "They say {Name} asked something of you, and it came to nothing."
(failed); refused and lapsed requests are not spoken of.

Events: `said` with `hook` and `request` when asked; `hook_taken`, `hook_done`,
`hook_refused`, `hook_lapsed` (data: `hook`, `person`; `hook_lapsed` adds `reason`:
`"lapsed"`, `"failed"` or `"dropped"`; `hook_done` adds `favour` when a favour is now owed). A loan
request also carries `request_grains` and, when he asks for someone else,
`request_person`. A `job` hook is marked taken when he offers the commission (there is
nothing to answer: the offer is answered by `accept_job`).

**Conservation and replay.** Every grain and sila moves through the ledger; goods come
from or go to the world's stock or a person's barley account, never from nothing in the
audit's sense (§8.6). Every draw is on a named seeded stream (`town/persuade/<hook>`,
`town/shelter/<hook>/<day>`), so a game replays exactly.

**Which hook a branch follows** (#58 item 1, decided). A beat's `*Change:* if the
player …` and its `"A" (or) "B"` lines follow the beat's own hook when it has one, else
the latest hook before it in the same storyline. A beat with neither has no branch (the
converter rejects the form).

#### 24.5.6 Who is asked what, and how often (trust and pacing)

A man just off the boat is a stranger. The town treats him as one, and it does not mob
him.

**Trust (`needs`).** Some requests are only made of someone the person has reason to
trust. A hook with `needs` is not asked (not raised, and `work` passes over it to the
usual hooks of §17.4) until **one** of these holds:

1. **Known**: the player first spoke with him at least `days` game days before today
   (`days` ≥ 1: met on an earlier day; a game day is a week of the calendar, §5.1);
2. **Standing**: the player's standing with his faction (ward if none) is at band `band`
   or better (default `known`, §12.1);
3. **Owed**: the player has done a request of his before, or he owes the player a favour;
4. **Introduced**: the player has done a request for a person tied to him (his `ties`,
   or a person whose `ties` name him), or for a person named in `by`.

Defaults by kind (the converter writes them; a form may override with `needs none` or
its own clauses): `witness`, `quarrel`, `vouch`, `loan`, `redeem` and `persuade` need
`{days: 1}`; `shelter` needs `{days: 2}`; a `deliver` that puts silver in the player's
hands needs `{days: 1}`; `give` as a bribe needs `{days: 1}`; every other kind needs
nothing. `job` hooks follow the jobs rules and are never held back.

**A stranger's first words.** In the player's first talk with a person (his talk count is
one), a request is raised unasked ("And you?", on approach) only when its kind needs no
trust of the player: `trade`, `hire`, `give` (alms), `read`, `talk`, and the small errands
that put nothing of the player's at risk, `errand`, `find` and `bring`. Every other kind
waits for a later talk, or for `work`, so a stranger never asks the player to walk with
him, vouch, lend or shelter as his second sentence. Every request's cost is stated as a
number where it costs silver: a `hire` without `grains` costs its service's price for its
units (the view's `hook.grains` carries it), and an `escort` without `grains` costs the
walk only, never an unpriced fee.

**Raising (`raise`).** A request is raised (asked, the `said` event with `hook` and
`request`) only:

- when the player asks **"And you?"** (`self`; his own line first, then the request) or
  **about work** (`work`); or
- unprompted, after the player has spoken with him on **three** `talk` actions in all
  (across days): the request follows his reply to the third and later; or
- with `raise: "first"`, **on approach** (`approach`, no time passes; it becomes
  `here.person.says` and `here.person.hook`): sellers (`trade`, `hire` by him), beggars
  (`give` as alms) and people in visible trouble (a form's `asks first`). This is the
  only request a first meeting opens with.

Never otherwise, and never as the greeting of a first meeting unless `raise` is
`first`.

**At most three at once.** While the player has three requests **taken** and not yet
closed, no new request is raised (sellers on approach included): asked about work, a
person with one says "I would ask something of you, but you have promises
enough to keep. Come back when you are free of them." (no `hook` in its data). Letting a
request go (`drop`, §24.5) frees a place. Requests asked and not answered do not count. A
`job` hook neither counts nor is held back by this cap (the jobs rules govern commissions).

**What the player sees.** Nothing in the view says that a person has a request not yet
raised, or why one is held back (the rules above are mechanics; §3.19).

### 24.6 View and bundle

`district.people` (§17.2) lists **every** person present in the district this watch,
principals and townspeople, each `{"id", "name", "role", "title", "place" | null,
"at_door", "spot" | null, "x" | null, "y" | null, "looks" | null, "met", "situation" |
null, "activity"}`: `title` is the role words ("fisherman of Nanna"; a principal's
role word), `spot`, `x`, `y` the spot and its tile for a person at a spot, `looks`
the tokens of §3.20 (null for a principal, who is drawn from his role), `met` whether
the player has spoken with him, `situation` the current beat's situation once known
(§24.3), else null. `here.person` adds `hook`: the request he has made and the player
has not answered, `{"id", "kind", "grains" | null, "good" | null, "target" | null,
"label", "goal", "place" | null, "qty" | null, "favour" | null, "reward_grains" | null,
"reward_goods" | null}`, or null (`place`: the place or spot of a `bring`, `deliver` or
`escort`; `favour`: the favour kind it earns, if any; `reward_grains` and `reward_goods`
what he gives when it is done, §24.5.3, so a client can say what is offered in return). The kinds are an open set: a client shows any kind by its `label` and
`goal`.

`requests` (top level, optional) lists the requests the player has been asked and not
yet seen closed for a day: `{"id", "person", "kind", "label", "goal", "status": "asked" |
"taken" | "done" | "failed" | "lapsed" | "refused", "reason" | null, "words", "asked_day",
"until_day", "until_label", "place" | null, "target" | null, "good" | null, "qty" | null,
"grains" | null, "venue" | null, "remedy" | null, "favour" | null, "reward_grains" | null,
"reward_goods" | null}` (what its goal already says in words,
as data): `asked` is a request raised and not yet answered while its window lasts;
`reason` is the `hook_lapsed` reason (`lapsed`, `failed`, `dropped`) of a lapsed or failed
one; `words` his words when he asked (the `said` text without his name); `asked_day` the
game day he asked; `until_day` the last day of its window and `until_label` that day as
a written date ("22/X/Si 10", as `jobs[].deadline_label`). The open ones (asked, taken)
first, taken before asked; a closed one stays listed until the dawn after it closed. The data
fields beyond `label` and `goal` (`good`, `qty`, `grains`, `venue`, `remedy`, …) are part
of the view so that a client, or the bot, can act on a request without reading its goal
(#58 item 3, decided).
`favours` (top level, optional) lists the favours owed: `{"id", "person", "kind",
"label", "how"}`, `how` saying in words how it is called in or used ("Ask him about work
to call it in.", "Used by itself at your next purchase in the Quay.", "Name her as your
witness at a hearing.", "Used by itself the next time you have a tablet read."). The
bundle (§3.17) carries the townspeople's public fields and every spot.

`people_met` (top level) is what the player has learned of the people he has spoken
with, principals and townspeople, so a client keeps nothing of its own (#55): `{"id",
"name", "title", "first_day", "last": {"day", "watch", "district", "place" | null},
"said" | null, "situation" | null, "fate": "dead" | "departed" | null, "spoke_of":
[ids]}` for every
person spoken with (`talk`, or `approach` for `last`), in the order first met. `last` is
where and when the player last spoke with or went up to him (never where he is now);
`said` the last words he spoke to the player (a `said` event's quoted words, as
`here.person.says`); `situation` as `district.people[].situation` (the current beat's,
once known in this beat); `fate` only when someone has told the player of his death or
departure (a §24.3 mention, or a principal's death or flight told in news), else null
even if it has happened; `spoke_of` the people he has spoken of to the player (the
`about` of his `said` events), in order. The state keeps this in `town.people`.

**A principal's `title`** (#58 item 2, decided): his `title` from `people.json` when the
content has one ("courier and agent"), else his role word.
Never sent: beats other than the current situation once known, `says` lines except as
spoken (`said` events), `at_end`, secrets, `knows` except as told, ties, hours, voice,
evidence prose and household, a hook's designer `text`, `risk`, `law` and `knows`,
the labels of requests not yet asked, and what a favour will yield.

### 24.7 The ending

At the flight (§15.3) each townsperson's `at_end` and storyline decide where he is:
dead or gone if a death, a departure or an `at_end` date has come; otherwise in the
city (those whose fate is `stays`, among them the three men of the last duty rota of
Ningal and its witnesses, stay after the player too, but the game does not say so).
The epilogue (§15.4) adds one neutral line naming the townspeople the player met:
"Of the people you came to know, {names} were still in Ur when you left; {names} had
gone before you; {names} had died." (clauses with nobody are left out; at most eight
names each, the first met first). It never says what became of anyone after the
player left.

**Who may be asked to come north.** The flight (§15.3) offers, besides the household,
pledged and held people, the townspeople the player has **helped**: those who owe him
a favour still unused (§24.5.2), or for whom he has done at least two requests, or to
whom he is tied as kin by a marriage change of the storyline, in the city at the flight
(alive, not gone, not away) and met; at most **four**, the most requests done first,
then the earliest met. In `view.flight.candidates` a person's entry adds `why` (words:
"you did two things for him", "he owes you a favour") and, once asked, `answer` (his
words, as the `said` event gave them) and `coming` (bool). `flight_ask` asks one: he answers from his written `at_end` —
a `leaves` fate whose words take him north (north, upriver, Babylon, Nippur, Kisurra,
Larsa) comes (adds 5 capacity, as any companion); `stays` or another road declines, in
one engine line ("I cannot leave; my place is here." / "We go our own way, to {to}."),
never quoting his `at_end`. The answer is the same whenever he is asked. Principals met
but not of the household are not offered (§15.3).

### 24.8 Bounds and the operator's reading

- **Cost.** Locating a townsperson is one pass over his hours and his few changes; a
  view locates each of the ~213 people once. Building a view with every person in the
  city stays under 25 ms on the test machine (a test measures the mean of 50 views).
- **`bin/ur people`** (§2) prints the cast from content alone, so the operator can read
  the town without playing (it places people as a fresh game would, with no request
  answered, so a storyline with two ways shows the way it takes when the player does
  nothing). Each hook line shows its kind, its `label`, and where its thing or target
  is: for `bring`/`give` the places that sell the good in its window, for
  `deliver`/`escort`/`persuade`/`errand`/`find`/`vouch` the target's district and
  place at its first reachable watch in the window; every person, place, good or spot in
a hook line is printed by its name, never its id (#55), and each hook line adds its trust
and raising (`needs: met 1 day before` / `raised: on approach`). `bin/ur session` (§21.6) adds
  townspeople met, requests heard, taken, done, refused, failed and lapsed (by kind),
  and the favours held at the end.

### 24.9 Testing

- For every townsperson and every playable day: the engine says where he is at each
  watch and what he would say for `greet`, `news` and `self`, without error and never
  a bare no-content line.
- Nobody is present after his death or departure; everyone drawn is reachable on foot
  from a street (his place's door or his spot is reachable from an exit) on some watch
  of his first beat.
- The leak tests (§17.5, §22) plant sentinels in every beat after the current one, in
  `at_end`, in secrets, in hook texts, in the labels and goals of hooks not yet asked,
  in the changes of branches not reached, and in favours' hidden terms (`risk`,
  `knows`, `law`), and find none in views, events or the bundle.
- **Every hook, on the real content** (a table-driven test over all of them): a scripted
  player who has what it needs (silver, goods, literacy, knowledge; placed where the
  person is at a watch of the window) asks, takes and completes it within its window;
  a `talk` hook is listed with its reason. Each kind's refusal, failure and lapse paths;
  a branch changes the later lines and changes; a favour is called in and used.
- The principals' jobs, lessons, errands and the first-day thread work as before (the
  first-day tests and playtests pass unchanged in meaning).
- The bot (§20) talks with townspeople and takes requests; `simulate` reports the
  coverage items `townspeople` and `requests by kind`.
