# Engine and server — Validation Workflow

This workflow confirms that the engine and server described in
[`README.md`](README.md) work end to end: content validates, the rules are
deterministic, hidden state stays on the server, the heavens behave as specified,
a full game reaches the ending, and the HTTP API serves and persists games. It uses
only commands that ship with the project (`bin/ur …`, `npm test`, `npm run test:slow`). The
end-to-end validation with the drawn client is
[`../client/client.validation.md`](../client/client.validation.md); this one covers
the engine element.

## Preconditions

- Run from the repository root. Node.js 22 is installed and `npm install` and
  `npx playwright install chromium` have been run once (the setup in `src/README.md`).
- Port 8741 is free.
- A scratch data directory that does not exist yet: `/tmp/ur-validate` (it is
  created by `serve`). If it exists from an earlier run, use a new name and
  substitute it below.
- Steps 9–17 need two terminals: terminal A runs the server, terminal B runs the
  other commands.

## Steps

1. **Command surface.** Run `bin/ur --help`.
   - *Expected:* exit 0; the help lists `serve`, `simulate`, `screenshots`,
     `check-content`, `play` and `replay`.

2. **Content validates.** Run `bin/ur check-content`.
   - *Expected:* exit 0; the last line reads
     `checked <F> files, <N> entities: 0 errors, <W> warnings` with F ≥ 15
     (one file per content kind in README §3). No `ERROR` lines. Any `WARN` line is
     read and judged harmless (for example, none should be the barley-anchor
     warning of README §3.4).

3. **Sign names are real Unicode.** Run `bin/ur check-content --json`.
   - *Expected:* exit 0; in the JSON, `checks.unicode.checked` is greater than 0
     and `checks.unicode.errors` is 0. (The deliberately broken fixtures in step 4 prove
     the check can fail.)

4. **Fast test suite.** Run `npm test`.
   - *Expected:* exit 0, no failures or errors. The vitest output includes the test
     files for RNG, calendar, every system, actions, determinism and
     conservation properties, purity, the hidden-state leak test, heaven
     indistinguishability, content fixtures and the server (README §22).

5. **Statistical test of the heavens.** Run
   `npm run test:slow`.
   - *Expected:* exit 0. The heaven statistics test (README §22.1) passes for all
     seven conditions and six measures. It may take several minutes; it must finish
     within 20 minutes.

6. **A full game reaches the ending.** Run `bin/ur simulate --seed 1`.
   - *Expected:* exit 0. The summary shows days played between 69 and 76, a cause
     of ending `flight` (or a death cause), a final state hash, and a coverage table
     in which every system listed in README §20 is marked exercised. The summary
     does not name the heaven, the end day or the legal climate.

7. **Determinism.** Run `bin/ur simulate --seed 1 --repeat 3`.
   - *Expected:* exit 0; the three runs print the same final state hash as step 6,
     and the tool reports that all repeats match.

8. **Robustness across seeds.** Run `bin/ur simulate --seeds 1-20`.
   - *Expected:* exit 0; twenty summaries, each reaching an ending with full
     coverage, then `requests by kind, across 20 games (taken/done):` with every kind
     of README §24.5.1 but `talk` taken at least once (no `never taken:` line). Run `bin/ur simulate --seeds 1-20 --reveal` and check by eye that
     the heavens drawn include `silent` and at least three different domains, and
     that end days fall in 68–75.

9. **Start the server (terminal A).** Run
   `bin/ur serve --port 8741 --data-dir /tmp/ur-validate`.
   - *Expected:* content check passes silently, then the line
     `listening on http://127.0.0.1:8741`. Leave it running.

10. **Create a game (terminal B).** Run
    `bin/ur play --url http://127.0.0.1:8741 new --seed 7`.
    - *Expected:* exit 0; prints a game id (16 hex characters) and a view summary:
      month VIII, day 1, dawn, year 10 of Samsu-iluna, the player at the toll station
      with the scenario's silver (5,760 grains) and the tablet of the king among the
      tablets held, `seq` 0. Note the game id as `GID`. Then run
      `bin/ur play --url http://127.0.0.1:8741 act GID '{"type":"talk","params":{"person":"person.ipiq_marduk","topic":"show_pass"}}'`.
    - *Expected:* exit 0; the events include a `lesson` event for
      `lesson.kings_tablet`; the view shows it pending, watch still `dawn`, `seq` 1.

