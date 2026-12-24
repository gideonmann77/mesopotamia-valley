# Progress

- 2026-11-22: Research complete (four reports in `reports/`). Specs written and reconciled (`docs/README.md`, `docs/engine/`, `docs/world/`, `docs/client/`). Plan `plans/first-playable/` started: stage 1 (foundations) in progress.
- 2026-11-23: Integration second half: `bin/ur playtest` (8 scripts) plays the first minutes, reading, commissions, court, fight, offering, sleep and month change, districts, credit form, keyboard-only, 360 px, reload and the ending; 20+ defects found by play fixed. All automated checks green. Open: client validation steps 11, 19, 22, 29, 32–34; world step 7 (#32); credit borrower (#33); dialogue words (#34); visual polish and contrast check (#35).
- 2026-11-23: Integration close. #32–#34 fixed and closed. 22 playtest scripts cover client steps 12–35 and world steps 6–8 (22/22 pass). Shots carry DOM marks (37/37 ok). World 9/9 and engine 19/19 pass. Client: all steps but 11 pass (5 partial; 4, 6, 7 weak). Open: client step 11 (fresh reviewer), #35 visual and panel design, #37 tablet slot rendering, #38 designer-note event texts.
- 2026-11-23: Text, tablet and art pass. #37, #38, #39 and #41 closed with evidence. `bin/ur texts` added (2596 strings, 0 findings). Two-reading tablets. Bluer night, roof seams and wall variation fixed, vignettes follow the watch, C7 furnished. Manifest is 40 entries. Run of record: client steps 1–10 and 12–35 pass, 947 tests, playtest 22/22, screenshots 40/40. Open: client step 11 (independent review), #35, #40.
- 2026-11-23: Newcomer-clarity pass from the step 11 review. The review passed and is recorded. Ten fixes:
  - measures taught and glossed;
  - the player marked;
  - need marks redrawn and labelled;
  - corner labels;
  - evidence cards and tooltips;
  - plain source lines checked by `texts --check`;
  - trade panel clarity;
  - dialogue hints and the prompt hidden behind panels;
  - epilogue sentences and art leftovers;
  - stable ids in playtests.

  Run of record: every client step passes, 1000 tests, playtest 23/23 (new `first-contact`), screenshots 40/40. Screens 02, 03 and 05 changed, so step 11 should be re-reviewed. Open: #35, #40, #42, #43, #44.

- First-session pass (partial): session recording and `bin/ur session`; talk never says nothing
  (#40 readings voiced); doors answered before they are tried; readers-only tablet asks; the first
  day as errands with a guide label. Validation steps 36–38 added; step 36 fails (filed). Not yet
  a run of record.
- 2026-11-23: First-day pass. #45 fixed. The playtest harness now taps keys instead of holding them, and fast tests are capped at 400 actions while whole games run in `test:slow`.
  - Built: the opening thought; errand markers with "Now:"; one clickable guide (home in the evening); Commissions goal lines; Ask about… limited to real subjects; `leave_word` and the master's whereabouts at a private door; event readings voiced (#40).
  - Three cue-only playtests: `first-day`, `whole-first-day` (day 2 at the school: a lesson errand and a loan asked) and `operator-route`.
  - Gates fixed: the dialogue kept only the last line of a reply; report ids leaked in reading data; the bot treated errands as commissions (#49); `leave_word` was unreached.
  - Run of record: steps 1–10 and 12–38 pass; 1062 tests; slow 9/9; simulate 1–20 exit 0; screenshots 42/42; playtest 26/26.
  - Open: step 11 (independent review), #47, #48, and the earlier #35, #42, #43.
- 2026-11-23: Everyone is someone (`plans/everyone-is-someone/`). 167 townspeople with names, hours, looks and dated storylines (720 beats, 249 spots) are converted from `docs/world/townspeople*.md`.
  - Engine: §24 presence, greet/news/self ("And you?"), knows, tie and neighbour mentions, requests (`answer_hook`, `hook_*` events) mapped onto loans, jobs, trade, errands, witness, quarrels, reports, redemption and rites, the view and bundle fields, and an epilogue line.
  - The bot talks to townspeople and takes requests; simulate coverage now has `townspeople`.
  - `bin/ur people` and session additions.
  - Gates: check-content 0 errors; texts 0 findings; test:slow 9/9; simulate 1–20 exit 0; engine validation 1–3, 5–18, 20–21 pass; world 1, 4, 5, 9–11 pass.
  - Waiting on the client agent (web edits were out of scope): the `answer_hook` control, the four `hook_*` presenters, townspeople names and the first lit prompt. Until then, 4 web tests, 1 typecheck error, screenshots 40/42 and playtest 18/26 fail.
  - Filed #50 (plain-talk hooks), #51 (flight candidates), #52 (stale world counts), #53 (player names clash).
- 2026-11-23: Everyone is someone, client half (`plans/everyone-is-someone/`).
  - Every figure is a named person with an act.
  - Built:
    - talk to anyone with "And you?";
    - requests as clear choices (all engine kinds, the hook's own words);
    - info cards and a People view (`P`) from a per-game journal;
    - requests in Commissions;
    - cast sheet `/#cast`.
  - Run of record:
    - client steps 1–10 and 12–44 pass;
    - 1188 tests;
    - typecheck 0;
    - screenshots 54/54;
    - playtest 30/30 (new: speak-with-everyone, requests, months-on, epilogue-people);
    - world 6–8 and 10–11 pass; engine 4 and 19 pass.
  - Red, engine side (#56): test:slow 6/9, and simulate 1–20 exits 2 (oaths not exercised on seeds 8 and 9).
  - Filed #54 (content), #55 (view/tools), #56 (gates), #57 (client discrepancies, fixed, plus a clipped 9th choice).
  - Open: step 11.
- 2026-11-24: Everyone is someone, request kinds (#50) (`plans/everyone-is-someone/`).
  - Hooks: 199 plain talk of 372 became 34 of 376. 342 (91.0%) can be done. No person
    is left without a request the player can do (44 before).
  - New kinds (give, bring, deliver, read, hire, work, persuade, cite, vouch, escort,
    shelter), favours, failure and lapse reasons, and branches.
  - New view fields: `label`, `goal`, `requests`, `favours`.
  - CLI: `bin/ur people` shows kind, label and where. `bin/ur session` shows requests
    by status and kind, and the favours held.
  - Simulate reports requests by kind.
  - Also fixed: #51, #52, #53, and the Sîn-mudammiq title.
  - Bot fixes: hunger sources, overload, suits, re-asking, and four actions once each.
  - Run of record:
    - 1188 tests; typecheck 0; slow 9/9;
    - check-content 0 errors; texts 0 findings;
    - simulate 1–20 exit 0, every kind taken;
    - engine steps 1–18 and 20–21 pass; world steps 1–5 and 10–11 pass.
  - Filed #58 (spec decisions to confirm).
- 2026-11-24: Everyone is someone, close-out (`plans/everyone-is-someone/`).
  - Trust rule (§24.5.6) and pacing: at most three promises, with drop.
  - Requests are said in the person's voice.
  - Client adoption: the request card, Asked of you and Owed to you, favour lines in trade and court, flight rows, and the journal derived from the view.
  - Fixed #47, #54, #55 and #57; decided #48 and #58. All are closed with evidence.
  - Playtests 31–35.
  - Gates: npm test 1223, slow 9/9, typecheck 0, check-content 0 errors, texts 0, screenshots 54/54, playtest 35/35.
  - Red: simulate 1–20 exits 2 because shelter is never taken (#59).
  - Open: #59, #60 (small defects), #61 (spec decisions to confirm), and client step 11.
- 2026-11-24: Calm interface (operator's second session plus twelve film findings). There is one view at a time and no cards: the log, the word line and lines above heads replace notices. Conversations take one band whose lists change in place, with "And you?" and "Ask about…" answers in the speaker's voice. A small record mark replaces evidence words. The here view comes from the engine's verbs, and one click on the food mark eats. Talking never moves the player or scrolls the page. #59 and #60 closed with evidence; #62–#69 filed. Run of record:
  - npm test 1299; slow 9/9; typecheck 0; check-content 0 errors; texts 0 findings;
  - simulate 1–20 exit 0; screenshots 59/59; playtests 39/39 (new `session-shape`, `calm-viewports`);
  - client validation 1–10 and 12–49 pass; step 11 pending a fresh reviewer.
- 2026-11-24: The originals (`plans/original-artifacts/`). 329 originals behind the game's citations, reached from the "From the record" popover's one new control, the codex's "The originals", the tablet viewer's real example and the ending's record pages; 77 openly licensed pictures (30.4 MB) with CREDITS.md; texts moved by script from the research notes. World-file corrections filed as #73. npm test 1407; check-content 0; texts 0; playtests `originals`, `originals-viewports` pass.
- 2026-11-24: The first day, for real (operator's sessions S1/S2) plus the Pack view. Errands are spoken with "New task" sub-lines; the engine ranks the guide (here-and-now, home at evening); the tin buyer calls out and his usual hours are on the card; goals count what is carried and Amat-Ninsun is handed the bread and beer (and serves supper); Sleep first at home in the evening; the redeem-your-father's-tablets errand; the Pack view (`I`, corner button, strip silver). Run of record: npm test 1412; slow 9/9; typecheck 0; check-content 0 errors; texts 0; screenshots 75/75; playtests 40/42 then the affected 8/8; **simulate exit 2 (shelter never taken, #74)**; client validation not walked in full. Filed #70, #71, #72, #74.
- 2026-12-24: **Streets of Ur (v2), first day.** A first-person 3D open-world Ur in `src/ur-3d` (three.js, Rapier, Vite), specs in `docs/v2`, on branch `streets-of-ur`. Playable end to end; validation has never passed; too slow on the operator's laptop. Summary in `plans/streets-of-ur/README.md`. Open: #77–#82. Unfinished fixes on branch `streets-of-ur-wip`.
