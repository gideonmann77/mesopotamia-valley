# Validation results

## docs/engine/engine.validation.md — stage 2b part 3 run (2026-11-22)

Steps run by the engine agent (serve, play and screenshot steps belong to the integration stage and were not run here).

| Step | Command | Result |
|---|---|---|
| 1 | `bin/ur --help` | pass, exit 0 |
| 2 | `bin/ur check-content` | pass: `checked 20 files, 706 entities: 0 errors, 1 warnings` (silent lesson triggers, harmless) |
| 4 | `npx vitest run tests/back-to-ur/{engine,server,cli,content}` | pass: 46 files, 612 passed, 14 skipped |
| 5 | `npm run test:slow` | pass: 2 tests (heaven statistics, full games), about 47 s |
| simulate | `bin/ur simulate --seed 1` | pass: 72 days, flight, full coverage, exit 0 |
| repeat | `bin/ur simulate --seed 1 --repeat 3` | pass: hashes match, exit 0 |
| seeds | `bin/ur simulate --seeds 1-20 --json` | **fail**: exit 2; 19 of 20 full; seed 11 misses courts and oaths (issue #30) |
| save/replay | `bin/ur simulate --seed 1 --save-to /tmp/ur-val-b2p3` then `bin/ur replay <save>` | pass: `saved 7b35ee93a5366e22`, `replay ok 40b18dc6…43678` |

`npm run typecheck`: no errors outside `src/back-to-ur/web/`.

### Manual steps
None beyond the commands above.

### Validation improvements
- The seeds step could print one line per seed with the missing systems; today only `--json` shows them per seed.

### Additional scenarios
- A replay of a game created with a `setup` (screenshot games), from the CLI.

## docs/world/world.validation.md — integration stage, first half (2026-11-23)

| Step | Command / action | Result |
|---|---|---|
| 1 | `bin/ur check-content` | **pass**: exit 0, `checked 20 files, 706 entities: 0 errors, 1 warnings`. The only WARN is the list of silent lesson triggers (operator ruling); no barley-anchor warning. |
| 2 | `bin/ur check-content --json` | **pass**: every check has 0 errors; checked: references 682, unicode 75, maps 6, schedules 46, templates 16, jobs 26, coverage 73. |
| 3 | same JSON, `counts` | **pass** (after a gap was closed, see below): districts 6, places 55, people 46, months 20, signs 75, jobs 26, codex 144, laws 45, remedies 12, lessons 26. |
| 4 | `bin/ur serve --port 8742 --data-dir /tmp/ur-world` | **pass**: `listening on http://127.0.0.1:8742` |
| 5 | `bin/ur play --url … content --raw` | **pass**: no person carries traits, household, secrets or schedule; no jobs, rumours, reports or events; templates are `{id, kind, slots}` only (16); no remedy `domain`; no month `documented`; none of the five hidden codex ids; no codex text mentions the city being abandoned; signs carry only id, glyph, tier and order. |
| 6 | browser: the opening | **deferred** (browser step; belongs to the client stage) |
| 7 | browser: tablet viewer | **deferred** (browser) |
| 8 | browser: codex and person cards | **deferred** (browser). From the bundle: `codex.weighing_silver` has mark `attested` and source "R1740 (Hafford, Einwag & Otto 2023 pp. 178–179; MAAO 9)"; `codex.calendar_simplified` states days 1, 8, 15, 22, no intercalary month, the edict on 1/III/Si 8 and about twenty months. |
| 9 | reports sample | **partial** (the panel half is a browser step). The data half passes: R1740 (`reports/Ur 1740 law trade city life.md`, line 236) has "a shekel of about 8.4 g" and the matched ¼, ½, ⅔, 1 hematite set, as the codex entry says. |

## docs/engine/engine.validation.md — integration stage, first half (2026-11-23)

| Step | Command | Result |
|---|---|---|
| 1 | `bin/ur --help` | **pass**: exit 0; lists serve, simulate, screenshots, check-content, play and replay |
| 2 | `bin/ur check-content` | **pass**: 0 errors, 1 harmless WARN (silent triggers) |
| 3 | `bin/ur check-content --json` | **pass**: `checks.unicode` = `{"checked":75,"errors":0}` |
| 4 | `npm test` | **pass**: exit 0, 59 files, 835 tests passed, 0 skipped. No `skip`, `skipIf` or `todo` is left under `tests/back-to-ur`. |
| 5 | `npm run test:slow` | **pass**: exit 0, 2 files, 2 tests (heaven statistics, full games), about 38 s |
| 6 | `bin/ur simulate --seed 1` | **pass**: 72 days, ended by flight, every §20 system `[x]`; no heaven, end day or climate printed |
| 7 | `bin/ur simulate --seed 1 --repeat 3` | **pass**: "repeats: 3 runs, all hashes match" |
| 8 | `bin/ur simulate --seeds 1-20`, then `--reveal` | **pass** (after bot fixes, see below): exit 0, 20 endings with full coverage. Heavens: dreams_ningal 5, justice_shamash 4, oath_nanna 3, personal_god 3, family_dead 2, silent 2, sickness_enki 1. End days 68–75. |
| 9 | `bin/ur serve --port 8741 --data-dir /tmp/ur-validate` | **pass**: `listening on http://127.0.0.1:8741` |
| 10 | `play … new --seed 7`, then `act … talk show_pass` | **pass**: game `c3b02b53ed672212`, seq 0; 1/VIII/Si 10, dawn; toll station; 5,760 grains; tab_1 held. After the talk: the lesson event is spoken, `lesson.kings_tablet` is pending, the watch is still dawn, seq 1. |
| 11 | `play … audit`, `view --raw` | **pass**: `audit ok`; none of the hidden keys appear; standing is band words only (`unknown`) |
| 12 | `play … content` | **pass**: every count > 0; the scenario has name, names_allowed and names_allowed_meanings; no jobs, rumours, reports or events; templates `{id, kind, slots}` only; 0 spoilers |
| 13 | `act wait 1`, `act ack_lesson` | **pass**: `time_passed`, morning, seq 2; then nothing pending, seq 3 |
| 14 | three bad actions | **pass**: each exits 5, with `bad_params`, `unknown_action` and `stale` respectively; the view stays at seq 3, morning |
| 15 | `play … list` | **pass**: GID listed with phase `play` and its day label |
| 16 | restart the server, `view GID` | **pass**: seq 3, morning |
| 17 | `bin/ur replay /tmp/ur-validate/saves/GID.json` | **pass**: `replay ok c207b0ed…cd390` |
| 18 | `simulate --seed 3 --save-to /tmp/ur-validate`, then list, view, audit | **pass**: `saved dfaa391d1f23e1aa`, listed as `ended` without a restart. The epilogue is 13 neutral count lines plus the coda; `audit ok`; no heaven or truth words. The simulate hash (fe0da06b…) equals `replay ok fe0da06b…`. |
| 19 | `bin/ur screenshots --out /tmp/ur-shots` | **fail**: exit 4, 35 of 37 ok. `29-rite-b` (`__name is not defined`) was fixed in `cli/screenshots.ts`; the re-run of the rite pair gives 2 of 2 ok, identical pixels, heavens differ. `27-combat` is still failing: `web/shots.json` attacks Sîn-rēmēni at the toll station, but he is at the boat landing at dawn. web/ is out of scope for this change, so issue #31 was filed with the exact fix. |

Log spot-check: `/tmp/ur-validate/logs/ur.log` contains no heaven ids.

### Manual steps
- Debug-only `tsx` scripts in `/tmp/ur/dbg/` traced the bot's choices for seeds 3, 10, 11 and 12. They were not used to pass any step. Each finding was fixed in `src/back-to-ur/engine/bot.ts`, and steps 6–8 were re-run with the shipped commands.

### Gaps found and closed
- **World step 3:** the `--json` output had no per-kind counts, so the comparison could not be made from "the same JSON". Engine §3.18 now has `counts`, implemented in `content/check.ts` and `cli/check-content.ts`. Tested red then green in `tests/back-to-ur/cli/cli.test.ts`.
- **Engine step 8:** making refused attempts accepted (§16, #13) and the other changes in this stage shifted the bot's games, and seeds 3, 10, 11 and 12 lost one system each. Bot fixes:
  - treat a refused attempt as the rejection it stands for;
  - keep one tin until a loan has been pledged, and take it back from the house;
  - seek a pledged loan for at most six days;
  - have each carried tablet read by the school's scribe;
  - break one non-royal envelope so an inner date is heard;
  - start the move on the eve of a hearing one watch per hop before evening;
  - if no study has happened by day 10, rank the first study early.
- **Engine step 19:** the `__name` crash in the pixel comparison was fixed (above).
- **Wording in the validation docs:**
  - world step 5 and engine step 12 still said "no tablet templates" in the bundle; they now say templates appear only as `{id, kind, slots}` (#25.5);
  - engine step 12 now lists the name meanings (#2).

### Still open
- World steps 6–9 (browser) and engine step 19's `27-combat` (#31): the client stage.

### Validation improvements
- World step 3 can now read `counts` directly. A `--counts` table in the text output would make it a one-glance check.
- Engine step 8 could print, after twenty seeds, a single line naming each seed and the systems it missed.

### Additional scenarios
- A determinism scenario across a refused attempt: save a game whose first `enter` of a closed house was a refused attempt, then replay it.
- A scenario for the `sign` on door bundles: every place with a door has a non-null sign, and every place without one has null.

### Process improvements
- The bot is sensitive to trajectory: any rule change can move a seed's coverage. A slow test that asserts full coverage over seeds 1–20 (not only the current full-game sample) would catch this when the change is made.

## docs/client/client.validation.md — integration stage, second half (2026-11-23)

Run from scratch: `rm -rf var/shots var/playtest`, `npm run build:web`, then the steps.
Final runs: screenshots 1 clean run after the last code change (about 12 runs during the
work); playtests 1 clean run of all 8 scripts after the last change (each script needed
3–15 runs while its defects were found and fixed).

| Step | Result | Note |
|---|---|---|
| 1 `npm test` | PASS | 63 files, 869 tests, none skipped. (The "Playwright browser tests" named in the step are not in `npm test`; browser play is `bin/ur playtest`, see Validation improvements.) |
| 2 `bin/ur screenshots --out var/shots` | PASS | exit 0; 36 PNGs, report.json, index.html, data/ |
| 3 report.json | PASS | ok true, 37 entries; all failed_actions 0, console_errors 0, overflow []; fonts_loaded true for every PNG, null for game-only 26b (step reworded, see below); 29-rite-b identical true, heavens_differ true |
| 4–11 visual judgment | PARTIAL | Reviewed 03, 10, 12, 33 this run, and the playtest PNGs. 12 reads slate blue-grey with amber pools rather than deep blue (#35). Step 11 (fresh reviewer) NOT RUN |
| C (scripted) `bin/ur playtest --out var/playtest` | PASS | exit 0, 8/8 scripts PASS |
| 12 title, no console errors | PASS | first-minutes / keyboard-only: no console errors or refused requests |
| 13 New game by keyboard, names with badges, opening | PASS | keyboard-only (2 Tabs to New game, after the hidden-chrome fix); the 60 s handover was not timed by hand |
| 14 walk to the inspector, E | PASS | first-minutes, keyboard-only |
| 15 the king's tablet; toll | PASS | first-minutes: tablet viewer, "You cannot read this yet", lesson bubble, commission says "Give Ipiq-Marduk ⅙ shekel 6 grains of silver", paid through "Give what he asks", silver 5760 → 5724 |
| 16 bread and beer | PASS | first-minutes, world-evidence (Bēltāni speaks the lesson) |
| 17 first sale | PASS | first-minutes (silver rises; Sîn-rēmēni speaks the lesson). Stopwatch not used |
| 18 breach and old quarter | PASS (scripted part) | first-minutes walks to the rampart and the old quarter; ambient judgment from the PNGs only |
| 19 click a distant tile / a person | NOT RUN | no script uses `click_tile` yet |
| 20 reading after learning | PASS | reading-and-commissions |
| 21 a commission, lawfully | PARTIAL | accept + investigate (dossier) scripted; Demand to the debtor not played |
| 22 a commission, unlawfully | NOT RUN | |
| 23 oath at the gate | PASS (scripted part) | law-and-fighting: Swear held away from the court with a hint; sworn at the Dublamah. The 3 s hold and the false-oath game (26b) not timed by hand |
| 24 a fight, keyboard | PASS (scripted part) | law-and-fighting: Strike by Tab+Enter |
| 25 sleep and month change | PASS | time-and-home: dream, day 1 of month ix, weather line |
| 26 codex | PASS | reading-and-commissions, world-evidence |
| 27 rites the same | PARTIAL | law-and-fighting performs one offering; the two-tab comparison is covered by step 3's identical pixels |
| 28 simulate --save-to and the epilogue | PASS | access-and-ending: 10 pages, "What the record says", no heaven named |
| 29 carry panel | NOT RUN | |
| 30 keyboard only | PASS | keyboard-only (steps 13–15 and the toll, `?` card, Escape) |
| 31 360 px | PASS | access-and-ending: no overflow on street, map, codex |
| 32 reduced motion and 150 % text | NOT RUN | |
| 33 accessibility tree | NOT RUN | |
| 34 server loss | NOT RUN | |
| 35 reload | PASS | access-and-ending |

**Client validation does not pass:** steps 11, 19, 22, 29, 32–34 were not run, and 21, 27
and parts of 4–10 are partial.

## docs/world/world.validation.md steps 6–9 (2026-11-23)

| Step | Result | Note |
|---|---|---|
| 6 the opening reads right | PASS | `bin/ur playtest world-evidence` (default name): each lesson's bubble names Ipiq-Marduk, Ipiq-Marduk, Bēltāni, Sîn-rēmēni; silver 5724 before the purchase |
| 7 tablets render from the templates | FAIL | the viewer says "You cannot read this yet"; the view sends no translit for the envelope line after it is read aloud (#32) |
| 8 evidence on panels | PARTIAL | codex entry with badge and source line; calendar states 1, 8, 15, 22. Person card and Hendursag place info not checked |
| 9 sample agrees with the reports | NOT RUN | |

## docs/engine/engine.validation.md step 19 (2026-11-23)

PASS: `bin/ur screenshots --out /tmp/ur-shots` exit 0; one PNG per captured entry; ok true;
rite pair identical true and heavens_differ true.

### Manual steps

None for the scripted steps: every command above ships with `src/` (`bin/ur playtest`
is new in this change for exactly this reason). The unscripted steps listed NOT RUN
were not done by hand.

### Gaps found and closed

- Live play needed a browser driven by hand → `bin/ur playtest` with 8 scripts.
- Hash-only navigation to a kept game did nothing → the client reloads on `hashchange`.
- report.json could not satisfy step 3 for a game-only entry → `fonts_loaded` null there (engine §2.1, step 3 reworded).
- Refused actions showed only "409" in the browser console → playtest records method, body and the engine's message.

### Validation improvements

- Step 1 names "Playwright browser tests" inside `npm test`; they are `bin/ur playtest`. Reword step 1 or point it to section C's script run.
- Add scripts for 19 (`click_tile`), 21 Demand, 22, 29, 32, 34 (stop and restart a server from the script).

### Additional scenarios

- A lend → time passes → collect script once a borrower exists (#33).
- A playtest that checks every place in every district can be entered (the reachability test checks walking only).

### Process improvements

- Run `bin/ur playtest` before screenshots: it found 20+ defects that 36 passing screenshots did not show.

## Run of record: world, engine and client workflows from scratch (2026-11-23, client spec editor)

Order: world, engine, client, with visual steps last. Build: working tree on `game/first-playable`
(not committed). Each workflow was run in full once from scratch, and the browser and screenshot
steps were run again after the last fixes. The runs that count are listed under each step.

### docs/world/world.validation.md — 1 full run

| Step | Result | Note |
|---|---|---|
| 1 | PASS | `bin/ur check-content` exit 0, `checked 21 files, 823 entities: 0 errors, 1 warnings`. The one WARN is engine triggers with no lesson (silent by ruling). |
| 2 | PASS | `--json`: every check has 0 errors. references 682, unicode 75, maps 6, schedules 46, templates 16, jobs 26, coverage 73. |
| 3 | PASS | 6 districts, 55 places, 46 people, 20 months, 75 signs, 26 jobs, 144 codex, 45 laws, 12 remedies, 26 lessons. |
| 4 | PASS | `listening on http://127.0.0.1:8742`. |
| 5 | PASS | The bundle carries no traits, household, secrets, schedule, domain or documented. No jobs, rumours, reports or events. No hidden codex ids. Signs are `{glyph,id,order,tier}` only. "abandon" occurs only in a law citation about a soldier's abandoned holding. Templates are `{id,kind,loan_type,slots}`: engine §4 lists `loan_type`, so the step's wording was corrected to match (operator-delegated edit). |
| 6 | PASS | Played by `world-evidence` and `first-minutes` (`bin/ur playtest`, final run: PASS). |
| 7 | PASS | Played by `learning-signs` (PASS): KIŠIB and the other unlisted words drawn as wedge groups; ÌR "a sign you cannot read"; "You learn the sign arad"; KIŠIB in the transliteration only. Defect still visible: the transliteration shows the English slot value "a royal official" (#37, comment). |
| 8 | PASS | Played by `world-evidence` (PASS): one badge and a source line on each entry; Ipiq-Marduk invented; the chapel attested. |
| 9 | PASS | `codex.weighing_silver` (attested, R1740): R1740 line 236 has the shekel of about 8.4 g, the ¼ ½ ⅔ 1 set within half a percent, and scales good to about 5 %. `place.hendursag_chapel` (attested, R1740/R1738): R1740 line 204 and R1738 line 94. `codex.calendar_simplified` is marked invented, so it needs no report check. Server stopped. |

### docs/engine/engine.validation.md — 1 full run

| Step | Result | Note |
|---|---|---|
| 1 | PASS | `--help` lists serve, check-content, play, simulate, screenshots, playtest and replay. |
| 2–3 | PASS | As world 1–2; unicode `{checked: 75, errors: 0}`. |
| 4 | PASS | `npm test`: 72 files, 918 tests passed, none skipped (final run, after the last change). |
| 5 | PASS | `npm run test:slow`: 2 files, 2 tests passed. |
| 6 | PASS | seed 1: 72 days, flight, hash `61cb0ab0…`. All 34 coverage rows `[x]`. No heaven or end day printed. |
| 7 | PASS | 3 runs, all hashes match, the same as step 6. |
| 8 | PASS | 20 seeds, all end by flight with full coverage (no `[ ]`). `--reveal` heavens include `silent` (×2) and 6 domains. End days 68–75. |
| 9–10 | PASS | Game `1f4b7487bd790438`, seq 0, 1/VIII/Si 10 dawn, at the toll station, 5760 grains, tab_1. `show_pass` gives the lesson, `lessons_pending` holds `lesson.kings_tablet`, seq 1, dawn. |
| 11 | PASS | `audit ok`. No hidden keys in the raw view. Standing is band words only. |
| 12 | PASS | Counts all > 0; the scenario shows only name, names_allowed and meanings; no spoiler codex (139 of 144 sent). The template wording was corrected to `loan_type` (same as world 5). |
| 13 | PASS | `wait` gives seq 2, morning. `ack_lesson` gives seq 3; nothing pending. |
| 14 | PASS | Exits 5/5/5: `bad_params`, `unknown_action`, `stale`. The view is still seq 3, morning. |
| 15–16 | PASS | Listed with phase play. After a restart, seq 3, morning. |
| 17 | PASS | `replay ok c207b0ed…`. |
| 18 | PASS | `saved 1f618cd0925dc83d`, listed `ended`. Epilogue: neutral counts, then the coda "What the record says". `audit ok`. No heaven names in `logs/ur.log` (grep count 0). This run found "you paid 216 grains in fines", now written in shekel words like the other epilogue sums (`flight_words.test.ts`). |
| 19 | PASS | `bin/ur screenshots --out /tmp/ur-shots`: exit 0, 36 PNGs plus report.json, index.html and data/. `ok` true, `failed_actions` 0 everywhere. 29-rite-b is `identical: true` with `heavens_differ: true`. |

### docs/client/client.validation.md — 1 full run; the screenshot and playtest steps were re-run

| Step | Result | Note |
|---|---|---|
| 1 | PASS | 918 tests passed, none skipped. |
| 2 | PASS (2nd run) | 1st run: exit 0 with 36 PNGs, but `overflow` listed text inside the tablet's inner scroll box as off screen for 20 and 35 (a probe false positive: the outer panel scroll box is in the window). The probe was fixed in `cli/screenshots.ts`. 2nd run (`rm -rf var/shots` first): exit 0, 36 PNGs, report.json, index.html, data/. |
| 3 | PASS | `ok` true, 37 entries. failed_actions, console_errors, overflow and missing are all empty. game_id on all but 01. No PNG only for 26b. 29 is `identical: true`, `heavens_differ: true`. |
| C–F scripted | PASS (3rd full run) | `bin/ur playtest --out var/playtest`: 22 of 22 PASS, exit 0. 1st full run: 22/22. 2nd: 21/22; `first-minutes` step 76 `walk_to` failed with "player at 0,11" after a held key carried the player past the tile while `simulate --seeds 1-20` loaded the machine. `walk_to` now plans again from where the player stands after an overshoot, and `src/README.md` asks for an idle machine. 3rd run (idle): 22/22. |
| 12–18 | PASS | `first-minutes` (49 s, under the 300 s `max_ms`), `opening` (hand-over within 60 s, only the inspector's prompt lit), `keyboard-only`. Judged from the PNGs: see the first-time review below for the wording fixed. |
| 19 | PASS | `click-to-walk`: a street tile across the quarter, walked round the walls; a click on a person opens the dialogue. |
| 20–21, 26 | PASS | `reading-and-commissions`, `learning-signs`. |
| 22 | PASS | `unlawful-commission`: seizure, accusation and summons in plain words, then hearing and verdict. |
| 23 | PASS | `law-and-fighting`. The oath's words arrive 2833 ms after the Swear click returns (click 451 ms), so the hold is about 3.3 s. False statement (26b): 2878 ms + 341 ms. Same scene and pose. |
| 24 | PASS | `fight`, `law-and-fighting`: keyboard only, stance offered only while the fight is ongoing. |
| 25 | PASS | `time-and-home`, `needs-and-sleep`. |
| 27 | PASS | `rites`; PNGs 28/29 are pixel-identical. |
| 28–29 | PASS | `access-and-ending`, `endings`: carry panel by keyboard, the epilogue paged, the record. The death ending now shows "Your wound has killed you." |
| 30 | PASS | `keyboard-only`. |
| 31 | PASS | `narrow` at 360×740: tap-to-walk and tap-to-speak; dialogue, trade, tablet, map and codex as full sheets with Close; no horizontal scroll. |
| 32 | PASS | `motion-and-text`. 66 % of canvas pixels change over 1.2 s normally, 0.20 % (people changing place) with Reduce motion, under the 2 % tolerance. At 150 % nothing is cut off in the street, a dialogue or the ledger. Kept across a reload. |
| 33 | PASS | `accessibility`: the canvas is `img` "The Old Quarter, morning, …"; each panel is a named dialog; Nearby lists buttons; Tab order reaches "Go on your way" after 8 presses; needs are a group. |
| 34 | PASS | `server-loss`: walking goes on, the banner shows, actions wait ("the scribe will be back when it returns"), and the interaction works once the server is back. |
| 35 | PASS | `reload`: play, a fight, an oath ordered, the flight carry panel and the ended record each resume; Continue on the title opens the game. |
| 4 Palette | PASS, weak | 08, 12 and 19 share the earth family. Night (12) is slate blue-grey with amber lamp pools: not black, but not the deep blue §2.6 asks for. |
| 5 Variation | PARTIAL | At 200 % (crop of 08): wall faces differ only by faint streaks, and roof slabs show a visible seam grid. Fields (11): plots differ in furrow direction, edges irregular: yes. |
| 6 Seasons | PASS, weak | 11, 14 and 17 sort at once. 15-flood shows grey-green flood water with ripples over the low plots and a brimming canal (judged at full size; at thumbnail size the flooded plots read as green crops). 16-harvest is the same month (ii) and also shows flooded plots beside the threshing floor, so 15 and 16 differ by what is in frame (water against threshing), not by season. |
| 7 Wall and skyline | PASS, weak | 02 and 07: broken pale faces; people working in the breach in 07. 10: the ziggurat is **not in frame**. The court is a flat brick field and only the label "The Terrace of the Etemenniguru" points to it. No focal mass to judge. |
| 8 People | PASS | 08 and 33: woman in a long robe, man in a fringed shawl, child, porter with a load; told apart by shape. |
| 9 Tablet | PASS | 04 (via `first-minutes`) shows "You cannot read this yet" only. 20 shows a gloss card with sign, reading and meaning. 21 shows seal impressions and a broken corner ("damaged"). Defect still visible in 20: "1 GÍN GÍN KÙ.BABBAR" (#37). |
| 10 Badges | PASS | 03, 25 and 32 carry badges; the three shapes differ in greyscale (contrast test). |
| 11 Learnable | NOT RUN | It needs a fresh reviewer with no context. This agent was told not to spawn subagents, so the step stays open for the operator. |
| Recorded weaknesses (not passed) | — | **18-festival:** the dressing is a crowd, one standard, a garland over the gate and two lamps; no banners, offerings heap or musicians. **Need marks** (top strip): five small pictograms with pips; nothing says which is food, drink, rest, warmth or shelter until one is opened. **Place card** (13): Sleep, Rest, Repair and Hire sit in one "Here you can" box with Rent at the same weight below; "Rent a store" shows in your own father's house; the backdrop is daylight at evening. **Epilogue and coda** (32): a plain text page under one backdrop, the same frame for all 9 pages, the coda distinguished only by a small caps heading. |

### First-time-player review of the first 20 minutes (from the `first-minutes`, `world-evidence` and `learning-signs` PNGs)

Fixed in the world of the game (test-first):
- The trade line "You sell 1 Tin for 684 grains." now reads "You sell 1 mina of tin for 3⅘ shekels 17 grains of silver." `goodWords` in `engine/systems/common.ts`, tested in `flight_words.test.ts`.
- Spoilage "Some of your a bowl of beer has spoiled" now reads "Some of your bowl of beer has spoiled". The refusals "you have no …" drop the article too.
- The epilogue counted the 22 signs the scenario starts with as "learned". It now counts only the signs learned in the city ("learned no signs"). Bought, sold and fines sums are in shekel words.
- The commission card for an errand (Weigh silver) showed Investigate (Visit the debtor…), Press the claim and Report back, all of which the engine refuses for an errand. An errand's card now shows its To do and "This is done by doing it" (`cardSections`, offers.test).
- The interaction prompt ran off the right edge ("Go to The Bro…"). It is now kept 8 px inside the window (`keepInside`).
- A click on a person standing on a place's letter tile opened the place card, not the person. A click now picks the person first (`pickTarget`).
- The death scene showed no words. It now shows the engine's line ("Your wound has killed you.").

Filed, not fixable in `src/` (world content): #38, plus comments. The player reads designer notes as written: "A beggar … blesses or curses the player.", "Month unknown in Si 10: …", "Today is Offerings at the new moon to Nanna (household and temple).", and the errand claim "Pays the toll: puts silver on the scale …" quoted as Ipiq-Marduk's words. #37 (comment): "a royal official" in the transliteration.

### Manual steps

None in the runs of record. Pre-existing scaffolding: the generators that wrote the shipped playtest JSON (`/tmp/ptgen`, not shipped); only the JSON ships. Ad-hoc checks during the run, such as `python3` reading `report.json` and `grep` of the bundle, were inspection of output the step asks to read, not setup.

### Validation improvements suggested

- Client step 6: 15-flood and 16-harvest are both month ii, so both show flood and harvest. Judge 15 at full size, or move one of them to a different month in §12.
- Client step 11 cannot be run by an agent told not to spawn others. Name it an operator step, or ship a `bin/ur review` prompt pack.
- A step in the world workflow for event and notice wording (no "the player", no research notes) would have caught #38.

## Run of record: client workflow from scratch after the text, tablet and art pass (2026-11-23, client spec editor, #37–#39)

Preconditions met: `var/shots/` and `var/playtest/` deleted first; port 8740 free; idle machine for the playtest run. `docs/client/client.validation.md` step 2/3 counts were updated to 39 PNGs / 40 entries, because §12 gained `37-codex-entry`, `38-place-card-evening` and `39-gipar-court` in this pass.

| Step | Result | Note |
|---|---|---|
| 1 | PASS | `npm test`: 74 files, 947 tests, none skipped. The Playwright browser tests are `bin/ur playtest` (section C), not `npm test`; see the earlier improvement note. Font coverage is included. |
| 2 | PASS | `bin/ur screenshots --out var/shots`: exit 0, "40 of 40 shots ok", 39 PNGs, report.json, index.html, data/. |
| 3 | PASS | `ok` true, 40 entries; failed_actions, console_errors, overflow and missing all empty; game_id on all but 01; no PNG only for 26b; 29 `identical: true`, `heavens_differ: true`. |
| C–F scripted | PASS | `bin/ur playtest --out var/playtest`: 22/22 PASS, exit 0 (first-minutes 48 s). The first full run of this pass was 19/22. Three scripts still quoted text that the text pass had rewritten: the lesson reminder "Silver is weighed against stone weights", the remedy "Dropping oil" (now "Oil on water"), and "You learn the sign arad". The lesson now teaches two signs, and the live region then holds the last one. The scripts were updated to the new words, and the run that counts was from scratch. |
| 12–19 | PASS | `first-minutes`, `opening`, `keyboard-only`, `click-to-walk`. |
| 20–27 | PASS | `reading-and-commissions`, `learning-signs`, `unlawful-commission`, `law-and-fighting`, `fight`, `time-and-home`, `needs-and-sleep`, `rites`. In the shots: 20 reads "1 GÍN KÙ.BABBAR / 1 shekel of silver", and 23 shows the offer as Ipiq-Marduk's own speech. |
| 28 | PASS | `bin/ur simulate --seed 1740 --save-to var/shots/data`: exit 0, `saved f1aa7bdbdf0ee841`. Its epilogue (read through `bin/ur play view`) is past-tense counts. It has no "silent", "real", "sound", "void" or "false" and no judgment words. `endings` and `access-and-ending` page it in the browser. |
| 29–35 | PASS | `endings`, `access-and-ending`, `narrow`, `motion-and-text`, `accessibility`, `server-loss`, `reload`. |
| 4 Palette | PASS | 08, 12 and 19 share the earth family. Night (12) is now moonlit blue with amber lamp pools, and roofs and streets stay apart. §2.6 night was changed from `night` multiply 50 % to `moon` multiply 45 % with `moon` color 90 %. |
| 5 Variation | PASS | 08 at full size: no roof seam grid (the cap fill is now stroked 1.4 px in its own tone). Each wall-face tile takes its own wash and, on 60 % of tiles, a plaster patch, so neighbouring faces differ. Fields (11): irregular edges and varied furrows. |
| 6 Seasons | PASS | 11 ploughing, 14 rain and mud, 15 (month i, day 21) flood water over the plots and a brimming canal, 16 (month ii) a gold harvest and threshing, 17 dust and glare. 15 and 16 are now different months, and the field stage follows the month tags. |
| 7 Wall and skyline | PASS, weak | 02 and 07 show broken pale faces, and in 07 people work the breach. 10 now stands on the ziggurat terrace at evening: the dark stepped mass, its stair and its plain top fill the upper half of the frame, with no blue. It reads as a building, but the low evening sun on the stage faces is barely visible under the rain grade. |
| 8 People | PASS | 08 and 33: a woman in a long robe, a man in a shawl, a child and a porter. |
| 9 Tablet | PASS | 04 shows "You cannot read this yet" only. 20 has a gloss card, no doubled unit and no English in the transliteration. 21 shows seal impressions and a broken corner. |
| 10 Badges | PASS | 03, 25, 32 and 37 have badges; the legend is in 25 and 37. |
| 11 Learnable | NOT RUN | It needs a fresh reviewer. This agent was told not to spawn subagents, so the step is pending independent review by the operator. |
| §13 1–19 | yes, with notes | 1 yes. 2 yes, with a note on 32: the source line under the record text sits at the scroll edge, cut off until scrolled. 3–5 yes. 6–9 yes. 10 yes, weak in 12 and 14, where the prompt label sits over the player's head. 11 yes. 12 yes. 13–18 yes. 19 yes. The new shots: 37 has an open entry with its badge, body and source; 38 shows the Reed Boat at evening under a dusk picture with no Rent; 39 shows the C7 brick paving, stela bases, bench and Hammurabi's stela. |

### Manual steps

None in the run of record. The inspection commands (`python3` reading report.json, and `bin/ur play view` for the epilogue words) read output that a step asks for. During diagnosis only, `bin/ur serve --port 8799` and a tsx script printed the C7 grid; neither is needed by any step.

### Gaps found and closed

- The C7 furniture (stela bases, Hammurabi's stela) was never drawn, because the court is shared ground with no region (#41, fixed and closed).
- Playtest scripts pin exact world wording, so a text pass breaks them. They were updated here (see Validation improvements).

### Validation improvements

- `bin/ur texts --json` could feed playtests: a script could name a text by its source id (`lesson.weigh_silver.reminder`) instead of quoting it.
- Steps 2 and 3 hard-code PNG and entry counts that duplicate §12. They could say "every entry of §12" and leave the count to the manifest.
- Step 1 still names "Playwright browser tests" inside `npm test`.

### Additional scenarios

- A night check that samples the mean hue of `12-night-lamps` (blue above red) would catch a slate-grey night automatically.

## Client step 11: independent review (2026-11-23, recorded by the client spec editor)

The operator had a reviewer who had never seen the game or the docs look at only `01-title`, `02-arrival-quay-dawn` and `03-toll-inspector`. The reviewer was asked "What do you do next?", and was then shown `05-first-purchase` alone and asked how to buy the bread. Those captures came from the text, tablet and art pass. **PASS.** The reviewer said what to do: start a new game, go to the man on the quay and speak to him, show him the tablet he asks for, then pick the quantity and accept the weighed price.

The reviewer could not make out the following. Each became an item of the newcomer-clarity pass (plans/first-playable/README.md, last summary):

- **Money and measures.** Silver is held in shekels, but prices are in grains and goods in sila and gur, and nothing relates them.
- **The player.** It was not clear which figure is the player. The prompt label sat over his head.
- **Need marks.** Their pips had no explanation. The third icon was unreadable, and the low state was only a red underline.
- **Corner buttons.** The five had no labels.
- **Evidence marks.** "invented / inferred / attested" was never explained and read like a developer's note.
- **Source line.** The trade panel's source line was a designer note: "goods.md: invented estimate (from barley at 0.66/gur plus baking)".
- **Trade panel.**
  - Salt was highlighted while Flat bread was shown.
  - Two loaves sat in the pan for a purchase of one.
  - The tilt of the scale was not explained, and nor was "Check the weights".
  - "Carrying 2½ of 5 loads" did not say what was carried.
- **Dialogue.**
  - The prompt stayed visible behind the open dialogue.
  - "Show…", "Credit…" and "More…" were unclear.
  - Nothing said what "Go on your way" would do.

**The new captures differ materially** in 02, 03 and 05, so the review should be repeated on them. 01 is unchanged.
- **02:**
  - a "You" label beside the player, who wears a moon-blue band;
  - the prompt sits higher, with a pointer;
  - the five corner buttons have text labels and key hints;
  - the house need reads "low" in words.
- **03:**
  - the prompt is hidden behind the dialogue;
  - the badge by the name plate is a quiet dot with a tooltip;
  - "Show…", "Credit…", "More…" and "Go on your way" carry short hints.
- **05:**
  - the selected Flat bread is highlighted and scrolled into view;
  - one loaf sits in the pan;
  - the price reads "2 grains for 1 (of 180 to the shekel)";
  - the source line is in plain words;
  - the tilt is said in words;
  - the weights line appears once;
  - the carried goods are listed.

## Run of record: client workflow from scratch after the newcomer-clarity pass (2026-11-23, client spec editor)

Preconditions:
- `var/shots/` and `var/playtest/` were deleted first.
- Port 8740 was free.
- The machine load varied between 5 and 80 (other work on the host). The playtest run that counts ran at a load of about 30.

The validation file now lists the new `first-contact` playtest script (steps 14–16).

| Step | Result | Note |
|---|---|---|
| 1 | PASS | `npm test`: 79 files, 1000 tests, none skipped. |
| 2 | PASS | `bin/ur screenshots --out var/shots`: exit 0, "40 of 40 shots ok". The directory holds 39 PNGs, report.json, index.html and data/. |
| 3 | PASS | report.json:<br>• `ok` is true and there are 40 entries.<br>• failed_actions, console_errors, overflow and missing are empty everywhere.<br>• Every entry but 01 has a game_id.<br>• Only 26b has no PNG.<br>• fonts_loaded is true on every PNG.<br>• 29 has `identical: true` and `heavens_differ: true`. |
| 4 Palette | PASS | No change from the last run. 12 is moonlit blue with amber lamp pools. |
| 5 Variation | PASS | Unchanged. |
| 6 Seasons | PASS | Unchanged. |
| 7 Wall and skyline | PASS, weak | 10 now has two lamp glows at the foot of the stair, a warm shrine light on top and the rake of the evening sun across the stage faces. All three are still subtle under the rain grade. |
| 8 People | PASS | Unchanged. In 18 the procession has 22 figures, with poles, garlands and a boat in frame. |
| 9 Tablet | PASS | Unchanged. |
| 10 Badges | PASS | Badges are present in 03, 25, 32 and 37. The legend is in 25 ("What the marks mean") and 37. In 03 the name-plate badge is quiet, a small ring without its word. |
| 11 Learnable | PASS (independent review) | See the section above. The captures have since changed materially in 02, 03 and 05, so the review should be repeated. |
| C–F scripted | PASS | `bin/ur playtest --out var/playtest`: 23/23, exit 0, `ok: true`.<br>The first runs of this pass were 17/23, then 20/23. Each failure was a real defect or a stale script:<br>• Cards covered lesson bubbles' "Understood" buttons, and a notice could push a card out of the stack.<br>• The tilt words stayed at "leans" after a deal.<br>• The measure note flipped from full to compact while the panel was redrawn.<br>• Three id clicks pointed at controls without that attribute.<br>• The epilogue was paged by a fixed count instead of `until`.<br>• SVG elements were judged invisible by the `el` expectation.<br>One failure was #44 (walk_to under load). It passed on a re-run and in the full run.<br>After the last engine fix the final gate run was 20/23. Three `walk_to` overshoots happened at a load average of 376 (#44): first-minutes, lend-and-collect and needs-and-sleep. The run of record is the re-run from scratch at a load of about 20: 23/23, exit 0. |
| 12–19 | PASS | `first-minutes`, `opening`, `keyboard-only`, `click-to-walk` and the new `first-contact`. `first-contact` checks:<br>• the "You" label;<br>• the pips card when a need starts low;<br>• the evidence card after the first dialogue, with its "Open the codex";<br>• the full measure note on the first sum, then compact;<br>• the weights line, the tilt words and the carried list;<br>• ×2 in the pan;<br>• the tilt words level after the purchase;<br>• the `buy_bread_beer` lesson with a glossed unit;<br>• the prompt hidden while a panel is open. |
| 20–27 | PASS | `reading-and-commissions`, `learning-signs`, `unlawful-commission`, `law-and-fighting`, `fight`, `time-and-home`, `needs-and-sleep`, `rites`. |
| 28 | PASS | `bin/ur simulate --seed 1740 --save-to var/shots/data`: exit 0, saved. Its epilogue, read from the save, is plain past-tense sentences with no zero clauses: "You borrowed once; you repaid 1 debt.", "You fought once.". It has no judgment words and no heaven. The first read of this run found three awkward sentences. They were fixed test-first (engine/systems/ending.ts, flight_words.test.ts):<br>• "…in all and sold goods…";<br>• "You took 7 commissions; 3 as not owed.";<br>• a rite called "other". |
| 29–35 | PASS | `endings`, `access-and-ending`, `narrow`, `motion-and-text`, `accessibility`, `server-loss`, `reload`. In 32 the source line under the record now sits inside the page (3 pages). |
| §13 1–19 | yes, with notes | 10 now passes in 02 and 12: the prompt sits above the player's head with a pointer. 2 (the 32 source line) now passes. Weak: shot 10's evening light, as in step 7. |

### Manual steps

None in the run of record. Report and save files were inspected with `python3` one-liners, which read output the steps ask for. During diagnosis only, `bin/ur serve` was started to try `bin/ur play view`. That command prints a summary without the epilogue, so the epilogue was read from the save JSON (see Validation improvements).

### Gaps found and closed

- **Card stacking.** First-contact cards could cover lesson bubbles, and a notice could push a first-contact card out of the stack. Bubbles now keep clear of the cards, and notices push out only ordinary notices (#43, comment).
- **Tilt words.** The trade panel's tilt words did not follow the struck beam. Found by the first-contact playtest; fixed.
- **Click failures.** A failed click now reports what intercepted it, which turns a 30-second timeout into a diagnosis.
- **The `el` expectation.** It now handles SVG elements, which have no `offsetParent` or `innerText`.

### Validation improvements

- Step 28 asks for the epilogue words, but `bin/ur play view` does not print them. A `--epilogue` flag, or printing the lines when the phase is `ended`, would let the step be read without opening the save.
- 46 clicks still match on prose, mostly "Next", "Continue" and choices inside lists, against 76 that use `id` or `act`. The remaining choice buttons in the ending, credit and court panels could take `data-act` the same way.
- Step 11 cannot be re-run by the agent under a no-subagent rule. The workflow could name the operator's review as the default.

### Additional scenarios

- A first-contact run at 360 px, checking that the cards and the "You" label do not cover the touch prompt.

## Coordinator's final check (2026-11-23)

Run by the coordinating session after the last agent reported, on the final working tree:

| Check | Result |
|---|---|
| `npm test` | 79 files, 1000 passed |
| `npm run typecheck` | clean |
| `bin/ur check-content` | 21 files, 831 entities, 0 errors, 1 warning (triggers without a lesson) |
| `bin/ur texts --check` | 2912 texts, 0 findings |
| `bin/ur simulate --seeds 1-20` | exit 0 |
| `bin/ur screenshots --out var/final` | 40 of 40 ok |
| `bin/ur playtest --out var/final-playtest` | 23 of 23 passed |

**Client step 11, repeated on the final captures** (`var/final/01`, `02`, `03`, then `05`) by a
second reviewer with no context: PASS. The reviewer said to click New game, press E to
speak with the toll inspector, choose "Show the tablet of the king", then set the
quantity and press Buy; identified the player by the "You" tag; and worked out the
bread's price against silver held from the printed "180 to the shekel".

Still unclear to that reviewer, from stills alone (not fixed):
- what the player's goal is and who he is;
- the third need icon (rest), and what the pips mean (the explaining card and the
  tooltips do not appear in screenshots);
- the evidence circles beside names and goods (same reason);
- why the beam still leans to the goods when the caption says the price is in the pan;
- nine dialogue choices in the first conversation;
- unglossed terms in stills: APIN.DU₈.A, gur, mina, watch;
- the drawn city is low in contrast between people, objects, walls and ground.

## First-session pass (2026-11-23): partial run — NOT a passing run of record

Validation workflow: `docs/client/client.validation.md`, new steps 36–38 (section G).

| Step | Result | Detail |
|---|---|---|
| 36 First day by the cues (`bin/ur playtest first-day`) | **FAIL** | Fails at the toll-station exit (step 21 `walk_to leave:place.toll_station`: the player is already in the street). The shipped `first-minutes` playtest fails at the same point (its step 35) since this change; it passed 23/23 before. Cause not identified (filed). Steps up to the Commissions check pass: after the toll the Commissions list "Something to eat", "Sell some of your tin", "Your father's house". |
| 37 The session reads clean | not run | depends on 36 |
| 38 Doors and talk answer | covered by engine tests only | `tests/back-to-ur/engine/doors.test.ts`, `talk_says_something.test.ts`; not played in a browser |
| 1–35 | not re-run | |

Checks run: `npm test` 1035 of 1037 pass; the two played-game tests in
`tests/back-to-ur/content/texts.test.ts` ("no event a played game shows…", "every tablet a played
game writes") time out at 60 s (81–117 s). They passed (1036/1036) before `here.empty` and the last
edits; whether the cause is this change or the machine load is not established (#45 comment), `npm run typecheck` clean, `bin/ur check-content`
0 errors (1 existing warning). Not run: `npm run test:slow`, `bin/ur texts --check`,
`bin/ur simulate --seeds 1-20`, full `bin/ur playtest`, `bin/ur screenshots`. The machine was
under a load average of 200–366 from other projects' processes during this pass; two played-game
tests in `npm test` timed out at 60 s once under that load (one `bin/ur simulate --seed 1` took
18 s CPU but 67 s wall).

Manual steps: none incorporated; the run is incomplete, so no Step F closure.

Validation improvements: step 37 should name the exact friction lines that must be absent;
`bin/ur playtest` could print the `bin/ur session` summary of each script's game itself.

## Run of record: client workflow from scratch after the first-day pass (2026-11-23, spec editor, #45, #40)

Validation workflow: `docs/client/client.validation.md`, steps 1–38. The run was made on the final
working tree; directories were deleted first: `var/final-run/shots`, `var/final-run/playtest`. The
operator's server on port 8740 (`var/shots/data`) was left untouched; the gates used ports 8781 and 8782.

The gate script `var/final-run/run.sh` ran three times; the third run is the one of record.

- **Run 1:**
  - The playtest was 23/26. The three failures were defects, fixed below.
  - Simulate exited 2.
  - test:slow failed.
  - Screenshots were 41/42: `29-rite-b` was "not the same pixels as 28-rite-a" at a load of about 100–270. In runs 2 and 3, at a load of about 10, it was identical. Classed as a load flake (#44 class).
- **Run 2:** 26/26 playtests, 42/42 shots. test:slow failed on a leak (fixed below).
- **Run 3** (log `var/final-run/log.txt`):
  - It ran at load averages 5–100.
  - The engine gates were re-run afterwards (`var/final-run/log-engine.txt`), after a last bot-only change.

| Step | Result | Note |
|---|---|---|
| 1 | PASS | `npm test`: 87 files, 1062 tests, none skipped (run 3 and again after the bot change). |
| 2 | PASS | `bin/ur screenshots --out var/final-run/shots --port 8781`: exit 0, "42 of 42 shots ok". The two new shots are `40-first-errands` and `41-guide`. |
| 3 | PASS | report.json: `ok` true and 42 entries. Failed actions, console errors, overflow and missing are empty everywhere. Fonts are loaded everywhere. 29 has `same_pixels_as: {28-rite-a, identical: true}` and `heavens_differ: true`. |
| 4–10 | PASS | No art changes in this pass. The new screens were looked at:<br>• 40 has the Commissions with goal lines: "Buy flat bread. Now: The Quay Booths, in the Quay.";<br>• 41 has one guide label at the screen edge ("↓ Something to eat — The Quay Booths") and the minor label "Sell some of your tin";<br>• the first-day, whole-first-day and operator-route PNGs. |
| 11 | PENDING | Needs an independent reviewer. It cannot be done under this task's no-subagent rule. 02 and 03 changed: the opening thought and the guide. |
| C–F scripted | PASS | `bin/ur playtest --out var/final-run/playtest --port 8782`: "26 of 26 playtests passed", exit 0, report `ok: true`. |
| 12–35 | PASS | Each is covered by its script (§C list), all PASS. |
| 36 | PASS | `first-day` PASS (49 s). After the toll, the Commissions list the three errands. The guide names the next one. The house gives the homecoming lesson and "Present yourself to the ward overseer". `whole-first-day` PASS (84 s). `operator-route` PASS (89 s). |
| 37 | PASS | `bin/ur session` on each game (see below). The friction lists contain no repeated refusal, no talk that said nothing, no client error, and no place entered and left with nothing shown. Only operator-route lists "doors tried while closed: 2": the Reed Boat and the Sealed House, on purpose. |
| 38 | PASS | Played by `operator-route`. The prompts were "The Reed Boat — shut until the afternoon" and "The Sealed House — sealed". `E` sends nothing; the session shows 0 refused. News gives a rumour and then his reading, both now shown (see the defect fixed below). Asked again, it gives a different line. Work names who has work and where. |
| §13 | yes, with the notes of the earlier runs | |

**Sessions** (`bin/ur session <id> --data-dir var/final-run/playtest/data`):

| Game | Script | Real time | Game time | Refused | traded / ate / slept / home | Friction |
|---|---|---|---|---|---|---|
| 2b18f6cd1089b86b | first-day | 0:49 | dawn → afternoon 1/VIII | 0 | yes / yes / no / yes | panels opened and closed within 3 s (the script's speed) |
| 8aea5c8bfa9771a7 | whole-first-day | 1:23 | dawn 1/VIII → morning 8/VIII | 0 | yes / yes / yes / yes | same |
| a3532664ce1a9f86 | operator-route | 1:29 | dawn → afternoon 1/VIII | 0 | no / no / no / no | same; doors tried while closed: 2 (on purpose) |

**Gates**

| Gate | Result |
|---|---|
| `npm run typecheck` | clean |
| `bin/ur check-content` | 21 files, 839 entities, 0 errors, 1 warning (triggers without a lesson) |
| `bin/ur texts --check` | 2995 texts, 0 findings |
| `bin/ur simulate --seeds 1-20` | exit 0; 20 seeds, no "not exercised" line (after the bot fix, #49) |
| `npm run test:slow` | 4 files, 9 tests passed |
| `bin/ur screenshots` | 42 of 42 ok |
| `bin/ur playtest` | 26 of 26 passed |

### Defects found by the gates and fixed (test-first)

- **The dialogue hid the rumour behind his reading.** The `operator-route` step 17 failed: "no text /Ipiq-Marduk says: "/".
  - Cause: the dialogue replaced its speech with each line of the same reply.
  - Fix: `speechAfter` (web/src/ui/dialogue.ts). The lines of one reply follow one another, paged, and the next choice starts afresh.
  - Spec: client §5.4, one sentence added.
- **A reading leaked a report id.** test:slow failed with "report id report.boat_of_light in the text".
  - Cause: the rumour readings put `rumour: <id>` in the data, and reports (F9) are rumours with hidden ids.
  - Fix: `rumourRef` (talk_more.ts) leaves out report ids.
  - Test: `talk_says_something.test.ts`. Spec: engine readings paragraph.
- **The bot never sought work while an errand was open (#49).** Simulate seeds 4, 9 and 12 exercised neither scripted jobs nor the edict.
  - Fix: `engine/bot.ts` ignores errands. Disabling the #40 readings did not change seed 4, which ruled them out as the cause.
- **`leave_word` unreached.** test:slow requires every action to be used, and the new `leave_word` never was.
  - Fix: the bot leaves word once at a private door.
- **Stale scripts:**
  - `learning-signs` read the sign line from the live region. The tutor's fee is the first silver weighed in a game set up past the toll, so the toll errands' notices replaced that line. The script now reads the codex's Learned tab, where §7.2 puts it. Filed on #48 as a spec question.
  - `narrow` tapped Bēltāni through the opening thought, which at 360 px covers the middle of the screen. The script now reads the thought first. Filed on #47.
  - `first-day` now eats the bread at home, because step 37 expects `ate yes`.

### Manual steps

None in the run of record. `bin/ur session` was run on the playtest games, as step 37 says. Report files were read with `python3` one-liners.

### Validation improvements

- Step 37 should say that "panel opened and closed within 3 s" is expected from a script.
- `bin/ur playtest` could print each script's `bin/ur session` friction itself.
- Step 11 needs a reviewer other than the implementing agent; name the operator as the default.

### Additional scenarios

- The first day at 360 px by the cues alone. The opening thought and the cards cover the touch targets there (#47).
- Leave word, then come back at the hour the servant gave (engine test only today).
