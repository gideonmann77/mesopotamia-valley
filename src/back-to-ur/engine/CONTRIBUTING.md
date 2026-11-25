# Adding a system to the engine

The engine (`docs/engine/README.md`) is built in stages. Stage 1 provides the foundations:
randomness, calendar, types for everything, new game, the dispatcher with every action
registered, the view and the leak check. Each later system plugs in **without editing the
foundations**.

## The convention

1. **One new file per system:** `engine/systems/<system>.ts`. At module load it calls
   `registerAction("<system>", { type, handler, available? })` for each action it implements
   (this replaces the `not_implemented` stub), and as needed `registerDawnHook(slot, hook)`,
   `registerWatchHook(hook)` and `registerViewSection(name, fn)`.
2. **One line switches it on:** add `import "./<system>.ts";` to `engine/systems/index.ts`.
3. **Nothing else changes** — except, when the system needs state, its fields (already declared in
   `engine/types/state.ts` for every system) get their real values; a field that is genuinely new is
   added to `types/state.ts` with its initial value in `newgame.ts`.

## What the foundations guarantee

- **Params are validated before the handler runs** (`engine/params.ts`, §17.4 shapes); a handler
  receives well-formed params and checks only preconditions.
- **Phase gates** (`dispatch.ts` `gate`): `game_over`, `wrong_phase` (flight), `detained`,
  `in_combat`. Systems add their own rejections by throwing `ActionRejected(code, message)`.
- **Handlers mutate `ctx.state` freely**: it is a private copy; a rejection discards it, so a
  rejected action changes nothing and consumes no randomness (§4).
- **Time:** spend an action's cost with `advance(ctx, moments)` (`time.ts`), or `passTime` from
  `systems/time.ts` to also emit `time_passed`. Every watch and dawn boundary crossed runs the hooks.
- **Dawn order (§5.2)** is fixed by slot: `rollover`, `weather`, `fortune`, `market`,
  `month_start`, `body`, `spread`, `rumours`, `jobs`, `ending`, `lessons`. Within a slot, hooks
  run in registration order (the order of lines in `systems/index.ts`).
- **Randomness:** `rngFor(ctx, key)` gives the named sub-stream of §4 (keys per day or per action,
  used once); `rngResume(ctx, key)` continues a stream across actions (draw count kept in
  `state.rng`). Draw whether or not the result matters; never vary the number of draws by domain.
- **Events:** `emit(ctx, type, text, data)`; `data` carries only player-visible ids and numbers.
- **Lessons and codex:** call `fireTrigger(ctx, "<§16 trigger>")` where the underlying event
  happens (`lessons.ts`); it fires once, queues the lesson and unlocks codex entries.
- **The view is a whitelist.** `view.ts` builds every section field by field. A system that
  grows a section registers a replacement with `registerViewSection` that also copies field by
  field. `tests/back-to-ur/engine/leak_state.test.ts` plants sentinels in hidden state and must
  stay green; add your system's hidden fields to its `plantHidden`.
- **Purity:** no `node:*` imports, `process`, `Date`, `Math.random` or imports from `content/`,
  `server/` or `cli/` (`tests/back-to-ur/engine/purity.test.ts`).

## Stage-1 systems

| File | Provides |
|---|---|
| `systems/calendar.ts` | dawn slot 1 (`day_began`, `month_began`, `year_began`), slot 2 (weather, `first_rain`) |
| `systems/time.ts` | `wait` |
| `systems/lessons.ts` | `ack_lesson`; the `arrival` trigger at the opening dawn |

Every other §17.4 action answers `not_implemented` until its system registers it.

## Stage 2b systems and the functions later systems should call

- Chance rolls a domain may modify go through `chance(ctx, rng, key, baseBp)` / `odds(ctx, key, base)` in
  `odds.ts`; the heavens system adjusts them with `registerOddsModifier(name, (ctx, key, value) => value)`.
