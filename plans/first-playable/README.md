# Plan: first playable build of Back to Ur

## What and why

Implement the game specified in `docs/README.md`, `docs/engine/`, `docs/world/` and
`docs/client/` from nothing. There is no existing game code. The operator approved
building without a further plan review (2026-11-22).

## Stages

| Stage | Work | Owns |
|---|---|---|
| 1. Foundations | `package.json`, TypeScript and vitest setup, `bin/ur`; seeded randomness with reference vectors; calendar and time; content schemas, loader and `check-content`; game state, action dispatch skeleton, the player-visible view and the hidden-state leak test; HTTP server and saves; `serve`, `check-content`, `play` | `src/back-to-ur/{engine,content,server,cli}` foundations, `tests/back-to-ur/` |
| 2a. Content | Convert `docs/world/` into JSON content files until `bin/ur check-content` passes with the full world | `src/back-to-ur/content/data/` |
| 2b. Engine systems | In order: needs, movement, trade, credit, tablets, literacy; then commissions, law and oaths, standing, combat; then the hidden heavens, events, rumours, lessons, the ending, the bot (`simulate`), `replay`, and the statistical test | `src/back-to-ur/engine/` |
| 2c. Client | Drawing core (tiles, people, light, seasons, weather, movement, top strip, dialogue, opening); then every panel (trade, tablet viewer, ledger, commissions, map, codex, court, combat, rite, ending) | `src/back-to-ur/web/` |
| 3. Integration | `screenshots` command and manifest; run all three validation workflows; fix; visual review and polish; quickstart in `src/README.md` | all |

Stages 2a, 2b and 2c run in parallel after stage 1, each inside its own directories.

## Verification

- **Hardcoded tests (vitest), written red then green per unit of behaviour:** every
  engine system; determinism (same seed and actions give the same state); money
  conservation as a property test; the hidden-state leak test over the serialized
  view, saves visible to the client, and the content bundle; content validation;
  the full-game bot simulation; the statistical test of each heaven domain against
  the silent condition (slow suite); client logic that needs no browser (tile
  variation, layout, sign glossing, action and event mapping, font coverage).
- **LLM-verified checks:** the screenshot set judged against the visual acceptance
  criteria in `docs/client/README.md`; the first five minutes played in a browser
  for learnability. Recorded in `verification.md` in this directory.

## Validation scenarios

All three, in this order; the last is the end-to-end one:

1. `docs/world/world.validation.md`
2. `docs/engine/engine.validation.md`
3. `docs/client/client.validation.md`

Results go in `validation-results.md` in this directory.

## Summary: stage 2b part 3 (bot, simulate, replay, full games)