11. **The view keeps hidden state hidden.** Run
    `bin/ur play --url http://127.0.0.1:8741 audit GID`.
    - *Expected:* exit 0 and `audit ok`. Then run
      `bin/ur play --url http://127.0.0.1:8741 view GID --raw` and read the JSON:
      no key named `heaven`, `end_day`, `climate`, `truth`, `secrets`, `traits`,
      `authenticity`; standing appears only as band words.

12. **The content bundle keeps hidden content hidden.** Run
    `bin/ur play --url http://127.0.0.1:8741 content`.
    - *Expected:* exit 0; the summary lists counts for districts, places, people,
      goods, months, year names, signs, codex entries, laws, rites, remedies, powers
      and lessons, all greater than 0; the scenario appears only as the player's name,
      allowed names and their meanings; there is no entry for jobs, rumours, reports or events; tablet
      templates appear only as `id`, `kind`, `loan_type` and `slots` (no lines; README §4); no codex entry marked as a spoiler (README §3.17). `bin/ur play … content --raw` shows sign entries with
      only `id`, `glyph`, `tier` and `order`. The `audit` in step 11 also checked the
      bundle.

13. **Apply actions.** Run
    `bin/ur play --url http://127.0.0.1:8741 act GID '{"type":"wait","params":{"watches":1}}'`.
    - *Expected:* exit 0; events include `time_passed`; the new view shows watch
      `morning` and `seq` 2. Then apply
      `'{"type":"ack_lesson","params":{"lesson":"lesson.kings_tablet"}}'`.
    - *Expected:* exit 0; `lesson.kings_tablet` is no longer pending; `seq` is 3.

14. **Rejections change nothing.** Run
    `bin/ur play --url http://127.0.0.1:8741 act GID '{"type":"buy","params":{"good":"no_such_good","qty":1,"haggle":0,"weights":"theirs"}}'`,
    then `… act GID '{"type":"fly","params":{}}'`, then
    `… act GID '{"type":"wait","params":{"watches":1},"expect_seq":0}'`.
    - *Expected:* each exits 5 and prints an error body: the first with a code
      from README §17.4 (`unknown_target` or `bad_params`), the second
      `unknown_action`, the third `stale`. `bin/ur play … view GID` still shows
      `seq` 3 and watch `morning`.

15. **Games list.** Run `bin/ur play --url http://127.0.0.1:8741 list`.
    - *Expected:* `GID` is listed with phase `play` and its day label.

16. **Saves persist across restarts.** Stop the server in terminal A (Ctrl-C) and
    start it again with the same command as step 9. In terminal B run
    `bin/ur play --url http://127.0.0.1:8741 view GID`.
    - *Expected:* the same view as after step 13 (`seq` 3, watch `morning`).

17. **Saves replay exactly.** Run `bin/ur replay /tmp/ur-validate/saves/GID.json`.
    - *Expected:* exit 0 and `replay ok <hash>`.

