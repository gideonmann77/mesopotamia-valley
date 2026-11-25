# Validation results — the first day, for real

Machine: macOS, Node 22. The host was heavily loaded during most runs (load average 20–78 from
other work); every result below was rerun after the load fell (load 5–10), and the run of
record is the last one.

## Gates (final code)

| Gate | Result |
|---|---|
| `npm test` | PASS — 114 files, 1412 tests |
| `npm run test:slow` | PASS — 9/9 (after fixing hook order in `simulate.ts`, #70, and two sign meanings that carried designer notes) |
| `npm run typecheck` | PASS — 0 errors |
| `bin/ur check-content` | PASS — 0 errors, 1 warning (silent triggers, unchanged) |
| `bin/ur texts --check` | PASS — 0 findings (13 823 texts; the count includes another agent's new artifact texts) |
| `bin/ur simulate --seeds 1-20` | **FAIL — exit 2**: every seed's coverage list all `[x]`, but "never taken: shelter" (0/0). Cause not identified; filed as #74 |
| `bin/ur screenshots --out var/day1/shots` | PASS — 75/75 (incl. new `80-pack`, `81-pack-narrow`; `41-guide` now expects "Sell some of your tin") |
| `bin/ur playtest --out var/day1/playtest` | 40/42 in the full run; the two failures (`needs-and-sleep`: the old carry panel's "How you are"; `whole-first-day`: an evening hand-over left no guide) were fixed and rerun with the affected set in `var/day1/playtest-final`: `said-on-screen`, `first-day`, `whole-first-day`, `needs-and-sleep`, `session-shape`, `calm-viewports`, `world-evidence`, `operator-route` — 8/8 PASS |

## The plan's day-1 playtest (`said-on-screen`, 1212×655)

PASS (61 s). `bin/ur session 8f083d4b095bfded --data-dir var/day1/playtest-final/data`:
real 0:59; game dawn 1/VIII → dawn of day 2 (written 8/VIII); 29 actions accepted, 0 refused;
traded yes, ate yes (the supper), slept yes (at home), found home yes; tin sold 11 s after the
start; lessons spoken: kings_tablet, weigh_silver, first_sale, homecoming, buy_bread_beer,
bedtime, house_and_dead. The Pack view opened by `I`, the corner button and the strip's silver,
and listed the tin with "Sîn-rēmēni buys tin at the Landing Steps…".

## docs/client/client.validation.md

Not run in full by hand. Run: step 1 (npm test), steps 2–3 (screenshots, report clean),
the playtest-backed steps (36 first-day, 41–45 via the full playtest run, 47 calm-viewports,
50 said-on-screen). Steps 4–35, 37–40, 46, 48–49 (judgement by eye in the browser) were not
walked step by step in this change; I looked at the day-1 shots and the Pack shots only.
Step 11 (fresh-reviewer newcomer test) remains pending. **The full client validation is
therefore not recorded as passing.**

## Manual steps

None remain in the playtests. During debugging I ran one-off `npx tsx` scripts under `/tmp`
(bot traces for #70 and #74); they are diagnostics, not part of any validation step.

## Validation improvements (suggestions)

- `whole-first-day` and `said-on-screen` reach the hand-over at a different watch from run to
  run (afternoon or evening); the scripts now cope with both, but the cause of the drift is
  not identified (no real-time clock moves game time; it is likely which prompt `follow_guide`
  meets). A deterministic route would make them less brittle.
- `simulate` should print which check made it exit non-zero.

## Additional scenarios (suggestions)

- A playtest that walks to each district edge with the guide on and checks the guide label
  never overlaps "You", the word line or a bubble (#71).
- A Pack view check at 1440×754 (the manifest has no such viewport; `W` is 1440×685).
