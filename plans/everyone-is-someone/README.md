# Everyone is someone

## Plan

**Goal.** You can talk to everyone in the town, and everyone has a name and a storyline,
built from the historical record where it allows and filled in from the period where it
does not. The world spec for this is `docs/world/townspeople.md` and its three district
files (167 people). The engine spec is `docs/engine/README.md` §3.20, §3.21 and §24,
and the client spec is `docs/client/README.md` (And you?, requests, info card).

**Steps.**

1. **Spec.** Reconcile the world files with the engine (the 37 change items and the 3
   naming decisions of `townspeople.md`). Write engine §3.20 (townsperson), §3.21
   (spot) and §24 (townspeople), and the client additions.
2. **Content pipeline.**
   - `tools/content/townspeople-convert.ts` with `townspeople-lib.ts`.
   - Schemas `townspeople.schema.json` and `spots.schema.json`.
   - The `townspeople` check of `check-content` (check 11).
   - The townspeople's texts in `bin/ur texts --check`.
3. **Engine.**
   - Beat selection; presence from hours, spots and changes.
   - Talk: greet, news, self ("And you?"), work and ask_about, with knows, ties and
     neighbour mentions.
   - Requests as structured kinds mapped onto the existing systems: `answer_hook`,
     the after-action and watch hooks, and lapse at dawn.
   - The view's `district.people` and `here.person.hook`; the bundle; the epilogue line.
   - Leave the principals' systems unchanged: N1, household budgets and `wouldBorrow`
     skip townspeople.
   - The bot talks to townspeople and takes requests; simulate's coverage item
     `townspeople`.
4. **CLI.** `bin/ur people [--district D] [--day d/M/Y] [--person ID] [--json]`, and the
   townspeople met and requests in `bin/ur session`.
5. **Close-out.** All gates, the validation steps added to both workflows, then this
   record.

**Verification (hardcoded tests).**

| Test file | What it covers |
|---|---|
| `tests/back-to-ur/content/townspeople_convert.test.ts` | the converter's parsers |
| `check.test.ts` | the townspeople checks |
| `texts.test.ts` | the townspeople's texts |
| `real_content.test.ts` | the real content |
| `tests/back-to-ur/engine/townspeople.test.ts` (19 tests) | see below |
| `tests/back-to-ur/cli/people.test.ts` | `bin/ur people` |
| `session.test.ts` | the session additions |
| `bundle.test.ts` | the bundle |
| `full_game.slow.test.ts` | coverage, through `SYSTEMS` |

The engine test file covers:
- the index;
- where a townsperson is;
- before the first beat and after death or departure;
- in the city;
- spots reachable on foot;
- greet, news and self;
- every person × every day not bare;
- kin mentions;
- view fields;
- requests (asked, taken, done, reward, refused, lapsed, loan consent); not a flight candidate;
- leaks (sentinels in future beats, `at_end`, secrets, voice and hook texts, across
  view, events and bundle);
- the perf budget;
- the epilogue;
- N1 untouched.

**Validation scenarios.**
- `docs/world/world.validation.md` (steps 1–11; steps 10–11 are new).
- `docs/engine/engine.validation.md` (steps 1–21; steps 20–21 are new).

## Summary

**Outcome.** Completed for the engine, content, CLI and spec. The client's controls and
presenters for the new action and events are left to the client agent, because this
change was not allowed to edit `src/back-to-ur/web/`. Four web tests and one typecheck
error fail until that is done (see Gaps).

**Issues encountered.**
- `places.md` machine-table Goods cells were overwritten by an earlier script. 20 rows
  were restored from the transcript copies.
- Five `events.ts` reporters pointed at unnamed figures. They now point to townspeople.
- 15 hours put people in shut places. They were moved to spots outside.
- Two research-note codes (`N:attested_people_of_ur`, `N:ordinary_lives_and_names`)
  were missing from the topic table in `docs/world/README.md`. As a result, the source
  lines of every person citing them (141 citations in the world files) read "research
  notes on …". The topics were added.
- The fixed tie wording "drinks at bēltāni's (" was cleaned up in the converter.
- The `here.empty` test used the quay booths, which now always have someone at them.
  It was moved to the Reed Boat.

**Gaps found.**
- **Client.** `answer_hook` and the four `hook_*` events need a control and presenters
  in `src/back-to-ur/web/`. The exact list is in validation-results.md.
- **Hooks reduced to plain talk.** 199 of 372 hooks are plain talk. They give items,
  hire services through a person, read aloud for someone, persuade, or cite a rumour
  or law. They are listed in `plain-hooks.md`. Filed as an issue.

