# Validation results — everyone is someone

Run on 2026-11-23, branch `game/first-playable`, from a clean data directory each time.

**Ports and data.** The validation servers used ports 8741 and 8742 as the workflows
specify. The screenshots used 8761 and 8762, and the playtest 8763. The stale server on
8740 and `var/shots/data` were not touched.

**Data directories.** Instead of the workflows' `/tmp/ur-world` and `/tmp/ur-validate`,
which existed from earlier runs, the runs used `/tmp/ur-world-3` and
`/tmp/ur-validate-town`. The workflows allow this substitution.

## Gates

| Gate | Result |
|---|---|
| `npm test` | 1105 passed, **4 failed**, all in `tests/back-to-ur/web/`. Each is a client table that must list every engine action or event: `panels.test.ts` (a control for every action; a presentation for every event) and `tables.test.ts` (a presenter for every event; a surface for every action). They fail on the new `answer_hook` action and the `hook_*` events. This is client work; see the list below. |
| `npm run typecheck` | **1 error**, `src/back-to-ur/web/src/ui/controls.ts(16,14)`: `answer_hook` is missing in `Record<keyof ActionParams, Control>`. Client work. |
| `npm run test:slow` | 9/9 pass. The bot plays 4 standard and 2 reckless games: money is conserved, the leak audit is clean, replays are exact, and coverage includes `townspeople`. |
| `bin/ur check-content` | 0 errors, 1 warning (the silent triggers, as before). 23 files, 1259 entities. `townspeople` check: 167 checked, 0 errors. |
| `bin/ur texts --check` | 7551 texts, 0 findings. |
| `bin/ur simulate --seeds 1-20` | exit 0. 20 endings, all by flight in 70–75 days, and every §20 system covered, including `townspeople`. |
| `bin/ur screenshots` | **40/42.** `02-arrival-quay-dawn`: the lit prompt reads "Speak with person.erra_qurrad", not Ipiq-Marduk. `29-rite-b`: 537 pixels differ from 28-rite-a, all in the Codex button, because its `data-glow` CSS animation is not frozen in shot mode. Both are client work. `failed_actions` is 0 for every shot, and `heavens_differ` is true. |
| `bin/ur playtest` | **18/26.** All 8 failures have the same cause as shot 02: before the toll the client lights the nearest person's prompt, here the townsperson Erra-qurrād at the King's Toll, and names him by id. `docs/client/README.md` (the opening, step 3, and the guide: "before the toll is paid nothing but the toll inspector's prompt is lit") requires that only the inspector's prompt is lit. Failing scripts: first-minutes, keyboard-only, world-evidence, opening, first-contact, first-day, whole-first-day, operator-route. Session traces: 1976 records, 0 hidden-state findings. |

## `docs/world/world.validation.md` (11 steps)

