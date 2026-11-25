# Calm interface

The operator's second play session (17 minutes, `var/analysis/session2.txt`, trace
`var/traces/3aad1e42fdeec137.jsonl`) found four things: too many windows and pop-ups
("Listen, then" → pop-up is very confusing); the player is moved when entering talk;
activity versus talking controls are tricky; "attested" everywhere makes the screen busy.
The trace shows 60 notices, 2 cards and 5 lesson bubbles; 20 clicks on × and 23 on the
ground to close things; the dialogue closed and reopened at every sub-choice; the player
walked one tile right after a conversation opened (walk keys were live under the band).

## Spec first (written before code)

- `docs/client/README.md`: new §5.0 "One calm screen" (rules 1–8); §5.1 one view at a
  time; §5.2 strip (market-day date, sun-path, today, log, menu; food mark eats); §5.3
  doors as lines, second `E` leaves word, prompt words; §5.4 conversation (transcript,
  lists in place, greeting first, no Greet, inline tablet); §5.5 favour price in the pan,
  buy and eat; §5.9 record mark and popover, About the record; §6 key and pointer map;
  §7 lessons spoken, no cards; §7.1/§7.2 tables; §10 plain refusals; §11 hook `calm`
  counters, `converse` step, `session-shape` playtest; §12 shots 54–58 (viewport W
  1440×685); §13 C1–C2.
