// Full games played by the bot (docs/engine/README.md §20), for `bin/ur simulate` and the tests.
// Pure: no I/O. The caller prints, saves and compares hashes.

// the systems register in their one order (systems/index.ts), whoever imports playGame first
import "./systems/index.ts";
import { Bot, type BotVariant } from "./bot.ts";
import type { ContentIndex } from "./content_index.ts";
import { ActionRejected } from "./context.ts";
import { apply } from "./dispatch.ts";
import { newGame } from "./newgame.ts";
import { apply as applySetup } from "./setup.ts";
import { canonicalHash as stateHash } from "./canonical.ts";
import { ACTION_TYPES, type ActionType, type RawAction } from "./types/actions.ts";
import type { GameEvent } from "./types/events.ts";
import type { GameState } from "./types/state.ts";
import type { View } from "./types/view.ts";
import { viewOf } from "./view.ts";

/** The systems §20 says simulate records. */
export const SYSTEMS = [
  "time and calendar rollover", "weather", "festivals", "movement and carrying", "needs", "house", "donkey", "illness", "trade",
  "haggling", "weights", "spoilage", "credit", "pledges", "edict and legal climate", "tablets", "literacy", "commissions",
  "investigation", "scripted jobs", "errands", "courts", "oaths", "standing bands", "knowledge spread", "combat", "rites",
  "dreams", "fortune rows", "rumours", "foreshadowing", "lessons", "flight", "epilogue", "townspeople",
] as const;
export type SystemName = (typeof SYSTEMS)[number];

export interface GameResult {
  seed: number;
  state: GameState;
  actions: RawAction[];
  days: number;
  cause: string;
  hash: string;
  counts: Partial<Record<ActionType, number>>;
  coverage: Record<SystemName, boolean>;
  rejected: number;
  /** rejections by "type:code" (for tuning the bot; not a failure) */
  rejections: Record<string, number>;
  /** §20 requests by kind, taken and done */
  requests: Record<string, { taken: number; done: number }>;
}

export interface PlayOptions {
  variant?: BotVariant;
  maxActions?: number;
  setup?: Record<string, unknown>;
  /** called after every accepted action (tests: leak audit, conservation) */
  onStep?: (state: GameState, view: View, events: GameEvent[], action: RawAction) => void;
}

const TRIES_PER_STEP = 400;

export function playGame(idx: ContentIndex, seed: number, opts: PlayOptions = {}): GameResult {
  const g = newGame(idx, seed);
  let state = opts.setup ? applySetup(idx, g.state, opts.setup) : g.state;
  const bot = new Bot(idx, opts.variant ?? "standard");
  const actions: RawAction[] = [];
  const counts: Partial<Record<ActionType, number>> = {};
  const seen = new Set<string>();
  const note = (events: GameEvent[]) => {
    for (const e of events) seen.add(e.type);
  };
  note(g.events);
  let rejected = 0;
  const rejections: Record<string, number> = {};
  const max = opts.maxActions ?? 6000;
  while (state.phase !== "ended" && actions.length < max) {
    const v = viewOf(idx, state, { verbs: false });
    let done = false;
    for (let i = 0; i < TRIES_PER_STEP && !done; i++) {
      const a = bot.next(v);
      try {
        const r = apply(idx, state, a);
        state = r.state;
        actions.push(a);
        counts[a.type as ActionType] = (counts[a.type as ActionType] ?? 0) + 1;
        bot.accepted(a, r.events);
        note(r.events);
        opts.onStep?.(state, viewOf(idx, state, { verbs: false }), r.events, a);
        done = true;
      } catch (e) {
        if (!(e instanceof ActionRejected)) throw e;
        rejected++;
        const k = `${a.type}:${e.code}`;
        rejections[k] = (rejections[k] ?? 0) + 1;
        bot.rejected(a, e.code);
      }
    }
    if (!done) {
      bot.stepFailed();
      // the fallback: the one action the situation always allows
      // (a wait is refused while very hungry or thirsty, §7.1: then sleep, or walk on to the next district)
      const exits = idx.districts.get(state.player.district)?.exits ?? [];
      const tries: RawAction[] = state.phase === "flight" ? [{ type: "flight_depart", params: {} }]
        : state.combat?.outcome === "ongoing" ? [{ type: "stance", params: { move: "guard" } }]
        : [{ type: "wait", params: { watches: 1 } }, { type: "sleep", params: {} }, ...exits.filter((x) => (x.mode ?? "walk") === "walk").map((x) => ({ type: "travel", params: { district: x.to } }) as RawAction)];
      let a = tries[0];
      let r: ReturnType<typeof apply> | null = null;
      for (const t of tries) {
        try { r = apply(idx, state, t); a = t; break; } catch (e) { if (!(e instanceof ActionRejected)) throw e; }
      }
      if (!r) r = apply(idx, state, tries[0]);
      state = r.state;
      actions.push(a);
      counts[a.type as ActionType] = (counts[a.type as ActionType] ?? 0) + 1;
      note(r.events);
      opts.onStep?.(state, viewOf(idx, state, { verbs: false }), r.events, a);
    }
  }
  return {
    seed, state, actions, days: Math.floor(state.t / 36), cause: state.epilogue?.cause ?? state.phase, hash: stateHash(state),
    counts, coverage: coverageOf(idx, state, seen, counts), rejected, rejections, requests: requestsByKind(idx, state),
  };
}