- Debts and tablets: `createDebt`, `writeTablet`, `transferTablet`, `settleDebt`, `extendDebt`, `legallyVoid`
  (`systems/credit.ts`). Standing and witnessed acts: `changeStanding`, `recordDeed`, `learnDeed`, `DEED_DELTAS`
  (`systems/deeds.ts`). Time: `passTime(ctx, moments, text)` (`systems/time.ts`) or `advance` (`time.ts`).
- Money and goods only through `systems/ledger.ts` (`moveSilver`, `moveBarley`) and `systems/inventory.ts`
  (`addGoods`, `removeGoods`, `takeFromLot`), so both ledgers stay balanced (property-tested).
- Literacy: `learnSign`, `exposeSign`, `checkTiers` (`systems/literacy.ts`).

## Stage 2b part 2: commissions, law, standing, combat — functions later systems should call

| File | Provides |
|---|---|
| `systems/standing.ts` | `STANDING_DEEDS` (§12.2 rows), `band`, `atLeast`, `atMost`; the dawn spread (`spread/<d>/<deed>`); `firstContact`; `identifyPlayer(ctx, deed, victim)` for unwitnessed acts (odds key `deeds.identify_player`); `hearOwnDeed`; `gateDelay` and the garrison gate (odds key `standing.false_charge`) |
| `systems/law.ts` | `openCase(ctx, {claimant, defendant, kind, grains, statement_true, capital?, venue?, tablet?, job?, deed?, text?})` — **open a case against the player** (summons; a capital charge detains him); `hear`, `judge`, `collectFine`, `releaseSeizure`, `fillSlots` (fill any template's slots), `venueFor`, `nextSessionDay`, `sessionHere`, `orderDiff`, `PENALTY`; actions sue, appear, swear, refuse_oath, settle, accept_offer, pay_fine; the creditor's suit on a defaulted debt; payment at the debtor's door |
| `systems/jobs.ts` | `offerJob(ctx, job)`, `receiptFor`, `isActive`; actions accept_job, decline_job, investigate, demand, seize, request_order, search, return_job, denounce; errand goals (after-action hook) and offers on triggers (trigger listener) |
| `systems/combat.ts` | `startFight(ctx, opponent \| ROBBER, attackedFirst, weapon?)` — **start a fight** (robbers of fortune row F9 call it with `ROBBER`); `npcMove`, `HIT`, `playerVigour`; actions attack, stance, after_combat |
| `systems/talk.ts` | the `talk` action; `meet`; `newsHooks` (a rumour system adds lines for topic `news`) and `workHooks` |

- **Award or remove standing:** `changeStanding(ctx, faction, delta)` now, or `recordDeed(ctx, {kind, deltas, victim?, witnesses?, victimAware?})` to apply when known (`systems/deeds.ts`); `learnDeed` adds a knower.
- **End the game by death:** `playerDies(ctx, "death_wound" | "death_sentence", text)` (`systems/needs.ts`).
- **Hooks added to the foundations (additive):** `registerAfterAction({name, run(ctx, type, params, before)})` in `registry.ts` (run by `dispatch.ts` after an accepted handler) and `registerTriggerListener(name, fn)` in `lessons.ts` (called once when a trigger first fires).
- **Odds keys added:** `court.tell_detected` 3000, `court.witness_lies` (100 − honesty) × 40 (+3000 bribed), `court.npc_false_oath` (100 − piety) × 100, `court.composition` 5000, `deeds.identify_player` §12.3, `standing.false_charge` 1000, `jobs.scribe_fresh_clay` 5000, `jobs.examine_fresh_clay` 3000, `combat.flee` 6000 (−2000 at vigour ≤ 2), `combat.speak` (100 − temper) × 50.
- **Streams:** `job/<instance>`, `court/<case>` (resumed), `combat/<combat>/<round>`, `spread/<day>/<deed>`; not listed in §4 and filed: `spread/<day>/<deed>/identify`, `court/gate_<seq>`, `court/order_<seq>`.