- `docs/engine/README.md`: `approach` greets; talk costs (§17.4.1: greet/self/show free,
  three free questions per person per watch); ask-about topics with labels and voiced
  answers, "As I said"; `here.verbs` by dry run; `buy` with `eat`; meals; `need_low` says
  where to eat; `rest`/`wait` stop on a low need; ambient lines once per action; household
  met from the start; errand goals count only a buy that bought; no errands past the toll
  (#60); `first_evening_home` trigger; codex `ask` field.
- `docs/world/`: `codex.md` "Heard in the town" (ask words and heard lines; askable
  entries without a line are in the codex from the start); `townspeople.md` "Knows" item
  numbering and the "Knows, spoken" voicing rule; `lessons.md` `lesson.bedtime`.
- `docs/client/client.validation.md`: steps 2, 3, 10, 13–15, 26, 41 updated; new
  section I (45–48).

## Changes (test-first)

Engine: talk.ts/town.ts/talk_more.ts (approach greet, costs, topics, voice, repeats),
new `engine/voice.ts` (pure voicing rule), view.ts (`here.verbs`, `topics`, `free`,
household met), needs.ts (need_low text, rest/wait stop), trade.ts (`eat`), jobs.ts
(errand goal on refused haggle; errands past the toll), time.ts (ambient dedupe),
lessons trigger `first_evening_home`. Content converters: codex-convert (heard),
townspeople-convert (knows numbering). `bin/ur texts --check` extended.

Client: panels/host.ts (one view, back stack, preventScroll, reopen counter),
game.ts (walk keys blocked under any view, held keys released, `E` with nothing in
reach opens here view, presenters to log/word line/lines above heads, lesson ack at
once, door second `E`), ui/dialogue.ts (transcript, in-place lists, caption, inline
tablet), ui/talk.ts (no Greet, topics from the view, costs), ui/overlay.ts (word line,
lines above heads, no cards), new ui/record.ts and ui/log.ts, ui/frame.ts (date dots,
sun-path, today, log, menu, food eats), panels/place.ts (here view from `here.verbs`),
ui/errors.ts (no prefix), CSS (body fixed), main.ts corner buttons (keeping the
other agent's hooks). Trace calls kept everywhere (`tracer.*` unchanged).

Playtest runner: hook `calm` counters, `expect.calm`, `converse` step; new playtests
`session-shape` (1440×685) and `calm-viewports`; existing scripts updated where they
clicked cards, Greet or "Understood".

Also: #59 (simulate shelter), #60 (serve --help, favour in the pan, errands past the
toll).

## Verification

- Hardcoded: vitest for the engine rules (talk cost, approach greet, voicing over every
  person, no stubs, verbs, meals, rest stop, errand bug, dedupe, household met) and the
  pure client modules (time words, date words, record meanings, errors); Playwright
  browser tests for scroll/walk-under-band/one view.
- LLM-verified: screenshots 54–58 and the session-shape report's answers judged by eye.

## Validation scenario

`docs/client/client.validation.md` in full, from scratch (step 11 recorded as pending:
it needs a fresh reviewer), with the gates `npm test`, `npm run test:slow`,
`npm run typecheck`, `bin/ur check-content`, `bin/ur texts --check`,
`bin/ur simulate --seeds 1-20`, `bin/ur screenshots --out var/calm/shots`,
`bin/ur playtest --out var/calm/playtest`.

## Coordinator's film findings (added mid-change)

A frame-by-frame reconstruction of the session (`var/film/3aad1e42fdeec137/analysis.md`)
added twelve items. Each is now in the spec, a test and a playtest:

| # | Finding | Spec | Test / playtest |
|---|---|---|---|
| 1 | `E` on someone outside an open place sent leave+enter: player set at a door, camera jumped; arrows walked under the band | client §5.3 reach (only open places stepped into/out of on the tile; never through a door; a thought otherwise); §5.0 rule 3 "the view fits" (camera frames the player at 40 %) | `reachToTalk`, `cameraTarget` (web/calm.test.ts); `talk_moves` counted from the `E` press; session-shape holds arrows under the band |
| 2 | "Here" listed someone at the door | client §5.3 | `presentPeople` (web/calm.test.ts, RED then GREEN) |
| 3 | Eating undiscoverable; rest ran into a faint | engine §7.1 (rest begun very hungry with food in hand refused) | engine calm.test.ts; food mark eats (needs-and-sleep, session-shape) |
| 4 | Lesson bubble moved onto strangers | client §7 lessons and speakers | `speakerAmong` (web/calm.test.ts) |
| 5 | Request made and left in one reply | engine §17.4.1 (a question answered with a request takes no time) | talk_says_something.test.ts |
| 6 | "Show my seal" → "I have no seal of my own." | engine §17.4.1 `show_seal` is the player's seal | talk_says_something.test.ts |
| 7 | Map: red block, no "you are here" | client §5.8 | session-shape (`you-are-here`, no `.plan-cloth` after 0.9 s) |
| 8 | Choices and here view clipped at 685 px | client §5.0 rule 3 "the view fits" | `all_in_view` in calm-viewports (4 viewports) and session-shape |
| 9 | Red Sleep in the morning | client §5.0 rule 3 (Sleep only when it can be done) | web/calm.test.ts |
| 10 | "You meet X" late; Evening line twice; notices column | met → log; no notices; log merges a watch's identical lines | web/calm.test.ts presenters |
| 11 | Night crossing silently jumped the date | engine §6 `travel` row | movement.test.ts; thought in the client |
| 12 | One clear "next" pointer | client §5.3 guide (already one label) | session-shape `[data-id=guide]` |

The cli audit failure (`forbidden key "household"`) was the bundle key colliding with a
hidden-state key: the bundle now sends `scenario.household_people` (#64).

## Summary (after implementation)

**Outcome.** The change is complete. All gates are green:

- `npm test`: 1299 passed
- `npm run test:slow`: 9/9
- typecheck: 0 errors
- `check-content`: 0 errors
- `texts --check`: 0 findings
- `simulate --seeds 1-20`: exit 0
- screenshots: 59/59
- playtests: 39/39

Client validation passes steps 1–10 and 12–49. Step 11 waits for a fresh reviewer. See
`validation-results.md`.

**Issues encountered (fixed in this change):**

- Engine:
  - The client greets with `approach`, but errand and find goals counted only `talk`.
    Spec and src are fixed (#67, filed for confirmation).
  - Two lessons from one speaker in one reply overwrote each other. They now join in one
    line.
  - A rest refusal for hunger hit a grievously wounded man, who cannot eat. The refusal
    now applies only when he can eat or drink.
- Client:
  - Enter on a focused button was taken by the world's `E`.
  - A tablet shown while another view was open replaced that view; it is now a line.
  - Lines above heads were squeezed at the screen's edge (`width: max-content`) and
    went under side views.
  - The `58-log` shot crashed.
  - The portrait caption was clipped. It is now its first phrase, ≤32 characters.
- Bot (#59 closed):
  - It now seeks out the shelter, redeem and trade requests.
  - It argues one claim without tablets until an oath is seen.
  - It dismisses its first hire by the hire's own id.

**Gaps found (issues filed):**

- #67: errands met by the greeting. Confirm the reading.
- #68: off-scale paddings remain (39) after the spacing pass.
- #69: client validation step 37 contradicts step 38.
- Earlier in the change: #62–#66.

**Decisions:**

- Spacing rhythm (design-lint finding). `index.html` has no inline styles, so the finding
  did not apply to it. In the stylesheets:
  - every `gap` is now on the 4/8/12/16 scale;
  - a choice and its hint sit 4 apart, items 8;
  - sections are 16 apart (12 in short or narrow windows): transcript and choices, and
    the here view's people (now a list of their own) and its verbs.
- The narrow strip shows the watch word, as §5.2 asks.
- The narrow date is a market day ("The 8th · …").
- At 125 % and 150 % text the band may take up to 75 % of the window, in two columns.
- On phones the choices are compact, one per line.

**Validation results:** `validation-results.md`.
