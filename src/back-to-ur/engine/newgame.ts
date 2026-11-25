// new_game(content, seed) (docs/engine/README.md §4, §3.16): the scenario's start, plus the hidden
// facts drawn on their streams — heaven (§14.1), end day (§15.1), legal climate (§9.6).

import { absoluteTime } from "./calendar.ts";
import type { ContentIndex } from "./content_index.ts";
import { ActionRejected, rngFor, type Ctx } from "./context.ts";

import { renderTablet } from "./tablet_render.ts";
import { runDawn } from "./time.ts";
import { DOMAIN_IDS, type SignToken, type TabletSpec } from "./types/content.ts";
import type { GameEvent } from "./types/events.ts";
import type { GameState, Heaven, LegalClimate, NpcState, Tablet, TabletSeal } from "./types/state.ts";

export interface NewGameOptions {
  /** the protagonist's name: the scenario's name or one of names_allowed (§3.16) */
  name?: string;
  /** §14.5: force the heaven (tests and tools/ only; the server never passes it) */
  heaven?: Heaven;
}

/** Hidden draws at game start, each on its own stream (§4). */
export function drawHidden(seed: number): { heaven: Heaven; end_day: number; climate: LegalClimate } {
  const ctxLike = { state: { seed } } as unknown as Ctx;
  const h = rngFor(ctxLike, "heaven");
  const heaven: Heaven = h.below(10000) < 3500 ? "silent" : DOMAIN_IDS[h.below(6)];
  const end_day = 68 + rngFor(ctxLike, "ending").below(8);
  const l = rngFor(ctxLike, "legal");
  const climate: LegalClimate = {
    edict_at_ur: l.chance(8000),
    rebel_dates: l.chance(6000) ? "accepted" : "doubted",
    renewals: l.chance(5000) ? "new_debt" : "look_through",
    crown_review: l.chance(5000) ? "reviewed" : "left",
  };
  return { heaven, end_day, climate };
}

function npcState(idx: ContentIndex, id: string): NpcState {
  const p = idx.people.get(id)!;
  return {
    alive: true, fled: false, detained: false, ill: null, pledged_to_player: false, in_combat: false,
    savings_grains: p.household.savings_grains, barley_sila: p.household.barley_sila,
    bribed: [], secrets_discovered: [], mentioned_deeds: [], health: 100, work_level: "none", hurt: 0, false_oath_days: [],
    owned_by_player: false,
  };
}

/** Create the tablets of a spec (count copies) in state; used by new_game and later by setup grants. */
export function writeTablets(
  idx: ContentIndex, state: GameState, spec: TabletSpec, player: { name: string; name_signs: SignToken[] },
): string[] {
  const tpl = idx.templates.get(spec.template);
  if (!tpl) throw new Error(`tablet spec: unknown template ${spec.template}`);
  const { lines, errors } = renderTablet(idx, tpl, spec.slots, spec.date, player);
  if (errors.length) throw new Error(`tablet spec ${spec.template}: ${errors.join("; ")}`);
  const seals: TabletSeal[] = (spec.sealed_by ?? []).map((s) => {
    if (typeof s !== "string") return { owner: null, formula: s.formula, genuine: true, signs: s.signs ?? [] };
    if (s === "player") return { owner: "player", formula: state.player.seal.formula, genuine: true, signs: state.player.seal.signs };
    const p = idx.people.get(s);
    return { owner: s, formula: p?.seal?.formula ?? "", genuine: true, signs: p?.seal?.signs ?? [] };
  });
  const sums: Tablet["sums"] = { silver_grains: 0, barley_sila: 0, goods: [] };
  const parties: Record<string, string> = { ...(spec.parties ?? {}) };
  for (const [slot, type] of Object.entries(tpl.slots)) {
    const v = spec.slots[slot];
    if (v === undefined) continue;
    if (type === "sum_silver" && typeof v === "number") sums.silver_grains += v;
    if (type === "sum_barley" && typeof v === "number") sums.barley_sila += v;
    if (type === "good" && typeof v === "string") sums.goods.push({ good: v, qty: 1 });
    if (type === "person" && typeof v === "string" && spec.parties === undefined) parties[slot] = v;
  }
  const ids: string[] = [];
  for (let i = 0; i < (spec.count ?? 1); i++) {
    const n = (state.counters.tablet ?? 0) + 1;
    state.counters.tablet = n;
    const id = `tab_${n}`;
    const location: Tablet["location"] = spec.kept === "carried" || spec.kept === "person" ? "held" : "stored";
    state.tablets[id] = {
      id, kind: tpl.kind, template: tpl.id, date: { ...spec.date }, parties, witnesses: [...(spec.witnesses ?? [])], seals,
      sums, loan_type: tpl.loan_type ?? null, due: null, clauses: [],
      envelope: { present: spec.envelope.present, intact: spec.envelope.intact, matches_inner: true },
      condition: spec.condition, status: "valid", location, holder: spec.holder,
      kept_at: spec.kept === "house" ? "house" : spec.kept === "carried" ? null : (spec.at ?? null),
      authenticity: "genuine", tells: [], lines: structuredClone(lines), damaged_signs: [], uncollectable: false,
      facts_read: {}, heard: [], slots: { ...spec.slots },
    };
    ids.push(id);
  }
  return ids;
}