18. **A simulated game is playable on the server.** Run
    `bin/ur simulate --seed 3 --save-to /tmp/ur-validate`, then
    `bin/ur play --url http://127.0.0.1:8741 list`.
    - *Expected:* `simulate` exits 0 and prints `saved <id>`; the list, which the
      running server rescans on every call, shows that id with phase `ended`;
      `bin/ur play … view <its id>` shows an epilogue with neutral lines (counts and
      sums, no adjectives, no mention of gods' favour) and the coda entry; `bin/ur
      play … audit <its id>` prints `audit ok`. The epilogue says nothing about the
      heaven or about whether any claim was really sound, void or false.

19. **Screenshots run.** Stop the server in terminal A. Run
    `bin/ur screenshots --out /tmp/ur-shots`.
    - *Expected:* exit 0; one PNG per manifest entry in
      `src/back-to-ur/web/shots.json` except entries with `capture: false`, plus
      `report.json` and `index.html`. In `report.json` (README §2.1), `ok` is `true`;
      every shot has `failed_actions` 0; the second shot of the rite pair has
      `same_pixels_as.identical` `true` and `heavens_differ` `true`. (Judging the
      images is the client validation's job.)

20. **Everyone is someone (README §24).** Run
    `bin/ur people --district karum --day 1/VIII/10`, then
    `bin/ur people --person person.abum_waqar`.
    - *Expected:* both exit 0. The first prints The Quay at each of the six watches;
      at dawn it lists principals (Ipiq-Marduk at The King's Toll) and townspeople,
      each townsperson with his title, where he stands (a place, a door or a spot in
      words), an evidence mark and source, his situation and his three lines; no line
      shows a raw id where a name belongs except in `request` and `ties` designer
      text. The second prints Abum-waqar's hours, ties, five beats and his end.

21. **Talk with a townsperson on the server.** In terminal A start the server again
    with the command of step 9. In terminal B run
    `bin/ur play --url http://127.0.0.1:8741 new --seed 11` and note the id as `G2`.
    Then apply in turn (`bin/ur play --url http://127.0.0.1:8741 act G2 '<json>'`):
    `{"type":"leave","params":{}}`,
    `{"type":"enter","params":{"place":"place.boat_landing"}}`,
    `{"type":"talk","params":{"person":"person.abum_waqar","topic":"greet"}}`,
    `{"type":"talk","params":{"person":"person.abum_waqar","topic":"self"}}`,
    `{"type":"talk","params":{"person":"person.abum_waqar","topic":"work"}}`,
    `{"type":"wait","params":{"watches":5}}`, `{"type":"wait","params":{"watches":1}}`,
    `{"type":"wait","params":{"watches":1}}`,
    `{"type":"talk","params":{"person":"person.abum_waqar","topic":"work"}}`.
    - *Expected:* each exits 0. `people here` after the enter includes
      `person.abum_waqar@place.boat_landing`; the greeting is "Mind the steps, they are
      wet, like everything I own."; `self` answers in his own words; the first `work`
      makes no request (a witness is asked only of a man met on an earlier day, README
      §24.5.6: he says he has nothing and points elsewhere); the waits bring the
      morning of the next game day (8/VIII), with him back at the landing; the second
      `work` makes his request (to stand witness). `bin/ur play … view G2 --raw` shows
      `here.person.hook.id` `hook.abum_waqar_1` (kind `witness`) and, in
      `district.people`, his entry with `name`, `title` "boat-owner", `looks`, `met`
      true and his `situation`.
    Then apply `{"type":"answer_hook","params":{"hook":"hook.abum_waqar_1","choice":"take"}}`.
    - *Expected:* exit 0; the events are `hook_taken` and `hook_done`;
      `bin/ur play … audit G2` prints `audit ok`. Stop the server in terminal A and run
      `bin/ur session G2 --data-dir /tmp/ur-validate`: the summary reads
      `townspeople met  Abum-waqar`, `requests  heard 1, taken 1, done 1, refused 0,
      failed 0, lapsed 0`, `requests by kind  witness: heard 1, taken 1, done 1, …` and
      `favours held  —`.

## Pass criteria

All 21 steps pass in order, with no command other than those written above and no
manual editing of data or saves. If any step needed an extra command (an ad-hoc HTTP
call, a hand-written script, deleting or editing a file to make it pass), that is a
gap to close in `src/` before validation counts as passing.

## Notes for the runner

- Steps 6–8 and 18 exercise the same engine as the server; a mismatch between a
  simulated hash and a replayed save hash is a determinism defect.
- The heaven is printed only by `simulate --reveal` (step 8). It must not appear in
  any output of `serve`, `play`, `replay` or `screenshots`, nor in
  `/tmp/ur-validate/logs/ur.log`; spot-check the log by reading it.
