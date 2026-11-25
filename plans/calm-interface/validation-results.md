# Validation results — calm interface

Run on 2026-11-24 on branch `game/first-playable`, with nothing committed. Ports used:
8870–8889. `var/played-build` was not touched.

**Output paths.** The plan named these paths, so they replace the workflow's `var/shots`
and `var/playtest`:

- screenshots: `var/calm/shots`
- full playtest: `var/calm/playtest`
- final-build re-checks: `var/calm/final-pt`

**Machine.** It slept between about 02:30 and 07:40. `uptime` read 32.8 just after it
woke and 4.67 at the end.

## Gates (final source)

| Gate | Result |
|---|---|
| `npm test` | 105 files, **1299 passed** |
| `npm run test:slow` | **9/9**: the bot reaches the ending; money is conserved, the leak audit is clean, replays are exact, coverage is full, and `dismiss` is reached |
| `npx tsc --noEmit -p .` | 0 errors |
| `bin/ur check-content` | 0 errors; 1 warning (the silent triggers, as before) |
| `bin/ur texts --check` | 8988 texts, 0 findings |
| `bin/ur simulate --seeds 1-20` | **exit 0** (`var/calm/sim10.out`): all 20 games end by flight and none has a system not exercised. Every request kind is taken: shelter 4/4, redeem 2/2, trade 10/10. #59 closed. |
| `bin/ur screenshots --out var/calm/shots` | **59/59 ok**: `ok: true`, 0 failed actions, 0 console errors, no overflow. `29-rite-b` is identical to `28-rite-a` and its heavens differ. |
| `bin/ur playtest --out var/calm/playtest` | **39/39 pass** |

The full playtest ran on the build before the last two client fixes: the short portrait
caption, and lines kept clear of a side view. After those fixes, these playtests were
re-run on the final build and all pass (`var/calm/final-pt`): `session-shape`,
`calm-viewports`, `dialogue-fit`, `first-minutes`, `first-day`, `keyboard-only`,
`opening` and `narrow`. The screenshots above are from the final build.

## `docs/client/client.validation.md`

| Step | Result |
|---|---|
| 1 `npm test` | PASS: 1299 tests, none skipped |
| 2–3 Screenshots and report | PASS: 59 entries, 58 PNGs plus the game-only `26b`, `ok` true, `overflow` empty everywhere (after the caption fix). Path is `var/calm/shots`, as above. |
| 4–9 Visual judgment | PASS, by eye on the shots touched by this change (03, 25, 33, 54–58) and spot checks of 02, 08, 12. Palette, walls, people and tablets are unchanged by this change. |
| 10 Record marks | PASS. In 03, 25, 32 and 55 every name plate or entry carries a record mark, and its meaning is on hover (57). No evidence words appear on the play surface. |
| 11 Learnable | **PENDING**: it needs a fresh reviewer, as the plan said. |
| 12–35 Live play | PASS through the playtests that cover each step (`covers client:12…35`), all passing |
| 36 First day by the cues | PASS: `first-day` (51 s), then `whole-first-day` and `operator-route` |
| 37 The session reads clean | PASS (see note). In `first-day` and `whole-first-day`: traded, ate and found home all yes; real time 0:51 and 1:20. In all three games the only friction line is "panel opened and closed within 3 s" (the scripts' speed): no repeated refusal, no talk that said nothing, no client error, nothing entered and left with nothing shown. |
| 38 Doors and talk answer | PASS through `operator-route` |
| 39–40 Everyone is someone (shots 42–53) | PASS by eye. These shots are unchanged in kind. |
| 41–43 | PASS: `speak-with-everyone`, `requests`, `months-on` and `epilogue-people` |
| 44 Sessions clean | PASS: the games of 41–43 list no client error, no repeated refusal and no talk that said nothing |
| 45 Session-shape | PASS (see below) |
| 46 The calm picture | PASS: 56, 54, 55, 57 and 58 judged against §13 C1–C2 |
| 47 Talking never moves or scrolls | PASS: `session-shape` (1440×685) and `calm-viewports` (1440×685, 1280×720, 1024×640, 360×740) |
| 48 Here, eat and sleep | PASS: `session-shape` and `needs-and-sleep`. The rest/sleep and refusal rules are also in the engine tests. |
| 49 Only those in reach | PASS: `session-shape` covers the house doorway, the Fish Steps, the map's "You are here" and the guide. The seal is in an engine test and `session-shape`. |

**Note on step 37.** Step 37 also expects `operator-route` to list "doors tried while
closed". It no longer does: a shut door now answers before it is tried, which is what
step 38 requires. The two steps contradict each other, so I filed #69. Every other part
of step 37 passes.

**Pass rule.** Steps 1–10 and 12–49 pass. Step 11 is pending a fresh reviewer.

### Step 45 in detail (final build, `var/calm/final-pt`)

- Calm counters were 0 at every check: scroll_max, dismissals, reopens and talk_moves.
- Six conversations each took 0 moments: Bēltāni, Abum-kīma-ilim, Sîn-rēmēni,
  Abum-waqar, Amat-Ninsun and Mattatum.
- In the trace:
  - notices: 64, of which 50 went to the log, 8 were lines above a head and 6 were word
    lines;
  - lessons: 8;
  - cards: 0;
  - views opened: dialogue 12, place 6, trade 2, give 1, map 1, rite 1, log 1.
- For comparison, the operator's session had 60 notices, 2 cards and 5 lesson bubbles,
  and he clicked × 20 times and the ground 23 times.
- Three "Ask about…" answers. Each is in the speaker's own voice and useful:
  - Abum-kīma-ilim: "Dried fish is worth twice at Sippar; I buy at 30 grains a basket at
    the steps."
  - Abum-waqar: "A 60-kurru boat with crew hires for 30 grains a day; a reed boat into
    the marsh for 6."
  - Bēltāni, asked about Ipiq-Marduk: "He is the toll officer and tax collector. You will
    find him at The King's Toll at this hour."

## Manual steps

These were all done during development, and each was turned into a test, playtest step or
spec line before the final run:

- Probes in `var/calm/tmp/` read engine behaviour:
  - the hire and dismiss path;
  - redeem, shelter and trade coverage;
  - the find and errand greeting;
  - the death timing in the `endings` setup.
- One Playwright probe (`var/calm/tmp/kb.mjs`) found that Enter on a focused button was
  eaten by the world's `E`. That is now a main.ts rule plus a spec line in §6, and
  `keyboard-only` covers it.
- One Playwright probe (`var/calm/tmp/log.mjs`) found that the `58-log` shot crashed
  because the log view had no book. The fix is in shots.ts.

None of these is needed to run the validation.

## Validation improvements

- Step 37 versus step 38: see #69.
- Steps 2–3 hard-code `var/shots`. Allowing `--out` explicitly would avoid substitutions
  like this run's.
- `25-codex` cannot show an *inferred* entry with its actions: the greeting unlocks only
  attested entries and About-this-game ones. The row now asks for the History page, with
  each entry's mark.

## Additional scenarios

- Two lessons from one speaker in one reply (homecoming plus the rain). This was caught
  only by `first-day`. A web unit test now covers it (`lessonHolds`), and the joined-line
  behaviour is in the §7 spec.
- A line spoken while a side view (log, codex) is open must stay outside the view. Only
  the `58-log` shot shows this today.

## Process improvements

- The full playtest takes about 25 minutes. Re-running only the failing scripts on each
  fix (`bin/ur playtest a b c`) and the full set once at the end worked well.