/** Build state_0 and the opening events. Throws ActionRejected("bad_params") for a name not allowed. */
export function newGame(idx: ContentIndex, seed: number, opts: NewGameOptions = {}): { state: GameState; events: GameEvent[] } {
  if (!Number.isSafeInteger(seed) || seed < 0 || seed >= 2 ** 32) throw new ActionRejected("bad_params", "seed must be an integer 0 ≤ seed < 2^32");
  const sc = idx.set.scenario;
  let name = sc.player.name;
  let nameSigns = sc.player.name_signs;
  if (opts.name !== undefined && opts.name !== sc.player.name) {
    if (!sc.player.names_allowed.includes(opts.name)) throw new ActionRejected("bad_params", `name must be ${[sc.player.name, ...sc.player.names_allowed].join(" or ")}`);
    name = opts.name;
    nameSigns = sc.player.names_allowed_signs?.[opts.name] ?? [{ unlisted: opts.name }];
  }
  const hidden = drawHidden(seed);
  if (opts.heaven !== undefined) hidden.heaven = opts.heaven;
  const state: GameState = {
    version: 1,
    seed,
    seq: 0,
    phase: "play",
    t: absoluteTime(0, sc.start.watch, 0),
    hidden: { ...hidden, setup: null },
    rng: {},
    weather: { day: 0, rain: false, kind: "clear" },
    player: {
      name,
      name_signs: nameSigns,
      father: sc.player.father,
      seal: { formula: sc.player.seal.formula, signs: sc.player.seal.signs },
      home: sc.player.home,
      district: sc.start.district,
      place: sc.start.place,
      with_person: null,
      silver_grains: sc.start.silver_grains,
      house_silver_grains: 0,
      needs: { satiety: 80, thirst: 80, fatigue: 100 },
      zero_need_watches: 0,
      conditions: [],
      worn: { garment: null, cloak: null, amulet: null },
      standing: { ...sc.standing },
      detained: null,
      weights_owned: [],
      visited_places: sc.start.place ? [sc.start.place] : [],
      visited_districts: [sc.start.district],
      met: [...(sc.household ?? [])], // §17.2 the household is known from the start
      seals_seen: [],
      hires: [],
      rentals: [],
      donkey: sc.start.donkey ? { owned: true, unfed_days: 0, lame_days: 0 } : null,
      house: { roof: sc.start.roof, collapsed: false, leaking_today: false },
      alive: true,
      activity: null,
      dress_penalty_day: -1,
    },
    inventory: [],
    tablets: {},
    literacy: { known_signs: [...sc.known_signs], exposure: {}, tiers_reached: [] },
    people: {},
    market: { drift: {}, refusals: [], shocks: [], trades: [] },
    ledger: { silver: {}, barley: {} },
    debts: {},
    pledges: {},
    jobs: {},
    cases: {},
    deeds: {},
    fortune: { purified_at: [], personal_offering_at: [], kispum_at: [], false_oath_days: [], rites_by_month: {}, last_dream: null, rites_done: {} },
    rumours_heard: [],
    codex: { unlocked: [], extra: [], precedents: [] },
    lessons: { fired: [], pending: [] },
    combat: null,
    flight: null,
    epilogue: null,
    record: {},
    counters: {},
    last_action: null,
    law: { orders: [], seizures: [], last_offer_day: -1, paid_at_door: [] },
  };
  const p = state.player;
  // garments worn
  for (const g of sc.start.garments) {
    const good = idx.goods.get(g);
    const slot = good?.clothing?.slot ?? "garment";
    p.worn[slot] = { good: g, wear: 100, quality: good?.clothing?.quality ?? 1, warmth: good?.clothing?.warmth ?? 0 };
  }
  const addLot = (good: string, qty: number, where: "carried" | "house") => {
    const n = (state.counters.lot ?? 0) + 1;
    state.counters.lot = n;
    state.inventory.push({ lot: `lot_${n}`, good, qty, where, acquired_day: 0 });
  };
  for (const g of sc.start.goods) addLot(g.good, g.qty, "carried");
  for (const g of sc.start.house_store) addLot(g.good, g.qty, "house");
  for (const person of idx.set.people) state.people[person.id] = npcState(idx, person.id);
  // §3.20 the townspeople are persons too (looked up by id by every system)
  for (const person of idx.set.townspeople ?? []) state.people[person.id] = npcState(idx, person.id);
  state.town = { hooks: {}, known: {}, told: {} };
  for (const spec of sc.tablets) writeTablets(idx, state, spec, { name, name_signs: nameSigns });
  // tiers whose every sign is known
  const known = new Set(state.literacy.known_signs);
  const tiers = [...new Set(idx.set.signs.map((s) => s.tier))].sort((a, b) => a - b);
  // a tier is reached when 80% of its signs are known (§13.1)
  state.literacy.tiers_reached = tiers.filter((t) => {
    const all = idx.set.signs.filter((s) => s.tier === t);
    return all.filter((s) => known.has(s.id)).length * 100 >= all.length * 80;
  });
  // silver ledger (§8.6): the player's silver is balanced by the world account, so the sum is zero
  state.ledger.silver = { player: p.silver_grains, player_house: 0, world: -p.silver_grains };
  // barley ledger (§8.6): the player's account equals his barley lots
  const barley = state.inventory.filter((l) => l.good === "good.barley").reduce((a, l) => a + l.qty, 0);
  state.ledger.barley = { player: barley, world: -barley };
  // codex entries open from the start (no event: they are part of the opening)
  for (const e of idx.set.codex) if (e.unlock === "start" && !e.spoiler) state.codex.unlocked.push(e.id);

  const ctx: Ctx = { idx, state, events: [] };
  runDawn(ctx);
  return { state, events: ctx.events };
}