**Decisions.**
- **Townspeople and the principals' systems.** Townspeople are indexed in `idx.people`
  (so lookups by id work) but not in `idx.set.people`, so every system that chooses
  from the cast stays principals-only.
- **Answering a request.** It is an action of its own (`answer_hook`, cost 1 moment),
  as §24.5 says. A `job` hook is marked taken when the commission is offered.
- **`bin/ur people`** places people as a fresh game would, with no request answered.
- **`said.alt`.** The first written line is used once the latest request at or before
  the beat is taken.
- **A first beat after the start** means "not yet in Ur".

**Validation results.** See `validation-results.md`.

---

# Client half (plan)

**Goal.** The browser game draws, names and voices everyone the view sends; every gate back to
clean. Spec: `docs/client/README.md` §2.8, §5.3, §5.4, §5.7, §5.9, §7.1, §7.2, §10, §11, §12
(the client agent edits it as the operator's delegate for client matters).

**Changes (client only: `src/back-to-ur/web/**`, `tests/back-to-ur/web/**`, the playtest and
screenshot harness in `cli/`, `docs/client/`).**

1. *Everyone drawn is someone.* Remove the anonymous passers and their quality step, and every
   other unnamed figure (court folk, quarry gangs, sowers, reapers, ploughmen, threshers,
   shaduf men, boat crews, the festival crowd and the procession's anonymous members). Figures
   come only from `view.district.people`: at their spot's tile, at a place's door, inside a
   place, or near an open place, never two on one tile, never on a door, stepping aside for the
   player. A figure is built from `looks` (new `figureFromLooks`), principals from their role.
   Idle behaviour from `activity` and role; reduced motion honoured. The procession and the
   fields' work are carried by the named people present.
2. *Everyone can be spoken to.* Names from the bundle's `townspeople`; prompt "Speak with
   {name}, {title}" when met, "Speak with the {role noun}" when not; only the inspector's prompt
   before the toll is paid; Tab cycles by distance; click walks and opens talk.
3. *Talk.* "And you?" always; requests as a clear choice in the person's words with what it
   involves, `answer_hook` or the right panel pre-filled; refusals explained; `about` names as
   links to an info card; the `hook_*` presenters (notices, Commissions lines).
4. *Info card and People view.* A per-game journal (built from the events and views the client
   has seen) feeds the info card and a new People panel (`P`).
5. *Tables, typecheck, shot 02, the Codex glow in shot mode, playtests, the trace.*
6. *Look at it.* New shots (crowds, conversation, info card, cast sheets by district and a
   side-by-side sample) and a shipped dev route `/#cast`.
7. *Play it.* New playtests: the route speaking to everyone, one request of each kind, three
   townspeople across months, the ending's townspeople line.

**Verification (hardcoded, `tests/back-to-ur/web/`).** `tables.test.ts`, `panels.test.ts` (the
new action and events); `townsfolk.test.ts` (names, prompt words, the toll rule, figures from
looks, distinctness by district, tile assignment, idle acts); `journal.test.ts` (journal from
events and views, People view and info card models); `talk.test.ts` (And you?, request choices,
refusal words); `trace.test.ts` (new records); `figures.test.ts` (passers gone).
**LLM-verified:** the screenshots (crowds compose, people distinct and legible), in
`verification.md`.

**Validation scenarios.** `docs/client/client.validation.md` (whole, from scratch; step 11
pending); `docs/world/world.validation.md` steps 6–8, 10–11; `docs/engine/engine.validation.md`
steps 4 and 19.

## Client half — summary

**Outcome.** Completed, apart from step 11, which still needs an independent review. All the
client-side gates are green: npm test 1188, typecheck 0, screenshots 54/54 and playtest 30/30.
Two gates are red, both engine/bot work: `test:slow` (3 of 9 fail) and `simulate 1-20`
(exit 2; oaths are not exercised on seeds 8 and 9). Both are filed as #56.

**Built.**
- No anonymous figures: every figure comes from `view.district.people`.
  - Principals vary by their index in the district.
  - There are idle acts by trade, and the procession is made of the named priests present.
  - One figure per tile, and figures yield to the player.
- Prompts, Tab and click lead to talk. "And you?" is always offered.
- Requests are a "Yes, {label}" / "Not now" choice, built from the hook's own words.
  - There are words for every engine kind.
  - Refusals are explained in plain words.
- `about` names link to the info card.
- One quiet presenter for the `hook_*` events.
- Commissions gains "Asked of you in the town" with goal lines.
- A per-game journal feeds the info card and the People view (`P`).
- Cast sheet (`/#cast`, shots 47–53).
- Frame stats in the hook.
- Playtests 27–30, with the new harness steps `speak_around` and `advance`.
- Docs: client §2.8, §2.10, §5.2–§5.9, §7.1, §7.2, §11, §12 and §14, and validation section H (steps 39–44).

**Issues encountered and decisions.**
- The client's street-presence rule diverged from the engine's (#57).
- The journal took the month's day as the game day (#57).
- The talk fold hid "And you?" (#57).
- Content defects in spots, looks and requests (#54).
- The view lacks people met; `bin/ur people` shows a raw id (#55).
- A game day is a quarter of a month, so "three months" in playtest (c) is about 17 game days.
- TDD lapse: `journal.ts` was written before its test, and the test then caught a real bug.

**Validation.** See `validation-results.md` → "Client half".

# Close-out: trust, pacing, defects, client adoption (plan and summary)

**Plan.** Finish the feature for the operator to play:
- **Client adoption** of the engine additions:
  - the request card;
  - "Asked of you in the town" and "Owed to you" built from the view;
  - lapsed, failed, dropped and refused shown;
  - favours used in trade, reading and the court;
  - the flight with helped townspeople;
  - the journal built from `people_met` (#55).
- **Defects** #54, #57, #55, #47; decisions on #48 and #58.
- **First contact:**
  - the trust rule (`needs`) and when a request is raised (engine §24.5.6);
  - at most three promises, with `drop`;
  - pacing measured.
- **New playtests** and screenshots.
- **Validation:** the world, engine and client workflows from a clean start (client step 11 pending, as before).

**Validation scenarios:** `docs/world/world.validation.md`, `docs/engine/engine.validation.md`,
`docs/client/client.validation.md` (step 11 pending).

## Close-out summary

**Outcome.** Mostly complete. One gate is red: `simulate --seeds 1-20` exits 2 because `shelter` is never taken (#59). Per-game coverage is full in all 20 games. Client validation step 11 is still pending (it needs a fresh reviewer).

**Built.**
- **Trust and pacing (engine §24.5.6).**
  - `needs` (known / standing / owed / introduced), with converter defaults by kind.
  - Requests are raised on "And you?", on work, or after the third talk. Sellers and beggars ask on approach.
  - At most three promises at once, and `answer_hook drop`.
  - New view data: `requests` (asked / refused, reason, words, dates, rewards), `favours[].how`, `people_met`, and the `favour_used` event.
- **Requests said in the person's voice** (§24.5.3 "Spoken"). A cite names its rumour, and goods take articles.
- **The work fallback never sends a stranger to the player's household** (§17.4).
- **Client.**
  - The request card (what / cost or risk / in return / where).
  - Commissions has "Asked of you" (deadline, reward, "Let it go") and "Owed to you" (how).
  - The favour line before a purchase in the trade panel, and the favour used before the bought line.
  - Witnesses are named at the hearing, with "as he promised".
  - Flight rows show why and the answer; a man who will come stays listed.
  - The journal is derived from the view, with no localStorage (#55).
  - Dialogue: Tab enters the band, the focus is kept, the list scrolls (desktop) or the sheet scrolls (narrow) (#57).
- **Content (#54).** 23 spots moved off floors and door fronts, 4 overflow spots, look tokens fixed, schedules untangled. New check-content rules mean none of these classes can recur.
- **#47.** An errand's quantity is counted across buys. Cards and the opening thought step back while a panel is open.
- **Bot.**
  - It drops its oldest promise after two days.
  - It asks again a man who held a request back.
  - It makes one street ask an afternoon from day 20.
  - It takes an errand or find only with the target in the district.
- **CLI.** `session` shows requests heard by day, favours used and the person trace. `people` shows names and the trust rule. The playtest `expect in_view`.
- **Playtests 31–35:**
  - `every-request`: 21 kinds, including job and loan;
  - `dialogue-fit`: 1280×800, 360×740, both at 150 %;
  - `favours`;
  - `branch`;
  - `flight-helped`.

**Issues encountered.**
- The trust rule cut the bot's request coverage sharply, and four rounds of bot tuning followed. `shelter` is still never met by chance (#59).
- Principal titles (#58) changed the toll inspector's prompt to "toll officer and tax collector". The playtests, shots and client step 41 were updated.
- Shot 45 and engine step 21 assumed a stranger is asked to witness. They now use standing, or a later day.

**Decisions** (in the spec, and to confirm in #61):
- #48: doors tried means only `closed` rejections; "entered and left" is confirmed; documented events have no readings.
- #58 items 3–4.
- Narrow dialogue scrolls as a whole.
- Bot rules.

**Validation.** See `validation-results.md` → "Close-out run".
