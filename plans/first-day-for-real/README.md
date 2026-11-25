# The first day, for real

The operator played two sessions on 2026-11-24 (`427e3f98daa5773d`, 1440×754, seed
3123123111; `7a582f6daf4aaf71`, 1212×655, seed 1255692989). The frame-by-frame review is
`var/film/2026-11-24-analysis.md`. In neither did he sell his tin, sleep, or finish the
first-day errands; in the second he never found home. Both ended on the evening of day 1
after long pauses over panels that did not say what to do next. The pillar "a new player
should be trading within five minutes" is not met for a real player. This change makes
the first day carry a real player to a sale, a meal, home and sleep by what people say.

## What changes (spec first, then src)

A. The first day (priority).

1. **Spoken errands.** An errand given is a `said` line of its giver in the open
   conversation, in his words, with a quiet sub-line naming the task (engine §16, client
   §5.4, §7.2). The homecoming plays as a conversation with Amat-Ninsun: she knows him,
   the roof, the dead under the floor, where he sleeps, then what the house needs
   (engine §16 `homecoming` sequence; world `lessons.md`, `jobs.md`).
2. **The guide is computed by the engine** (`view.guide`, engine §16 "The guide"): only
   errands that can be done here and now; a need already met is not pursued; evening and
   night lead home; each open errand carries its `next` opportunity text; the client says
   why when the lead changes, and the evening line says the way home.
3. **The tin sale is findable.** Sîn-rēmēni's hours and the House of the Quay buying tin
   (world `people.md`, `places.md`) make one stable "usually" line; the buyer calls out
   when the player passes in buying hours (world `jobs.md` `call`); "Sell your tin" is the
   first choice when talking to him; every first-day card names one place and hour that
   match the giver's words.
4. **Every Buy and Sell ends in a visible result**; an `overloaded` purchase is a plain
   refusal with its reason, never an accepted action that bought nothing (engine §16
   refused attempts); the trade view preselects the item an errand asks for; radio
   groups always have a selection.
5. **Errand goals count what is carried** (`have` goals) and a `give` verb at home hands
   Amat-Ninsun the bread and beer; lesson prices are generated from goods data; the toll
   is said one way in speech and on the button.
6. **Sleep**: lessons that arrive under a modal scene wait for it to close (the cause of
   the missing bedtime lesson); at home from evening the here view opens with "Sleep
   until dawn" first; abroad at evening the word line and the guide lead home, and at
   night someone in the street says so.
7. **Redeem your father's tablets**: Amat-Ninsun's confession opens an errand (world
   `jobs.md`), marked in Tablets & debts.
8. **Proof**: a new playtest that plays day 1 at 1212×655 by what is said on screen and
   the guide alone; regressions that replay both recorded sessions' first minutes.

B. Conversation quality (9–15) and C. views and layout (16–19): see the item table in
the summary below for what each became.

## Verification

- Hardcoded (vitest, RED first): engine tests replaying the two saved sessions
  (`tests/back-to-ur/fixtures/sessions-2026-11-24/`): the silent purchase, the guide at
  the review's cited frames, the spoken errands, the homecoming conversation, `have`
  goals, the give verb, the redeem errand, prices from data, stub endings; client pure
  modules (guide presenter, deferred lessons, trade result line, card "usually" line).
- Playtests (`bin/ur playtest`): new `40-said-on-screen` (1212×655, no Tasks, log or map)
  and `41-recorded-routes` (the first three minutes of each recorded route);
  `25-whole-first-day` made to follow the guide.
- LLM-verified: frames of the first-day route at 1212×655 and 1440×754, judged by eye.

## Validation scenarios

- `docs/client/client.validation.md` in full, from scratch (step 11, the independent
  newcomer review, recorded as pending), updated for what changed.
- Gates: `npm test`, `npm run test:slow`, `npm run typecheck`, `bin/ur check-content`,
  `bin/ur texts --check`, `bin/ur simulate --seeds 1-20`,
  `bin/ur screenshots --out var/day1/shots`, `bin/ur playtest --out var/day1/playtest`.