/** §20 requests by kind: taken (taken, done, failed or lapsed after taking) and done, in a game's final state. */
export function requestsByKind(idx: ContentIndex, s: GameState): Record<string, { taken: number; done: number }> {
  const out: Record<string, { taken: number; done: number }> = {};
  for (const [id, hs] of Object.entries(s.town?.hooks ?? {})) {
    if (hs.status === "asked" || hs.status === "refused" || hs.unanswered) continue;
    const w = idx.hooks.get(id);
    const h = w ? idx.townspeople.get(w.person)?.beats[w.beat].hook : undefined;
    if (!h) continue;
    const k = (out[h.kind] ??= { taken: 0, done: 0 });
    k.taken++;
    if (hs.status === "done") k.done++;
  }
  return out;
}

/** Which §20 systems a finished game exercised (from its events, counts and final state). */
export function coverageOf(idx: ContentIndex, s: GameState, seen: Set<string>, counts: Partial<Record<ActionType, number>>): Record<SystemName, boolean> {
  const fired = new Set(s.lessons.fired);
  const has = (t: string) => seen.has(t);
  const n = (t: ActionType) => (counts[t] ?? 0) > 0;
  const jobs = Object.values(s.jobs);
  const jobDef = (id: string) => idx.set.jobs.find((j) => j.id === id);
  const foreshadow = new Set(idx.set.rumours.filter((r) => r.foreshadow).map((r) => r.id));
  return {
    "time and calendar rollover": has("month_began"),
    weather: has("weather"),
    festivals: has("festival"),
    "movement and carrying": has("arrived") && has("entered"),
    needs: n("eat") && n("drink") && n("sleep"),
    house: n("repair_house") || has("roof_leak"),
    donkey: has("donkey") || !!s.player.donkey || n("hire") && s.player.hires.some((h) => h.kind === "donkey"),
    illness: has("illness"),
    trade: has("bought") && has("sold"),
    haggling: has("haggle_refused") || s.market.trades.length > 0,
    weights: has("weights_checked") || has("cheated_noticed") || has("false_weights_detected"),
    spoilage: has("spoiled"),
    credit: has("loan_written"),
    pledges: has("pledge_taken") || Object.keys(s.pledges).length > 0,
    // a tablet judged under the edict: a pre-edict date read or heard, a commission's tablet whose date was
    // checked with the elders or a scribe, or a tablet voided by a court
    "edict and legal climate": fired.has("first_pre_edict_tablet") || jobs.some((j) => j.dossier.some((d) => d.method === "check_date"))
      || Object.values(s.tablets).some((t) => t.status === "voided"),
    tablets: has("tablet_received"),
    literacy: has("sign_learned"),
    commissions: has("job_accepted"),
    investigation: has("clue"),
    "scripted jobs": jobs.some((j) => j.status !== "offered" && jobDef(j.job)?.mode === "scripted"),
    errands: jobs.some((j) => j.status === "closed" && jobDef(j.job)?.mode === "errand"),
    courts: has("hearing"),
    oaths: has("oath_ordered") || has("oath_sworn"),
    "standing bands": has("standing_band"),
    "knowledge spread": fired.has("first_rumour_about_player") || Object.values(s.deeds).some((d) => d.known_by.length > 0),
    combat: has("combat_began"),
    rites: has("rite_done"),
    dreams: has("dream"),
    "fortune rows": has("misfortune") || has("windfall") || has("tablet_lost"),
    rumours: has("rumour"),
    foreshadowing: (s.rumours_air ?? []).some((id) => foreshadow.has(id)) || has("ambient") && s.t >= 68 * 36,
    lessons: has("lesson"),
    flight: has("city_empties"),
    epilogue: !!s.epilogue && s.epilogue.lines.length > 0,
    // §24.9: the bot spoke with townspeople and took a request of theirs
    // §20: at least 20 townspeople spoken with, 3 requests taken and 1 done
    townspeople: new Set(s.player.met.filter((id) => idx.townspeople.has(id))).size >= 20
      && Object.values(requestsByKind(idx, s)).reduce((a, k) => a + k.taken, 0) >= 3
      && Object.values(requestsByKind(idx, s)).reduce((a, k) => a + k.done, 0) >= 1,
  };
}

export const ALL_ACTIONS: readonly ActionType[] = ACTION_TYPES;