- **Outcome:** complete except full coverage on every seed 1–20 (19 of 20; seed 11 misses courts and oaths, issue #30). Every action type is implemented.
- **Added:** `engine/bot.ts` (the §20 bot, standard and test-only reckless variants), `engine/simulate.ts` (`playGame`, coverage of the 34 §20 systems), `engine/systems/encounters.ts` (day-60 coverage encounters), `cli/simulate.ts`, `cli/replay.ts`; `cli/stubs.ts` removed.
- **Engine fixes:** a faint raises satiety and thirst to 10 and fatigue to 15 (it chained through days inside one action, #29); a filed claim may name `session_from` (the coverage summons leaves two clear days).
- **Issues found:** courts sit on festival days that close them and decide in absentia (#28, worked around in the bot, not fixed in the engine); rejection-side lesson triggers not implemented (#13 comment); glosses and name meanings need a schema (#18 comment).
- **Decisions:** the coverage encounters (robbery, summons, word spreads, a debt job) fire at dawn of day 60 only if the system was not yet reached; the readings are listed in #30.
- **Not strict TDD:** the bot and `simulate.ts` were tuned against real games before `full_game.slow.test.ts` existed; the encounters, faint fix and CLI were test-first.
- **Validation:** see `validation-results.md`.

## Summary: integration stage, first half (spec editor)

- **Outcome:** partial, as planned for this half.
  - Issues closed with evidence: #1, #2, #3, #4, #5, #8, #9, #16, #22, #25, #26, #28, #29, #30.
  - Issues commented and left open, each naming the decision it needs: #6, #7, #10, #11, #12, #13, #14, #15, #18, #19, #21, #23, #24, #27.
  - New issue: #31.
- **Spec changes:**
  - docs/world: jobs (Clues and Job tablets tables, recurrence), places (door signs, house_of_iddin_ningal hours), people, calendar (`public` rites, Weather row), protagonist (name signs and meanings, the king's tablet), tablets (barley_loan kind).
  - docs/engine: §1, §3.2–§3.18, §4/§21 (refused attempts are saved), §5.4, §7.1, §7.5, §11.2, §11.5, §13, §16 (refused attempts), §17.2–§17.4 (view, event and bundle fields), §20.
  - docs/client: night grade, door-sign source, name label as a DOM overlay, the court-letter tile rule, shot 10.
- **src changes:**
  - converters render the new tables; schemas and types extended; view and bundle fields for the panels;
  - courts move sessions past closed days;
  - culprit, document and claim-without-a-party rules;
  - refused attempts in `dispatch.ts`;
  - `check-content --json` gains `counts`;
  - the screenshot pixel probe no longer crashes;
  - bot fixes for full coverage on seeds 1–20.
- **Gaps found:** world step 3 needed per-kind counts; the validation docs still said the bundle had no templates. Both fixed (see `validation-results.md`).
- **Decisions:**
  - a refused attempt does not get its own event type (the web presenter-parity tests would require a presenter, and web/ is out of scope); the trigger's `lesson` event explains it;
  - view fields added for the client are optional in TypeScript only because of the web dev fixture;
  - a claim tablet and evidence are shown only if the player holds them (leak test extended).
- **Validation:**
  - `npm test`: 835 passed, 0 skipped. `npm run test:slow`: green. Typecheck: clean. `check-content`: 0 errors.
  - `simulate --seeds 1-20`: exit 0, full coverage. Save and replay hashes match.
  - Engine steps 1–18 pass. Step 19 has one failure (#31, web/shots.json). World steps 1–5 pass; 6–9 are browser steps, deferred to the client stage.

## Summary: integration stage, second half (client spec editor, playtesting)

**Outcome.** Partial. The engine, content and client build and pass every automated
check (`npm test` 869, `test:slow` 2, typecheck, check-content 0 errors,
`simulate --seeds 1-20` exit 0, screenshots ok with 36 PNGs, `bin/ur playtest` 8/8). The
client validation does not pass in full: steps 11, 19, 22, 29, 32–34 were not run and
world step 7 fails (#32). The visual polish list and a contrast check were not done (#35).

**Issues encountered.** Screenshots had passed while the game could not be played
through: the precinct had no reachable place, Swear was offered where it is refused,
people were offered where the engine says they are absent, the dialogue kept stale
choices, Tab did not cycle targets, hidden buttons took focus behind the title, and the
credit form's default loan could not be written. All were found by `bin/ur playtest`
and fixed test-first where a pure test was possible, or with the failing playtest step as
the red test where the behaviour lives in canvas or DOM code.

**Gaps found.** Who would borrow is invisible (#33); the king's envelope never becomes
readable (#32); `here.person.says` is empty after a greeting (#34); not done (#35).

**Decisions.**
- Errands state their goal in the view (`jobs[].goal`, engine §17.2); the dialogue puts "Give what he asks" first and the give form defaults to that sum.
- A closed commission reads "Done: {title}." and not an outcome code.
- A place's floor that leaks onto open ground, or holds another place's door, is not behind its door (client §2.5).
- `fonts_loaded` is null for a game-only shot.
- Playtests drive the page only as a player does; the `window.__ur` hook only reads.

**Validation results.** See validation-results.md, section "integration stage, second
half": client C–F scripted steps PASS; world 6 PASS, 7 FAIL, 8 partial, 9 not run;
engine 19 PASS.

## Summary: integration stage, close (client spec editor: #32–#34, playtests, review, validation)

**Outcome.** Complete except client validation step 11, which needs a fresh reviewer and was not run (this agent was told not to spawn subagents), plus the visual weaknesses recorded as such. World 9/9 and engine 19/19 pass. Client 1–10 and 12–35 pass, with 5 partial and 4, 6 and 7 weak (see validation-results.md, "Run of record"). `npm test` 918, `test:slow` 2, typecheck clean, check-content 0 errors, `simulate --seeds 1-20` exit 0, `bin/ur screenshots` 37/37 ok with marks, `bin/ur playtest` 22/22.

**Issues encountered.**
- Playtests found these defects, each fixed test-first where a pure test was possible:
  - stance and after-combat were offered when the engine refuses them
  - the carry panel never redrew into the epilogue
  - tablets were labelled "Tablet tab_1", goods "10 Tin" and loads "12 load"
  - forfeit refusals gave no reason
  - a defendant read "to you" in their own claim
  - the death scene had no words
  - an import cycle (credit → talk)
  - errand cards offered investigation the engine refuses
  - the prompt ran off screen
  - a click on a person standing on a place's tile opened the place
- A walk step can overshoot on a loaded machine. `walk_to` now plans again from where the player stands.

**Gaps found.**
- World texts written as designer notes (#38).
- An English slot value in a transliteration (#37).
- Screenshots could pass while showing the wrong state. Each shot now declares DOM marks, and a missing mark fails it.

**Decisions.**
- Silver in event and epilogue text is written in shekel words (`silverWords`), and goods with their measure (`goodWords`).
- The epilogue counts signs learned in the city, not the 22 the scenario starts with.
- An errand's card shows only its goal.
- The playtest vocabulary gained `until`, `street_near`, `state`/`aria`/`still`/`moving`, per-step and per-script time bounds, `covers`, and `server_stop`/`server_start` (client §11). `npm test` fails if a client step 12–35 or world step 6–8 is not covered by a script.

**Validation results.** Recorded step by step in validation-results.md, "Run of record". Issues closed: #32, #33, #34. Open, each naming the operator decision:
- #35: art and panel design
- #37: tablet slot and unit rendering in world content
- #38: player-facing event texts

## Summary: text, tablet and art pass (client spec editor: #37, #38, #39)

**Outcome.** Complete except client validation step 11, which is pending independent review. Every other step of docs/client/client.validation.md passed in a from-scratch run of record (validation-results.md, last section):
- `npm test`: 947 passed
- `test:slow`: 2 passed
- typecheck: clean
- check-content: 0 errors
- `texts --check`: 0 findings
- `simulate --seeds 1-20`: exit 0
- screenshots: 40/40 ok
- playtest: 22/22

**Done.**
- **Text (#38).** World texts were rewritten in the world's voice through docs/world/ and the converters:
  - people's appearance, public bio and admissions;
  - job claims spoken by their givers;
  - goods names;
  - codex cross-references;
  - month and year glosses;
  - lessons, events and engine lines.

  New `bin/ur texts [--check] [--json]` lists 2596 player-visible strings and flags designer notes (engine §3.19).
- **Tablets (#37).** Every slot has two readings: a transliteration with signs only and an English gloss. Text slots carry a Written value or a template default. Silver is "{x} KÙ.BABBAR", with no doubled unit.
- **Art.**
  - The night grade is now `moon` color 90 % plus `moon` multiply 45 % (§2.6).
  - The roof seam grid is gone, and each wall-face tile gets its own wash and patch.
  - The district vignette and the place card picture follow the watch.
  - Rent is shown only where something is let.
  - C7 now has a bitumen-coated bench, and the stela bases and Hammurabi's stela are drawn (#39, #41).
- **Manifest.**
  - 10 now frames the ziggurat from its terrace at evening.
  - 15 moved to month i, so 15 and 16 differ by season.
  - New shots: `37-codex-entry`, `38-place-card-evening`, `39-gipar-court`.

**Issues encountered.**
- Three playtest scripts quoted rewritten text and had to be updated.
- The C7 checks read a region that shared-ground courts do not have (#41).
- A lesson went over the 180-character limit and was shortened.

**Gaps found.**
- Event and rumour readings are never voiced (#40, open).
- Scripts and validation counts duplicate the content and the manifest.

**Decisions.**
- `temple_court` is drawn as baked brick set in bitumen. The bitumen floor with mat impressions is attested only for room C20 (UE VII p. 55), so it is not drawn on the map.
- Lesson text must suit any speaker, because §7 lets the nearest person say it.

**Validation results.** See validation-results.md, "Run of record: client workflow from scratch after the text, tablet and art pass". Closed: #37, #38, #39, #41. Open: #35 (art and panel design), #40 (event and rumour voicing).

## Summary: newcomer-clarity pass (client spec editor, from the step 11 review)

**Outcome.** All ten items are done. Every validation step of docs/client/client.validation.md passes in the run of record (validation-results.md, last section). Step 11 is recorded from the operator's independent review, which passed. The captures 02, 03 and 05 have changed materially since, so that review should be repeated on them. Final checks:
- `npm test`: 79 files, 1000 tests
- `test:slow`: 2 passed
- typecheck: clean
- check-content: 0 errors
- `texts --check`: 0 findings
- `simulate --seeds 1-20`: exit 0
- playtest: 23/23
- screenshots: 40/40

**Done, per item.**
1. **Measures.**
   - `weigh_silver` and `buy_bread_beer` (docs/world/lessons.md) now teach 180 grains to the shekel, 60 shekels to the mina and 300 sila to the gur, in the seller's voice.
   - The trade panel, place card and ledger show a conversion: in full on first sight, compact after. A panel being redrawn keeps the form it first showed.
   - Glossary terms for grain, shekel, mina, sila, bán and gur gloss every unit in sums and lesson text.
   - The codex entries for the shekel and barley give the equivalents.
2. **The player.**
   - A stronger ground ring and a moon-blue band reserved for the player (`PLAYER_TRIM`).
   - A "You" label beside him for 4 s on arrival and after each district change.
   - The prompt is placed above the higher of the target and his head, with a pointer.
3. **Needs.**
   - The mat is redrawn from the side, and the house mark is named "Roof".
   - Tooltip and focus label read "Food: you have eaten. …".
   - A "low" word replaces the bare underline.
   - A one-time card explains the pips when any need is not full.
4. **Corner buttons.** Visible labels (Ledger, Commissions, Map, Codex, Menu) with key hints, and accessible names of the form "Ledger (key L)".
5. **Evidence marks.**
   - A one-time card explains the three marks in two sentences, with "Open the codex".
   - Every badge has a tooltip and focus text.
   - Dialogue name plates carry a quiet badge.
6. **Source lines.**
   - `tools/content/citations.ts` turns evidence cells into plain citations in every converter.
   - `bin/ur texts --check` fails on file names and internal codes in source and citation strings.
   - World rows were fixed (#42).
7. **Trade panel.**
   - The selected good is the highlighted one, scrolled into view.
   - The pan shows the quantity, capped at 3, with a "×N" mark.
   - The tilt is said in words.
   - A one-time weights line in the world's voice.
   - The carried goods are listed.
8. **Dialogue.**
   - The prompt is hidden while any panel is open.
   - "Show…", "Credit…", "More…" and "Go on your way" carry short hints. "Go on your way" says the person will still ask when he has asked for something.
9. **Leftovers.**
   - Epilogue lines are past-tense sentences with zero clauses omitted and plurals that agree. Trade, commission and rite lines were tightened after the seed-1740 read.
   - The place card gives "Services here" room.
   - Shot 10 has stair lamps, a shrine glow and the evening rake.
   - Shot 18 has poles, garlands, a 22-figure procession and the boat.
   - The epilogue's source line fits on its page.
10. **Playtests.**
    - Stable `data-id` / `data-act` on dialogue choices, trade rows, tabs, the stepper, corner buttons, need marks, tablets and cards.
    - `click` takes `id` / `act`, and `expect` takes `el`, `el_text`, `no_el` and `lesson`.
    - 76 clicks now use ids; 46 prose clicks remain (mostly "Next" and "Continue").
    - The new `23-first-contact.json` covers steps 14–16.

**Issues encountered.**
- First-contact cards first covered panel controls (11 playtests failed), then lesson bubbles. They are now shown only while no panel is open, and bubbles keep clear of them.
- Several defects were found by the new script rather than by unit tests: the tilt words after a deal, and the flipping measure note.
- `walk_to` overshoots under heavy load (#44, environmental, open).

**Gaps found.**
- §7 does not say where lesson bubbles go relative to cards (#43).
- The weights line is client text, not world text in docs/world/ (#43).
- `bin/ur play view` does not print the epilogue (validation-results, Validation improvements).

**Decisions** (for operator review in #43):
- The camera keeps its district clamp at the edges rather than always centring.
- The house need is named "Roof".
- First-contact cards are omitted in shot mode, so the captures stay deterministic.
- A panel being redrawn keeps the measure note it first showed.

**Validation results.** See validation-results.md, "Client step 11: independent review" and "Run of record: client workflow from scratch after the newcomer-clarity pass". Open: #35, #40, #42 (wording to check), #43, #44.

## Plan: first-session pass (session recording; purpose, conversations, doors and refusals)

**Why.** The operator's first session (save `781b79f85e073ad4`, eleven minutes, 31 accepted
actions) never reached the core loop: no trade, no food, no home, conversations that
dead-ended ("I have no work for you.", "I have heard nothing worth telling.", "I know
nothing of that."), unexplained refusals (`ask_reading` ×3, `talk` `not_here` ×2, a closed
door ×5), the house-search lesson at a sealed door, and half a game day spent walking
through doors. The save and the log could not show where he walked, what he clicked or
read, or what each refusal said.

**What (spec first, then src, test-first).**
- A. Session recording: a client trace (client §11) posted to `POST /api/games/{id}/trace`
  and appended to `<data-dir>/traces/<id>.jsonl` (engine §17.1, §21.4); `serve --no-trace`;
  rejected actions logged with params and message; `bin/ur session` (account, summary,
  friction list; `--json`, `--since`, `--list`); `serve` prints its data dir and names the
  other instance when the port is taken (engine §2).
- B. The first day carried by people (world `jobs.md` "The first day", `lessons.md`, engine
  §16, §18): opening line, directions from the inspector, errands with goal lines and markers
  (map and screen edge), home always marked; no dead-end talk (work, news, ask-about; event
  readings voiced, #40); doors that say they are shut before they are tried, private houses
  answered at the door, the house-search lesson only with a claim; tablet readers offered only
  when they read; a dialogue that ends when the person leaves; requests answerable in the same
  talk; the place card says who is here and what can be done or when to come back; watch
  turns said in-world; a warning before evening about food and bed.
- C. Playtests: the operator's path as a regression; a five-minute first day following cues;
  a whole first day to sleep following cues; `bin/ur session` on each.

**Verification.** vitest (engine content tests per person × month, trace leak test, session
tool on the operator's save as a fixture, server trace route), playtests in Chromium.

**Validation scenario.** `docs/client/client.validation.md` (with the new first-day friction
steps that use `bin/ur session`), run from scratch; results in `validation-results.md`.

### Summary: first-session pass (partial)

**Outcome: partial.** Part A done; Part B mostly done in engine, world and client; Part C
started (one new playtest, validation steps 36–38 written) but validation does not pass.

- **A (done):** client trace (`web/src/trace.ts`, wired in api/host/overlay/game/dialogue/
  tablet/codex/main), `POST /api/games/{id}/trace`, `serve --no-trace`, rejected log with
  params+message, `bin/ur session` (+`--list`, `--json`, `--since`), serve data dir / port-in-use
  messages; playtest audits traces for hidden state and flushes them; documented in `src/README.md`.
- **B (done, test-first):** talk always says something (engine §17.4; news readings #40, festival,
  season, self; work names who has work and where; ask-about pointers; opening-day rumours in talk);
  leave-taking at a watch turn + client leave-only choice; `district.doors` (closed/private/sealed)
  answered in the prompt and on `E` without sending `enter`; tablet viewer offers only readers with
  the fee, says why not, and where signs are taught; loan request → prefilled Lend; first-day errands
  (`jobs.md`: eat, sell tin, go home, present to elder, learn signs, find work) + `lesson.homecoming`;
  errand goal markers; on-screen guide label (errand or "Your house", edge arrow); errands no longer
  count toward the three commissions; watch-turn lines with the first-afternoon food/bed warning;
  `here.empty` on the place card.
- **Not done:** opening line at `arrival`; ask-about list limited to what the person can speak of
  (every subject now answers with a pointer instead); private-house "ask for the master / leave word"
  as actions (only said); whole-first-day-to-sleep playtest; operator-path playtest regression (the
  save/log is a `bin/ur session` fixture test only); validation run of record.
- **Issues encountered:** `first-minutes` playtest regressed at the toll exit (cause not identified;
  filed); heavy machine load made timings unreliable.
- **Decisions:** closed doors are answered client-side from the view rather than changing the
  engine's refused-attempt rule, so old saves still replay.

### Summary: first-day pass (regression #45, cues, markers, doors, readings)

**Outcome: complete; the client run of record passes, with step 11 pending independent review.**

- **Regression #45: the playtest harness.** The trace showed the cause. Under load, an arrow key
  "held until the step is seen" was still down 270–340 ms after the step. A step takes 250 ms,
  so the client walked a second tile, and from the toll's door tile that second step is `leave`.
  `bin/ur playtest --cpu-slowdown 4` reproduces it every time.
  - The harness now taps: key-down and key-up are dispatched together in the page, then it
    waits for the step to finish.
  - The client's `WalkKeys` takes a tap that is released before the next frame (client §6).
- **Timeouts.** View cost is about 0.4 s of a 6–12 s whole game. On an idle machine the
  parallel suite already took 27 s, so the timeouts came from load.
  - Fast tests now play at most 400 actions.
  - Whole-game tests are `*.slow.test.ts` (engine §22).
- **The first day.**
  - Opening thought (`lesson.arrival`, speaker `self`).
  - Errand markers with `now` (`jobs.md` `marks`).
  - One clickable guide: the oldest errand that can be done now, home in the evening and at
    night, other errands as small labels.
  - A Commissions goal line with "Now:/Not now:".
  - Ask-about limited to what the person can speak of.
  - `leave_word` at a private door, and the master's whereabouts at the door.
  - Event readings voiced in news (#40).
- **Playtests.** `follow_guide`, `walk_to name`, `ack_lessons until`, and three cue-only scripts:
  `first-day`, `whole-first-day` and `operator-route`.
- **Issues filed:** #46 (src fixed to docs), #47 (not fixed: errand quantity, cards over the
  prompt), #48 (spec questions).

**Final results (supersedes "complete" above).** The gates found four further defects, all fixed test-first:
- The dialogue hid a rumour behind his reading of it (client §5.4 now says that the lines of one reply follow one another).
- Reading data leaked report ids (engine §17.5).
- The bot treated open errands as commissions, so simulate seeds 4, 9 and 12 lost coverage (#49, closed).
- `leave_word` was never played by the bot.

Two scripts were stale after the opening thought and the errands. `learning-signs` now reads the Learned tab; `narrow` reads the thought first (#47, #48 comments). `first-day` now eats.

Final gates:
- npm test: 87 files, 1062 tests;
- test:slow: 9/9;
- typecheck: clean;
- check-content: 0 errors;
- texts --check: 0 findings;
- simulate --seeds 1-20: exit 0;
- screenshots: 42/42;
- playtest: 26/26.

Client step 11 is pending an independent review. Details are in `validation-results.md`, "Run of record … after the first-day pass".