| Step | Result |
|---|---|
| 1 Content checks | pass: exit 0, 0 errors, the one acceptable warning |
| 2 Per-check counts | **fail on a stale expectation**: every check has 0 errors, but `jobs` checked 32, not the 26 written. This predates this change (#52). |
| 3 Counts | **fail on stale expectations**: 32 jobs and 28 lessons, against 26 and 26 written (#52). All other counts match, including the new 167 townspeople and 249 spots. |
| 4 Server | pass |
| 5 Bundle | pass: no hidden person fields, no jobs, rumours, reports or events, templates and signs reduced, no spoiler codex. Townspeople carry only their public fields. |
| 6–8 Browser | **not passing**. These are covered by the playtest scripts `opening` and `world-evidence`, which fail at the lit-prompt check above (client work). Steps 7–8 were not reached in those scripts. |
| 9 Sample against the reports | pass: the 8.4 g shekel, the weighing of silver and the kārum agree with R1740 |
| 10 Townspeople convert | pass: 167 people, 720 beats, 249 spots; 0 errors; 0 findings |
| 11 A sample of the town | pass: Ilum-mālik (quay), Sîn-ibnišu (old quarter) and Apil-ilišu son of Ku-Ningal (precinct) match their entries. The source line reads "Published studies of the people of Ur known from their tablets". |

## `docs/engine/engine.validation.md` (21 steps)

| Step | Result |
|---|---|
| 1 Help | pass (`people` is listed) |
| 2 Content | pass |
| 3 Unicode | pass: 75 checked, 0 errors |
| 4 `npm test` | **fail**: the 4 web table tests (client work) |
| 5 `test:slow` | pass |
| 6 `simulate --seed 1` | pass: 72 days, flight, full coverage |
| 7 `--repeat 3` | pass: all hashes match |
| 8 `--seeds 1-20` | pass: exit 0, full coverage. The `--reveal` run's heavens and end days are recorded under "Step 8 reveal" below. |
| 9–10 Server and new game | pass: seed 7, toll station, 5760 grains, the lesson after `show_pass`, `seq` 1 |
| 11 View audit | pass: `audit ok`, no forbidden keys, standing as band words |
| 12 Bundle | pass: the counts include townspeople 167 and spots 249; no jobs, rumours, reports or events |
| 13 Actions | pass: morning, `seq` 2; then `seq` 3 |
| 14 Rejections | pass: `bad_params`, `unknown_action`, `stale`, each exit 5; `seq` still 3 |
| 15 List | pass |
| 16 Restart | pass: `seq` 3, morning |
| 17 Replay | pass: `replay ok` |
| 18 Simulated save | pass: ended, epilogue neutral with the new townspeople line, coda shown, `audit ok` |
| 19 Screenshots | **fail**: 40/42 (client work, above) |
| 20 `bin/ur people` | pass: The Quay at six watches, 37 people at dawn, no raw ids outside the designer `request`/`ties` text. Abum-waqar: hours, ties, five beats, his end. |
| 21 Talk on the server | pass: his greeting as written, `self`, the witness request, `here.person.hook` `hook.abum_waqar_1` (witness), his `district.people` entry (name, title "boat-owner", looks, met, situation), then `hook_taken` and `hook_done`, `audit ok`. The session reads `townspeople met Abum-waqar` and `requests heard 1, taken 1, done 1`. |

**Status.** The engine, content and CLI steps pass. The remaining failures all lie in
`src/back-to-ur/web/`, which this change was not allowed to edit, plus the stale counts
of #52. Validation is therefore **not complete** until the client agent lands the items
below.

## For the client agent (exact list)

1. **New action `answer_hook`** `{hook: string, choice: "take" | "refuse"}` (engine §24.5).
   - Add a control in `ui/controls.ts` (the typecheck error) and a surface in the
     action table (`tables.test.ts`, `panels.test.ts`).
   - When a `said` event carries `data.hook` and `data.request`, offer two choices:
     "Yes (…)" → `take`, "Not now" → `refuse`. `here.person.hook` gives the open request.
   - Refusal codes: `not_here`, `unknown_target`, `already_decided`, `cannot_read` (new),
     `not_enough_silver`, `not_enough_goods`.
2. **New events** `hook_taken`, `hook_done`, `hook_refused`, `hook_lapsed` (data `hook`,
   `person`). Each needs a presenter (`tables.test.ts`, `panels.test.ts`); they read as
   speech or narration notices.
3. **New talk topic `self`** ("And you?") for every person.
4. **`said` event data.**
   - A request: `hook`, `request` (`lend`, `job`, `witness`, `trade`, `errand`, `find`,
     `quarrel`, `report`, `redeem`, `rite`).
   - A loan request adds `request_grains` and `request_person` (when he asks for
     someone else). It should open the credit panel on Lend, already filled in.
   - A mention: `about` (the person spoken of).
5. **View `district.people[]`** is now
   `{id, name, role, title, place, at_door, spot, x, y, looks, met, situation, activity}`
   and lists townspeople as well as principals.
   - `looks` (`{build, age, sex, garment, colour, trim, head, beard, carried}`) is null
     for principals.
   - `spot`/`x`/`y` place a townsperson in the street on a tile.
   - `situation` is shown on the info card once known.
6. **View `here.person.hook`**: `{id, kind, grains, good, target}` or null.
7. **Bundle additions.**
   - `townspeople[]`: `{id, name, meaning, sex, class, role, title, home, district,
     faction, looks, public, mark, source}`.
   - `spots[]`: `{id, district, x, y, what, mark?, source?}`, as in content §3.21.
   - Names must be resolved from `townspeople` (or from `district.people[].name`). The
     prompt now shows `person.erra_qurrad` raw.
8. **The first lit prompt.** Before the toll is paid, only the toll inspector's prompt is
   lit (client spec, the opening): the nearest person at the toll is now Erra-qurrād.
   This one fix should turn all 8 failing playtests and shot 02 green.
9. **Shot mode** must freeze or disable the `data-glow` animation on the Codex button
   (`styles/base.css:240,254`). Shot 29-rite-b differs from 28-rite-a only there.
10. **`shots.json`.** No name change is needed: the Sîn-nūr-mātim → Nergal-ḫāzir rename
    touched no shot setup field. The expectation `.prompt /Ipiq-Marduk/` of shot 02 stays
    correct once item 8 is done.

## Manual steps and gaps

- **Ad-hoc commands.** Only read-only inspection scripts were used: a pixel diff of two
  PNGs, and reading saves to compare views. None was needed to make a step pass.
- **Gaps closed in `src/` during validation.**
  - The reckless bot now fights only principals: unarmed townspeople never kill it, so
    the death path went untested.
  - Townspeople are no longer flight candidates (§24.7; filed the wider rule as #51).
  - `bin/ur session` now shows townspeople met and requests.
  - The townspeople converter now writes tie wording cleanly, and source topics come out
    in plain words.

## Step 8 reveal

`bin/ur simulate --seeds 1-20 --reveal` exited 0. The heavens drawn include `silent` (2)
and six domains: dreams_ningal 5, justice_shamash 4, oath_nanna 3, personal_god 3,
family_dead 2, sickness_enki 1. End days run from 68 to 75. Pass.

## Suggestions

- **Validation improvements.**
  - World steps 2–3 should take their counts from `check-content --json` against the
    Files table, not literal numbers (#52).
  - World steps 6–8 should name the playtest scripts that cover them.
- **Additional scenarios.**
  - A scripted playtest that walks the Quay at dawn, opens a townsperson's info card,
    asks "And you?" and takes a request in the browser.
  - A `bin/ur people` diff between two days, to watch a storyline move.
- **Process.** Changes that add engine actions or events should be paired with the
  client in one change, because the web table tests and the typecheck fail by design
  until both land.

# Client half — validation run (2026-11-23, client agent)

The stale server on 8740 and `var/shots/data` were not touched. The screenshots went to
`/tmp/ur-shots-full` and the playtests to `/tmp/ur-pt-full`, not `var/shots` and `var/playtest`:
`var/shots/data` belongs to the stale server. Every other command was run as the workflows
give it.

## Gates

| Gate | Result |
|---|---|
| `npm test` | **pass**: 98 files, 1188 tests (web 344) |
| `npm run typecheck` | **pass**: 0 errors |
| `npm run test:slow` | **6/9**. Three fail on bot coverage (`hide_tablet` and `retrieve_tablet` unused; simulate's coverage, below). This is engine/bot work, filed as #56. |
| `bin/ur check-content` | 0 errors, 1 warning (the silent triggers) |
| `bin/ur texts --check` | 8307 texts, 0 findings |
| `bin/ur simulate --seeds 1-20` | **exit 2**. All 20 end by flight, but seeds 8 and 9 print `not exercised: oaths` (#56). |
| `bin/ur screenshots` | **54/54 ok** (53 PNGs and the game-only 26b). 0 failed actions, 0 console errors, no overflow. `29-rite-b` is identical to `28-rite-a`, with `heavens_differ` true. |
| `bin/ur playtest` | **30/30 pass**. Session traces: 6492 records, 0 hidden-state findings. |

## `client.validation.md`, run whole

| Steps | Result |
|---|---|
| 1–3 | pass (see Gates; the counts updated to 53/54) |
| 4–10 (visual) | pass, judged from `/tmp/ur-shots-full`. In 08 and 33, every figure is a named person; the kinds are porter, scribe, priest, child, old man and soldier. |
| 11 | **pending**: needs an independent reviewer, as before |
| 12–35 | pass, played by the shipped playtests (`covers` client:12–35) |
| 36–38 | pass (`first-day`, `whole-first-day` and `operator-route` pass; the sessions are as before) |
| 39 Every figure is a person | pass with notes. In 42, 43 and 44 there is one figure per tile and no passers. In 44 the procession's parts read. In 43 the 13 people in the Lane of the Booths stand in a row like a queue (the market is full in the morning). |
| 40 The cast | pass with notes. The likeness test has one known twin pair (#54). In 47, old Damiq-Ea's white hair with a tumpline reads like a helmet. |
| 41 Speak with everyone | pass. Only the inspector is lit before the toll ("Speak with the toll inspector"), then "Speak with Ipiq-Marduk, toll inspector". The player spoke with 7 people on the quay, 8 on the wall (1 had gone before he reached them) and 10 in the old quarter: 24 answers in all, none empty, none an id, none repeated. Frame time on the Quay at dawn: mean 9.8–11.3 ms, p95 10.7–15.1 ms (budget 16.7 ms). |
| 42 One request of each kind | pass: witness (done at once); report kept silent (refused); find Erra-bāni (with the guide-minor label; done); carry word to Ana-Sîn-ēmid (delivered at midday); speak before the judges (done at midday); a loan for Ahu-waqar (opens the credit panel filled in) |
| 43 Months on | pass. Ahum, Ilī-rēmanni and Nēpešet-Sîn were met in viii and spoken with in x. On 8/XII, Ilī-rēmanni says "Ahum son of Waqar-abušu has gone to his fate", and the People view and the card show "Dead, a neighbour told you". Epilogue line: "Of the people you came to know, … were still in Ur …; … had gone before you; … had died." No ids. |
| 44 Sessions | pass. speak-with-everyone: 25 talks, 0 refused, friction is only "panel opened and closed within 3 s" (the script's speed). months-on: 178 actions, 0 refused. requests: 0 refused. `bin/ur session` does not yet summarise the new `person` trace kind (#55). |

## World and engine steps

- **world 6–8**: pass (the playtests `opening`, `learning-signs` and `world-evidence`).
- **world 10**: pass. The converter prints 167 people, 720 beats and 249 spots. Its output was byte-identical to the content already there (checked by shasum), and check-content and texts were clean.
- **world 11**: pass for Ilum-mālik and Ahum (hours, ties, beats, request, end; plain source line).
- **engine 4** (`npm test`): pass.
- **engine 19** (screenshots): pass, 54/54.

## Manual steps and gaps

- The playtest harness gained the steps `speak_around` and `advance`, and the `expect` checks `in_reach_only` and `frames_max_ms`. Before these, speaking with everyone, months of living and the frame budget each needed ad-hoc scripts.
- The engine probes (one-off `tsx` files to find who mentions a death, and when) were used only to choose the playtest data. They are deleted, and none of them is needed to run the workflow.
- `advance` sends the player's own actions (buy, eat, drink, wait, sleep) to the API off-screen. This is honest play, but it is not by the screen.

## Suggestions

- A shot of the People view is impossible in shot mode, because shot mode keeps no journal. Once the view carries the people met (#55), add it to the manifest.
- Steps 39–40 are judgement calls. A cast-sheet pixel diff of known twins would make step 40 mechanical.

---

# Request kinds (#50): validation run of record

Run on 2026-11-23/24, branch `game/first-playable`, after the request kinds of engine
§24.5 (give, bring, deliver, read, hire, work, persuade, cite, vouch, escort, shelter;
favours; branches). Servers on port 8741 only (`/tmp/ur-validate`); the stale server
on 8740 and `var/shots/data` were not touched. Every run below is the final one, after
the last change to `src/` and `docs/`.

## Gates

| Gate | Result |
|---|---|
| `npm test` | 98 files, 1188 tests, all pass (engine, content, cli, server and web) |
| `npm run typecheck` | 0 errors (web included) |
| `npm run test:slow` | 9/9 pass. Before the bot fixes below it failed 3/9, as in #56. |
| `bin/ur check-content` | 0 errors, 1 warning (the silent triggers, as before). `townspeople` 167 checked, 0 errors. New warning, "no request the player can do": none on the real content. |
| `bin/ur texts --check` | 8307 texts, 0 findings |
| `bin/ur simulate --seeds 1-20` | **exit 0**. 20 endings by flight in 68–75 days, full per-game coverage. Requests by kind across the run (taken/done): bring 4/4, cite 24/2, deliver 19/1, errand 110/12, escort 20/20, find 20/0, give 4/4, hire 7/7, job 56/31, loan 15/0, persuade 30/14, quarrel 123/12, read 3/3, redeem 16/16, report 46/46, rite 29/1, shelter 2/2, trade 3/3, vouch 37/12, witness 170/170, work 29/29. No `never taken:` line. |

## `docs/world/world.validation.md`

| Step | Result |
|---|---|
| 1 Content checks | pass: exit 0, 23 files, 1259 entities, 0 errors, only the silent-trigger warning |
| 2 Per-check counts | pass: every check 0 errors; references 1106, unicode 75, maps 6, schedules 46, templates 16, jobs 32 (= `counts.jobs`), coverage 75 |
| 3 Counts | pass: 6 / 55 / 46 / 20 / 75 / 16 / 32 / 144 / 45 / 12 / 28 / 167 / 249, as the step and the Files table now say (#52) |
| 4–5 Server and bundle | pass (checked on the 8741 server; same endpoint): no hidden person fields, no jobs/rumours/reports/events, no spoiler codex ids or "abandoned" text, no remedy `domain`, no month `documented`; signs `id, glyph, tier, order`; templates `id, kind, loan_type, slots`; townspeople only their public fields |
| 6–8 Browser | not run here (browser; the client agent's run of record covers them) |
| 9 | not re-run (no codex or report text changed) |
| 10 Convert | pass: `167 people, 720 beats; 249 spots`; hooks by kind printed (talk 34 of 376); `check-content` 0 errors; `texts --check` 0 findings |
| 11 A sample | pass: Ilum-mālik's hours, ties, six beats, request lines (`job`, `deliver` 3 dried fish to the General's house for 12 grains, `witness`, `witness`) and end match `townspeople-quay-fields.md` |

## `docs/engine/engine.validation.md`

| Step | Result |
|---|---|
| 1 | pass |
| 2–3 | pass (unicode 75 checked, 0 errors) |
| 4 `npm test` | pass, 1188/1188 |
| 5 `test:slow` | pass, 9/9 |
| 6 `simulate --seed 1` | pass: 72 days, flight, 35/35 systems, no heaven or end day named |
| 7 `--repeat 3` | pass: all hashes match (`3760a579…`) |
| 8 `--seeds 1-20` | pass: exit 0, full coverage, every request kind taken. `--reveal`: silent 2, dreams_ningal 5, justice_shamash 4, oath_nanna 3, personal_god 3, family_dead 2, sickness_enki 1; end days 68–75 |
| 9–10 | pass: seed 7, toll station, 5760 grains, `seq` 0; the `lesson` after `show_pass`, `seq` 1 |
| 11 | pass: `audit ok`; none of the hidden keys |
| 12 | pass: counts all > 0 (townspeople 167, spots 249); no jobs/rumours/reports/events |
| 13–14 | pass: `seq` 2 then 3; rejections `bad_params`, `unknown_action`, `stale`, each exit 5; `seq` stays 3 |
| 15–17 | pass: listed; same view after a restart; `replay ok` |
| 18 | pass: `saved a228819cd5708523`, listed `ended`; the epilogue is counts and sums, with the townspeople line and the coda; `audit ok` |
| 19 Screenshots | not run here (the client agent's run of record) |
| 20 `bin/ur people` | pass: the Quay at six watches; each hook line now reads `hook: kind — label | where` (e.g. `redeem — Pay the barley to free Bēja's boy | to: Abum-waqar (district.karum, at The Landing Steps on 1/X/Si 10 morning)`); a `talk` hook shows its reason |
| 21 Talk on the server | pass: as written, then `session` reads `townspeople met  Abum-waqar`, `requests  heard 1, taken 1, done 1, refused 0, failed 0, lapsed 0`, `requests by kind  witness: …`, `favours held  —` (the step's expectation was updated for the new rows) |

## Manual steps and gaps

- **Ad-hoc commands.** None was needed for any step to pass. For diagnosis only
  (not validation), small `tsx` scripts in `/tmp/ur-scripts/` traced the bot's
  standing, needs, cases and rejections per seed, and a copy of the tree with the
  pre-change engine (`/tmp/ur-base`) gave the baseline per seed.
- **Gaps closed in `src/`.** The coverage losses came from the bot, not the engine.
  - It went hungry because a hunger source counted dates out of season and
    dried fish, which it never buys. Seed 3 then fainted through the elders'
    session (no oath).
  - It took a delivery of 8 dried fish that overloaded it, and then shed its tin
    (no pledge).
  - It asked townspeople for work again before day 30, so the job offers took its
    first weeks (no credit or pledges).
  - It never sued before credit, so a default came too late for a suit.
  - `extend`, `forgive`, `hide_tablet` and `retrieve_tablet` were reached only by
    luck. The bot now does each once, on purpose.
  - `simulate --seed N` exited 2 on request kinds. The kinds are now judged only
    across `--seeds` runs, as §20 says.

## Suggestions

- Add a validation step that runs `simulate --seeds 1-20 --json` and reads
  `requests_by_kind`, `kinds_never_taken`, so the kinds rule has a machine check.
- `find` (0 of 20 done) and `loan` (0 of 15 done) are taken but almost never finished
  by the bot. Targets elsewhere in the city are hard for a view-only bot to locate, and
  a loan needs two witnesses where the borrower is. A scenario test of one of each,
  scripted, would show the path works (the engine table test already does, with a
  placed player).

## For the client agent (additions in this change)

All are additive. Existing actions, events and fields are unchanged.

1. **New `kind` strings** on `here.person.hook.kind`, `requests[].kind` and the `said`
   `request` datum: `give`, `bring`, `deliver`, `read`, `hire`, `work`, `persuade`,
   `cite`, `vouch`, `escort`, `shelter`. Show any kind by its `label` and `goal`.
2. **`here.person.hook`** adds `label`, `goal`, `place`, `qty` and `favour` (the
   favour kind it earns, or null).
3. **`view.requests`** (optional, top level): `{id, person, kind, label, goal, status:
   "taken" | "done" | "failed" | "lapsed", place, target, good, qty, grains, venue,
   remedy}`. The open ones come first. A closed one stays until the dawn after it
   closed.
4. **`view.favours`** (optional, top level): `{id, person, kind, label}`.
5. **`hook_lapsed`** data adds `reason: "lapsed" | "failed"`. Failure is a request
   taken and then failed (persuasion refused, a hidden man found, a delivery lost).
6. **`hook_done`** data adds `favour` (the new favour's id, as in `view.favours`) when one is now owed.
7. **`said`** data carries `favour` (the favour's id) when a favour is called in by
   "work".
8. **Refusal codes** for `answer_hook`: as before (`not_here`, `unknown_target`,
   `already_decided`, `cannot_read`, `not_enough_silver`, `not_enough_goods`), plus
   `closed` (work asked too late in the day to be done by day). A `read` that needs
   a tier the player has not reached refuses with `cannot_read`.
9. **Ending.** Flight candidates now include townspeople the player has helped (a
   favour owed, or two requests done; at most four). They no longer include a
   principal only met (#51).
10. **`people.json`** carries an optional `title` (e.g. Sîn-mudammiq "courier and
    agent"). The bundle does not send it (§3.17 lists the person fields). The view's
    principal `title` stays the role word (#58).

---

# Close-out run (trust, pacing, defects, client adoption)

**Clean start.** The validation ran in fresh data directories under var/everyone/ (the world at 8742 with ur-world, the engine at 8741 with ur-validate), with the shots and the playtest directories deleted first. The operator's server on 8740 (var/shots/data) was not touched.

**Uptime.**
- First gate run: `21:33 up 1 day, 13 hrs, load averages: 9.71 7.53 13.08`.
- Second gate run: `22:10 up 1 day, 13:37, load 8.34 6.69 13.70`.

The machine was loaded, so playtest times are long, at 1445 s for 35 scripts.

## Gates

| Gate | Result |
|---|---|
| `npm test` | pass, 1223/1223 |
| `npm run test:slow` | pass, 9/9 |
| `npm run typecheck` | exit 0 |
| `bin/ur check-content` | 0 errors, 1 warning (silent triggers, as before) |
| `bin/ur texts --check` | exit 0, 0 findings |
| `bin/ur simulate --seed 1` and `--repeat 3` | exit 0; hash 12da5ac0…; 3 runs, all hashes match |
| `bin/ur simulate --seeds 1-20` | **exit 2**. Per-game coverage is full in all 20 games, all ended by flight (68–75 days), but `never taken: shelter` (#59). |
| `bin/ur simulate --seeds 1-20 --reveal` | exit 2 (same cause); heavens spread over 7 values |
| `bin/ur screenshots --out var/everyone/shots` | **54/54** on the second run. The first run failed 02 (the principal title changed to "toll officer and tax collector", #58) and 45 (a stranger is no longer asked to witness), so the manifest and docs were updated. |
| `bin/ur playtest --out var/everyone/playtest` | **35/35** on the second run. The first run failed 9 scripts on the same title change, and `operator-route`/`whole-first-day` on the work answer to a stranger ("no one hiring"). |

## world.validation.md

| Step | Result |
|---|---|
| 1–5 | pass: check-content 0 errors; counts 6/55/46/20/75/16/32/144/45/12/28/167/253; server on 8742; bundle check clean |
| 6–8 | pass, through playtests `opening`, `learning-signs` and `world-evidence` |
| 9 | pass: shekel 8.4 g, hematite weights, Hendursag in the research report |
| 10 | pass: 167 people, 720 beats, 253 spots; output byte-identical to content |
| 11 | pass: 0 findings in 8329 texts; the Ilum-mālik sample matches |

## engine.validation.md

| Step | Result |
|---|---|
| 1 | pass |
| 4 | pass (`npm test`) |
| 5–8 | pass apart from step 8 (`simulate --seeds 1-20` exit 2, #59) |
| 9–18 | pass on 8741: game 2d5709723285d805. Rejections exit 5 (bad_params, unknown_action, stale). Replay ok. Seed 3 saved and ended with a neutral epilogue; coda and audit ok. |
| 19 | pass (screenshots 54/54) |
| 20 | pass |
| 21 | pass with the revised text. G2=016c4fdbcc27692d. The first `work` brings no request (trust); the next game day the witness is asked. Session: "requests heard 1, taken 1, done 1", "requests heard by day 1:1", "friction (0) none". |

## client.validation.md

| Step | Result |
|---|---|
| 1–3 | pass (gates) |
| 4–10 | pass, judged from var/everyone/shots (cast sheets 47–53 are distinct and legible) |
| 11 | **pending**: needs an independent reviewer, and subagents were not allowed in this run |
| 12–35 | pass, through the shipped playtests |
| 36–38 | pass: `first-day`, `whole-first-day` and `operator-route` |
| 39–40 | pass, as before |
| 41 | pass, with the revised prompt "Speak with the toll officer and tax collector" |
| 42–44 | pass: `requests`, `months-on`, `epilogue-people`; sessions 0 refused |

New playtests, all passing:
- `every-request`: 21 kinds, each card shown;
- `dialogue-fit`: 1280×800, 360×740, both at 150 %;
- `favours`;
- `branch`;
- `flight-helped`.

## Session summaries (var/everyone/playtest/data)

- **first-day `09a98a87…`.** Dawn to afternoon of 1/VIII. Found home, took a job, 0 refused. Friction: only "panel opened and closed within 3 s", from the script's speed.
- **whole-first-day `60458dee…`.** 1/VIII to 8/VIII. 0 refused, the same single friction line. Requests heard 0: a stranger on day 1 hears none from Ipiq-Marduk, Erība-Sîn or Awīl-ilim.
- **every-request (loan game) `afea92f8…`.** Requests heard 1 (loan) on day 28.
- **favours `ad475402…`.** Hire: heard 1, taken 1, done 1. Favours used: "Erra-bāni (price)".
- **branch `2400d348…`.** Witness: heard 1, taken 1, done 1, on day 44.
- **flight-helped `d01b2639…`.** Hire done. Favours held: "Erra-bāni will see you get a better price." Reached the flight on 8/III.
- **speak-with-everyone (pt-fix `c9823888…`).** 27 people, "And you?" asked of 25, requests heard 7 (day 0: 4, day 1: 3), 0 refused.

## Pacing (var/everyone/probe/pacing.ts, seed 11)

| Talks per game day | Day 0 | Day 1 | Day 2 | Day 3 |
|---|---|---|---|---|
| 12 | 2 (1 on approach) | 2 | 2 | 0 |
| 30 | 9 (4 on approach) | 2 | 5 | 0 |
| ~163 (everyone) | 45 (26 sellers) | 10 | 34 | 0 |

With the cap of three promises, a typical player hears about two requests a game day.

## Manual steps and gaps

- The probes in var/everyone/probe were used to choose playtest data and to measure pacing. None of them is needed to run a workflow.
- No first-**week**-by-cues playtest exists. The by-cues scripts reach day 2 (8/VIII). Their friction list is not empty: it holds the "panel opened and closed within 3 s" line, which comes from scripted speed. Engine step 21's session reads "friction (0) none".

## Suggestions

- Teach the session friction rule to ignore panels opened by a playtest (the trace knows the source), so scripted runs can read "none".
- Add a `first-week` playtest by cues, through day 4.