## Summary (after implementation)

**Outcome.** Part A done and proven by the new playtest `said-on-screen` (1212×655, by what
is said on screen and the guide alone: toll → errands spoken → tin sold where the guide leads
→ homecoming conversation → bread and beer bought and handed over → supper → Sleep first at
home in the evening → dawn of day 2 at home). Parts B and C partly done (table below). Added
on the operator's later request: the Pack view (inventory). See `validation-results.md` for
the gate run of record.

| Item | What it became |
|---|---|
| A1 spoken errands | Errands are the giver's `said` lines with a "New task: …" sub-line; homecoming is a conversation with Amat-Ninsun |
| A2 guide | Engine-ranked `view.guide` (engine §16): here-and-now and wanted first, home at evening; `why` said once on change; evening line says the way home; night street word |
| A3 tin findable | `call` (the buyer calls out within 4 tiles once a watch); `usually` line on the card; "Sell your tin" first in his talk; Sîn-rēmēni buys at the House of the Quay in the afternoon |
| A4 Buy/Sell result | Overloaded buy is a refusal with its reason; every Buy/Sell ends in a result line |
| A5 goals | `have` counts carried and eaten; `give` with `job` and the `give_errand` verb (said inside the conversation); prices in lessons from data; toll said one way |
| A6 sleep | Lessons held under scenes; Sleep first at home from evening; bedtime lesson fires and is spoken |
| A7 redeem | `job.errand_redeem_tablets` from `first_secret:person.amat_ninsun`; returns the copper bowl and two tablets; Tablets & debts marked |
| A8 proof | `40-said-on-screen`; `first-day` / `whole-first-day` follow the engine's guide; engine replay tests of both saves (`first_day_real.test.ts`) instead of a `41-recorded-routes` playtest |
| B9 favour lead-ins | Lead-in only with content |
| B11 transcript | Kept across side views |
| B12 voice | "As I said" on a repeated "And you?"; the rest open (#71) |
| B13 king's tablet | Read aloud; no Break/Hide; first choice says why |
| B14 stranger | First talk raises only no-risk requests |
| B15 role word | One role word per person (title ≤ 3 words, else role) in prompts and in what people say |
| C16 here view | Verbs first, numbered, duplicates named, no "Nobody is here" above verbs; rite lines printed once |
| C17 map | Pulse on "You are here" and the guide target; cloth shortened |
| C18 layout | Popover beside its mark; camera passes top/bottom edge by the chrome; bump thought; guide label steps below the word line and bubbles; label/"You" collisions open (#71) |
| C19 person card | Never "not spoken" mid-conversation |
| Pack view | `I`, the Pack corner button, the strip's silver; silver, carried goods with load, plain line and where sold, load and carriers, worn, tablets, "At your house" |

**Issues encountered.** (1) `playGame` behaved differently by importer: hook registration
order follows import order; fixed in `simulate.ts`, the general problem filed as #70.
(2) Lessons' `{price:}` slots and sign meanings carried designer notes into play; world text
fixed. (3) The machine's load average reached 20–78 during runs (other work on the host);
playtests were rerun after it fell. (4) Another agent changed `artifacts.json`, `shots.json`
and the client spec's shot table concurrently; I left its work alone.

**Gaps found.** Filed: #70 (hook order), #71 (findings left open), #72 (spec decisions to
confirm), #74 (simulate exits 2: shelter never taken, cause not identified).

**Validation results.** See `validation-results.md`: all gates pass except `simulate` (exit
2, #74); the plan's playtest `said-on-screen` passes; the full client validation was not
walked by hand. TDD lapses: the supper, the hand-over in conversation, the corner/silver
wiring of the Pack view and some playtest/script edits were written before their test (the
supper test was then seen RED by reverting the code).

**Decisions.** The supper: the bread errand's returns are eaten at once ("You eat a flat
bread and drink a bowl of beer with Amat-Ninsun."). The Pack view shows where a good is sold
only from an open errand's `usually` line (the bundle does not say who buys what). No Drop
(the engine has none).
