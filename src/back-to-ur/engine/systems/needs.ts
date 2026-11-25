// System: needs (docs/engine/README.md §7, §5.5, §5.3, §8.5; §17.4 "Time and body"):
// sleep, rest, eat, drink, wear, remove, seek_healer, repair_house, store, take.
// Watch hook: needs decay, lows, fainting. Dawn hook (slot `body`): roof and leaks, spoilage,
// clothing wear, the donkey, illness and injury, hires and rentals, the cold.

import { MOMENTS_PER_WATCH, monthIdOfDay, splitTime, WATCHES, watchIndex } from "../calendar.ts";
import type { Ctx } from "../context.ts";
import { ActionRejected, emit, rngFor, rngResume } from "../context.ts";
import { fireTrigger } from "../lessons.ts";
import { odds, chance } from "../odds.ts";
import { registerAction, registerAfterAction, registerDawnHook, registerWatchHook } from "../registry.ts";
import { advance, momentsToDawn } from "../time.ts";
import type { Good, Place } from "../types/content.ts";
import { tradedNow } from "./trade.ts";
import type { ConditionKind, Lot, LotWhere, WornItem } from "../types/state.ts";
import { monthNow, noteEventSeen, placeHas, placeHere, record, serviceHere, feeHere, today, bareName, goodWords } from "./common.ts";
import { DEED_DELTAS, recordDeed } from "./deeds.ts";
import { addGoods, countGoods, findLot, freeLots, relocateLot, removeGoods, takeFromLot } from "./inventory.ts";
import { placeAcct } from "./ledger.ts";
import { noteLoad, paySilver, requireCapacity } from "./movement.ts";
import { passTime } from "./time.ts";

const clamp = (v: number) => Math.max(0, Math.min(100, v));

// ---------- extension points for later stages (functions, never state) ----------

export interface SleepHook {
  /** adjust the fatigue a night's sleep restores (e.g. a disturbed night, §14.2 F5) */
  restore?: (ctx: Ctx, restore: number, where: "home" | "lodging" | "room" | "elsewhere") => number;
  /** after the sleep (e.g. the dream roll, §14.3) */
  after?: (ctx: Ctx, where: "home" | "lodging" | "room" | "elsewhere") => void;
}
/** Hooks run by `sleep`, in registration order. The heavens/fortune stage pushes here. */
export const sleepHooks: SleepHook[] = [];

// ---------- death (§7.5, §15.5) ----------

/** The player dies: the game ends early (phase ended). The ending system fills the epilogue lines. */
export function playerDies(ctx: Ctx, cause: "death_wound" | "death_sentence", text: string): void {
  const s = ctx.state;
  if (!s.player.alive) return;
  s.player.alive = false;
  s.phase = "ended";
  s.epilogue = { cause, lines: [] };
  emit(ctx, "death", text, { cause });
  emit(ctx, "game_over", "The game is over.", { cause });
}

// ---------- conditions (§7.5) ----------


const CONDITION_WORDS: Partial<Record<ConditionKind, string>> = {
  fever: "You are taken by fever.", flux: "You are taken by the flux.", weakness: "You feel weak.",
  bruised: "You are bruised.", wounded: "You are wounded.", grievous: "You are grievously wounded.",
};
const RECOVERED_WORDS: Partial<Record<ConditionKind, string>> = {
  fever: "Your fever has broken.", flux: "The flux has passed.", weakness: "Your strength comes back.",
  bruised: "Your bruises have healed.", wounded: "Your wound has closed.", grievous: "Your wound has healed at last.",
};

/** Begin (or lengthen) a condition. Lengths of fever (3–6) and flux (2–4) are drawn on illness/<d>. */
export function beginCondition(ctx: Ctx, kind: ConditionKind, days?: number): void {
  const s = ctx.state;
  const d = today(s);
  let n = days;
  if (n === undefined) {
    const r = rngResume(ctx, `illness/${d}`);
    n = { fever: 3 + r.below(4), flux: 2 + r.below(3), weakness: 2, bruised: 1, wounded: 4, grievous: 10 }[kind];
  }
  const cur = s.player.conditions.find((c) => c.kind === kind);
  if (cur) cur.days_left = Math.max(cur.days_left, n);
  else s.player.conditions.push({ kind, days_left: n, since: d });
  emit(ctx, "illness", CONDITION_WORDS[kind] ?? "You are unwell.", { kind, days: n });
  fireTrigger(ctx, "first_illness");
}

const hasCondition = (ctx: Ctx, kind: ConditionKind) => ctx.state.player.conditions.some((c) => c.kind === kind);

/** Warmth ≥ 1 from a worn garment or cloak (§7.2). */
export const hasWarmth = (ctx: Ctx) =>
  (ctx.state.player.worn.garment?.warmth ?? 0) >= 1 || (ctx.state.player.worn.cloak?.warmth ?? 0) >= 1;

// ---------- warnings before a faint (§7.1) ----------

/** The nearest place open now that sells food (or drink): this district first, with its district. */
function whereToEat(ctx: Ctx, kind: "satiety" | "thirst"): string | null {
  const s = ctx.state;
  const { watch } = splitTime(s.t);
  const sells = (pl: Place) => (pl.terms?.goods ?? []).some((e) => {
    const g = ctx.idx.goods.get(e.good);
    return e.sells && tradedNow(ctx, e) && g?.food && (kind === "satiety" ? g.food.satiety >= 15 : g.food.thirst >= 15);
  });
  const all = ctx.idx.set.places.filter((pl) => pl.open.includes(watch as never) && placeHas(pl, "buy") && sells(pl));
  const here = all.filter((pl) => pl.district === s.player.district);
  const pick = here[0] ?? all[0];
  if (!pick) return null;
  const d = pick.district === s.player.district ? "" : ` in ${ctx.idx.districts.get(pick.district)?.name.replace(/^The /, "the ") ?? "the city"}`;
  return `${pick.name.replace(/^The /, "the ")}${d}`;
}

/** §7.1 need_low: said plainly, with where to mend it now. */
function needLowText(ctx: Ctx, k: "satiety" | "thirst" | "fatigue"): string {
  if (k === "fatigue") return "You are worn out. Sleep at home tonight, or rest a watch.";
  const carried = ctx.state.inventory.filter((l) => l.where === "carried").map((l) => ctx.idx.goods.get(l.good)).find((g) => g?.food && (k === "satiety" ? g.food.satiety >= 15 : g.food.thirst >= 15));
  const where = whereToEat(ctx, k);
  const opts = [carried ? `the ${bareName(carried.name)} you carry` : null, where ? `${k === "satiety" ? "a meal" : "a drink"} at ${where}` : null].filter(Boolean);
  const head = k === "satiety" ? "You are hungry. Eat something soon" : "You are thirsty. Drink something soon";
  return opts.length ? `${head}: ${opts.join(", or ")}.` : `${head}; the cook-shop and the Reed Boat sell food when they are open.`;
}

/** §16 first_evening_home: the first time an action leaves him in his own house in the evening or at night. */
registerAfterAction({
  name: "needs.first_evening_home",
  run(ctx) {
    const s = ctx.state;
    if (s.phase !== "play" || s.player.place !== s.player.home || s.lessons.fired.includes("first_evening_home")) return;
    const { watch } = splitTime(s.t);
    if (watch === "evening" || watch === "night") fireTrigger(ctx, "first_evening_home");
  },
});

// ---------- watch hook: needs decay (§7.1) ----------

const NEED_NAMES = { satiety: "food", thirst: "drink", fatigue: "rest" } as const;

registerWatchHook({
  name: "needs.decay",
  run(ctx) {
    const s = ctx.state;
    if (s.t === 0 || s.phase !== "play" || !s.player.alive) return;
    const ended = WATCHES[(watchIndex(splitTime(s.t).watch) + 5) % 6];
    const night = ended === "night";
    const month = ctx.idx.months.get(monthIdOfDay(Math.floor((s.t - 1) / 36)));
    const n = s.player.needs;
    const before = { ...n };
    const thirst = (night ? 2 : month?.weather.hot ? 8 : 6) * (hasCondition(ctx, "flux") ? 2 : 1);
    n.satiety = clamp(n.satiety - (night ? 2 : 4));
    n.thirst = clamp(n.thirst - thirst);
    const act = s.player.activity;
    const fatigue = act === "sleep" ? 0 : act === "rest" ? -15 : act === "work" ? 10 : night ? 12 : 8;
    n.fatigue = clamp(n.fatigue - fatigue);
    if (hasCondition(ctx, "fever")) n.fatigue = Math.min(n.fatigue, 60);
    for (const k of ["satiety", "thirst", "fatigue"] as const) {
      if (before[k] >= 25 && n[k] < 25) {
        emit(ctx, "need_low", needLowText(ctx, k), { need: NEED_NAMES[k] });
        fireTrigger(ctx, "first_need_low");
      }
    }
    const zero = n.satiety === 0 || n.thirst === 0 || n.fatigue === 0;
    if (zero) s.player.zero_need_watches += 1;
    else if (n.satiety >= 25 && n.thirst >= 25 && n.fatigue >= 25) s.player.zero_need_watches = 0;
    if (s.player.zero_need_watches >= 6) {
      s.player.zero_need_watches = 0;
      beginCondition(ctx, "weakness");
    }
    if (zero && act !== "sleep") {
      // §7.1: the player faints; the current watch ends, then satiety and thirst are set to 10
      emit(ctx, "fainted", "You faint.", {});
      // satiety and thirst both rise to 10 (and fatigue to 15), so two low needs cannot take turns at 0
      // and chain a faint into every following watch of the same action
      n.satiety = Math.max(n.satiety, 10);
      n.thirst = Math.max(n.thirst, 10);
      n.fatigue = Math.max(n.fatigue, 15);
      advance(ctx, MOMENTS_PER_WATCH);
    }
  },
});

// ---------- dawn hook: the body, the house, goods (§7.2–7.5, §8.5) ----------

/** Quality and warmth of a garment at a wear level (§7.2). */
export function wornStats(good: Good | undefined, wear: number): { quality: number; warmth: number } {
  const base = good?.clothing?.quality ?? 0;
  if (wear <= 0) return { quality: 0, warmth: 0 };
  return { quality: Math.max(0, base - (wear <= 50 ? 1 : 0) - (wear <= 20 ? 1 : 0)), warmth: good?.clothing?.warmth ?? 0 };
}

function neighbours(ctx: Ctx): string[] {
  const district = ctx.idx.places.get(ctx.state.player.home)?.district;
  return ctx.idx.set.people.filter((p) => ctx.idx.places.get(p.home)?.district === district && ctx.state.people[p.id]?.alive).map((p) => p.id);
}

function house(ctx: Ctx, day: number, rain: boolean): void {
  const h = ctx.state.player.house;
  h.leaking_today = false;
  if (h.collapsed) return;
  h.roof = Math.max(0, h.roof - 1 - (rain ? 4 : 0));
  if (rain && h.roof < 30) {
    h.leaking_today = true;
    emit(ctx, "roof_leak", "The roof leaks.", {});
    noteEventSeen(ctx, "event.roof_leak");
    fireTrigger(ctx, "first_roof_leak");
    const r = rngFor(ctx, `fortune/${day}/leak`);
    const stored = Object.values(ctx.state.tablets)
      .filter((t) => t.location === "stored" && t.kept_at === "house" && t.condition !== "broken" && !t.envelope.present)
      .sort((a, b) => Number(a.id.slice(4)) - Number(b.id.slice(4)));
    for (const t of stored) {
      if (chance(ctx, r, "house.leak_tablet_break", 500)) {
        t.condition = "broken";
        emit(ctx, "tablet_broken", "Water has reached a stored tablet; the clay has crumbled.", { tablet: t.id });
      }
    }
  }
  if (h.roof === 0) {
    h.collapsed = true;
    emit(ctx, "house_collapsed", "The roof of your house has fallen in.", {});
    recordDeed(ctx, { kind: "house_collapsed", deltas: { ...DEED_DELTAS.house_collapsed }, witnesses: neighbours(ctx) });
  }
}

function spoilage(ctx: Ctx, day: number): void {
  const s = ctx.state;
  for (const lot of [...s.inventory]) {
    const g = ctx.idx.goods.get(lot.good);
    if (!g || g.shelf_days === null || lot.qty <= 0 || day - lot.acquired_day <= g.shelf_days) continue;
    let loss = Math.max(1, Math.floor((lot.qty * g.decay_bp) / 10000));
    if (s.player.house.leaking_today && lot.where === "house") loss *= 2;
    loss = Math.min(loss, lot.qty);
    takeFromLot(ctx, lot, loss, "world:spoilage");
    emit(ctx, "spoiled", `Some of your ${bareName(g.name)} has spoiled: ${goodWords(g, loss)} lost.`, { good: g.id, qty: loss, lot: lot.lot });
  }
}

function clothing(ctx: Ctx, rain: boolean): void {
  const w = ctx.state.player.worn;
  for (const slot of ["garment", "cloak"] as const) {
    const it: WornItem | null = w[slot];
    if (!it) continue;
    it.wear = Math.max(0, it.wear - 1 - (rain ? 2 : 0));
    Object.assign(it, wornStats(ctx.idx.goods.get(it.good), it.wear));
  }
}

function donkey(ctx: Ctx): void {
  const d = ctx.state.player.donkey;
  if (!d?.owned) return;
  if (d.lame_days > 0) d.lame_days -= 1;
  const where: LotWhere | null = countGoods(ctx.state, "good.barley", ["carried"]) >= 10 ? "carried"
    : countGoods(ctx.state, "good.barley", ["house"]) >= 10 ? "house" : null;
  if (where) {
    removeGoods(ctx, "good.barley", 10, [where], "world:market");
    d.unfed_days = 0;
    return;
  }
  d.unfed_days += 1;
  if (d.unfed_days >= 6) {
    ctx.state.player.donkey = null;
    emit(ctx, "donkey", "Your donkey has died of hunger.", { state: "dead" });
    record(ctx, "donkeys_lost");
  } else emit(ctx, "donkey", "Your donkey goes hungry.", { state: "hungry", days: d.unfed_days });
}

function conditions(ctx: Ctx, day: number): void {
  const s = ctx.state;
  for (const c of [...s.player.conditions]) {
    if (c.kind === "grievous" && !c.treated && day - c.since >= 4) {
      if (chance(ctx, rngFor(ctx, `illness/${day}/grievous`), "illness.grievous_death", 2000)) {
        playerDies(ctx, "death_wound", "Your wound has killed you.");
        return;
      }
    }
    if (c.since === day) continue; // begun at this dawn (fortune slot runs before body): counts from tomorrow
    c.days_left -= 1;
    if (c.days_left <= 0) {
      s.player.conditions = s.player.conditions.filter((x) => x !== c);
      emit(ctx, "recovered", RECOVERED_WORDS[c.kind] ?? "You are well again.", { kind: c.kind });
    }
  }
  for (const id of Object.keys(s.people).sort()) {
    const ill = s.people[id].ill;
    if (ill && --ill.days_left <= 0) s.people[id].ill = null;
  }
}

function hiresAndRentals(ctx: Ctx, day: number): void {
  const p = ctx.state.player;
  for (const h of p.hires) h.days_left -= 1;
  p.hires = p.hires.filter((h) => h.days_left > 0);
  p.rentals = p.rentals.filter((r) => r.until_day > day);
}

registerDawnHook("body", {
  name: "needs.body",
  run(ctx) {
    const s = ctx.state;
    if (s.t === 0 || s.phase !== "play") return;
    const day = today(s);
    const rain = s.weather.day === day && s.weather.rain;
    house(ctx, day, rain);
    spoilage(ctx, day);
    clothing(ctx, rain);
    donkey(ctx);
    conditions(ctx, day);
    if (s.phase !== "play") return;
    hiresAndRentals(ctx, day);
    if (monthNow(ctx)?.weather.cold && !hasWarmth(ctx)) fireTrigger(ctx, "first_cold_without_cloak");
  },
});

// ---------- actions: sleep, rest ----------

registerAction("needs", {
  type: "sleep",
  handler(ctx) {
    const s = ctx.state;
    const watch = splitTime(s.t).watch;
    if (watch !== "evening" && watch !== "night" && s.player.needs.fatigue >= 25) {
      throw new ActionRejected("refused", "it is too early to sleep");
    }
    const p = placeHere(ctx);
    let where: "home" | "lodging" | "room" | "elsewhere" = "elsewhere";
    if (p && p.id === s.player.home) {
      if (s.player.house.collapsed) throw new ActionRejected("no_house", "your house has fallen in");
      where = "home";
    } else if (p && s.player.rentals.some((r) => r.place === p.id && r.what === "room" && r.until_day > today(s))) where = "room";
    else if (p && placeHas(p, "sleep") && serviceHere(ctx, "lodging")) {
      paySilver(ctx, feeHere(ctx, "sleep", "lodging", 2), placeAcct(p.id));
      where = "lodging";
    }
    s.player.activity = "sleep";
    passTime(ctx, momentsToDawn(s.t), "You sleep.");
    s.player.activity = null;
    let restore = where === "elsewhere" ? 70 : 100;
    for (const h of sleepHooks) if (h.restore) restore = h.restore(ctx, restore, where);
    s.player.needs.fatigue = Math.max(s.player.needs.fatigue, clamp(restore));
    if (hasCondition(ctx, "fever")) s.player.needs.fatigue = Math.min(s.player.needs.fatigue, 60);
    if (where === "home") fireTrigger(ctx, "first_night_home");
    for (const h of sleepHooks) h.after?.(ctx, where);
    record(ctx, "nights");
  },
});

registerAction("needs", {
  type: "rest",
  handler(ctx, { watches }) {
    ctx.state.player.activity = "rest";
    passWatches(ctx, watches, "rest");
    ctx.state.player.activity = null;
  },
});

/**
 * §7.1 `rest` and `wait`: pass whole watches one at a time, stopping at the end of a watch in which a
 * need first became low, or after any watch that leaves food or drink very low (below 15).
 */
export function passWatches(ctx: Ctx, watches: number, verb: "rest" | "wait"): void {
  const s = ctx.state;
  // a rest begun already very hungry or thirsty, with food or drink in hand, would run into a faint: eat or drink first
  // (only when he can: a grievous wound that forbids eating never leaves him unable to do either)
  const has = (k: "satiety" | "thirst") => !s.player.conditions.some((c) => c.kind === "grievous") && s.inventory.some((l) => l.where === "carried" && (ctx.idx.goods.get(l.good)?.food?.[k] ?? 0) > 0);
  if (s.player.needs.satiety < 15 && has("satiety")) throw new ActionRejected("refused", `you are too hungry to ${verb}; eat first`);
  if (s.player.needs.thirst < 15 && has("thirst")) throw new ActionRejected("refused", `you are too thirsty to ${verb}; drink first`);
  const start = ctx.events.length;
  const t0 = s.t;
  const dw = (t: number) => { const { day, watch } = splitTime(t); return { day, watch }; };
  const ev = { type: "time_passed" as const, t: dw(s.t + watches * MOMENTS_PER_WATCH), text: "", data: { moments: watches * MOMENTS_PER_WATCH } };
  ctx.events.push(ev as never);
  let done = 0;
  let stop: string | null = null;
  while (done < watches) {
    advance(ctx, MOMENTS_PER_WATCH);
    done++;
    if (done >= watches) break;
    if (ctx.events.slice(start).some((e) => e.type === "need_low" || e.type === "fainted")) { stop = ""; break; }
    const n = s.player.needs;
    if (n.satiety < 15 || n.thirst < 15) {
      stop = n.satiety < 15 ? `You are too hungry to go on ${verb === "rest" ? "resting" : "waiting"}; eat first.` : `You are too thirsty to go on ${verb === "rest" ? "resting" : "waiting"}; drink first.`;
      break;
    }
  }
  const moments = s.t - t0;
  ev.t = dw(s.t);
  ev.data.moments = moments;
  ev.text = done === 1 ? `You ${verb} a watch.` : `You ${verb} ${done} watches.`;
  if (stop) emit(ctx, "need_low", stop, { need: s.player.needs.satiety < 15 ? "food" : "drink", stopped: true });
}

// ---------- actions: eat, drink ----------

registerAction("needs", {
  type: "eat",
  handler(ctx, { good, lots }) {
    const g = ctx.idx.goods.get(good);
    if (!g) throw new ActionRejected("unknown_target", `no such good ${good}`);
    if (!g.food) throw new ActionRejected("bad_params", `${g.name} is not food`);
    const qty = lots * g.lot;
    if (countGoods(ctx.state, good, ["carried"]) < qty) throw new ActionRejected("not_enough_goods", `you do not have ${qty} of ${bareName(g.name)}`);
    removeGoods(ctx, good, qty, ["carried"], "world:market");
    const n = ctx.state.player.needs;
    n.satiety = clamp(n.satiety + g.food.satiety * lots);
    n.thirst = clamp(n.thirst + g.food.thirst * lots);
    advance(ctx, 1);
  },
});

registerAction("needs", {
  type: "drink",
  handler(ctx, { source }) {
    const n = ctx.state.player.needs;
    if (source === "water") {
      const p = placeHere(ctx);
      if (!p || !(p.kind === "well" || p.terms?.water)) throw new ActionRejected("not_here", "there is no water here");
      n.thirst = clamp(n.thirst + 40);
    } else {
      const g = ctx.idx.goods.get(source);
      if (!g) throw new ActionRejected("unknown_target", `no such good ${source}`);
      if (!g.food) throw new ActionRejected("bad_params", `${g.name} is not a drink`);
      if (countGoods(ctx.state, source, ["carried"]) < g.lot) throw new ActionRejected("not_enough_goods", `you have no ${bareName(g.name)}`);
      removeGoods(ctx, source, g.lot, ["carried"], "world:market");
      n.thirst = clamp(n.thirst + g.food.thirst);
      n.satiety = clamp(n.satiety + g.food.satiety);
    }
    advance(ctx, 1);
  },
});

// ---------- actions: wear, remove (§7.2) ----------

function takeOff(ctx: Ctx, slot: "garment" | "cloak" | "amulet"): void {
  const w = ctx.state.player.worn;
  if (slot === "amulet") {
    if (w.amulet) addGoods(ctx, w.amulet, 1, "carried", "world");
    w.amulet = null;
    return;
  }
  const it = w[slot];
  if (it) addGoods(ctx, it.good, 1, "carried", "world", it.wear < 100 ? { wear: it.wear } : {});
  w[slot] = null;
}

registerAction("needs", {
  type: "wear",
  handler(ctx, { good }) {
    const g = ctx.idx.goods.get(good);
    if (!g) throw new ActionRejected("unknown_target", `no such good ${good}`);
    const lot: Lot | undefined = freeLots(ctx.state, good, ["carried"])[0];
    if (!lot) throw new ActionRejected("not_enough_goods", `you do not carry ${bareName(g.name)}`);
    if (!g.clothing && !g.amulet) throw new ActionRejected("bad_params", `${g.name} cannot be worn`);
    const wear = lot.wear ?? 100;
    takeFromLot(ctx, lot, 1, "world");
    if (g.amulet) {
      takeOff(ctx, "amulet");
      ctx.state.player.worn.amulet = good;
    } else {
      const slot = g.clothing!.slot;
      takeOff(ctx, slot);
      ctx.state.player.worn[slot] = { good, wear, ...wornStats(g, wear) };
    }
    advance(ctx, 1);
  },
});

registerAction("needs", {
  type: "remove",
  handler(ctx, { slot }) {
    const w = ctx.state.player.worn;
    if ((slot === "amulet" ? w.amulet : w[slot]) === null) throw new ActionRejected("unknown_target", `nothing worn as ${slot}`);
    takeOff(ctx, slot);
    noteLoad(ctx);
    advance(ctx, 1);
  },
});

// ---------- action: seek_healer (§7.5) ----------

registerAction("needs", {
  type: "seek_healer",
  handler(ctx, { place }) {
    const s = ctx.state;
    const p = placeHere(ctx);
    if (!p || p.id !== place || !p.terms?.healer) throw new ActionRejected("not_here", "there is no healer here");
    paySilver(ctx, feeHere(ctx, "consult", "healer", 30), placeAcct(p.id));
    const day = today(s);
    if (p.terms.healer === "asu") {
      for (const c of s.player.conditions) {
        c.days_left -= Math.floor((c.days_left * 40) / 100);
        c.treated = true;
      }
    } else {
      // the āšipu performs the purification rite (§14.4): recorded in every game; days are cut only by a modifier
      s.fortune.purified_at.push(day);
      s.fortune.rites_done.purification = (s.fortune.rites_done.purification ?? 0) + 1;
      const cut = odds(ctx, "healer.ashipu_cut_permille", 0);
      for (const c of s.player.conditions) {
        c.days_left -= Math.floor((c.days_left * cut) / 1000);
        c.treated = true;
      }
      const key = String(Math.floor(day / 4));
      if ((s.fortune.rites_by_month[key] ?? 0) < 6) {
        s.fortune.rites_by_month[key] = (s.fortune.rites_by_month[key] ?? 0) + 1;
        recordDeed(ctx, { kind: "rite", deltas: { ...DEED_DELTAS.rite } });
      }
    }
    for (const c of [...s.player.conditions]) {
      if (c.days_left <= 0) {
        s.player.conditions = s.player.conditions.filter((x) => x !== c);
        emit(ctx, "recovered", RECOVERED_WORDS[c.kind] ?? "You are well again.", { kind: c.kind });
      }
    }
    record(ctx, "healer_visits");
    passTime(ctx, MOMENTS_PER_WATCH, "The healer tends you.");
  },
});

// ---------- action: repair_house (§7.3) ----------

/** Consume material goods worth at least `grains` at base price (carried, then the house). */
function useMaterials(ctx: Ctx, grains: number): void {
  const lots = ctx.state.inventory
    .filter((l) => (l.where === "carried" || l.where === "house") && !l.pledged_to && ctx.idx.goods.get(l.good)?.material)
    .sort((a, b) => (a.where === b.where ? 0 : a.where === "carried" ? -1 : 1) || a.acquired_day - b.acquired_day);
  // value in grains × price_qty units, compared exactly
  let have = 0;
  for (const l of lots) {
    const g = ctx.idx.goods.get(l.good)!;
    have += Math.floor((l.qty * g.base_price_grains) / g.price_qty);
  }
  if (have < grains) throw new ActionRejected("not_enough_goods", "you need straw and clay");
  let left = grains;
  for (const l of lots) {
    if (left <= 0) break;
    const g = ctx.idx.goods.get(l.good)!;
    const units = Math.min(l.qty, Math.ceil((left * g.price_qty) / g.base_price_grains));
    left -= Math.floor((units * g.base_price_grains) / g.price_qty);
    takeFromLot(ctx, l, units, "world:market");
  }
}

registerAction("needs", {
  type: "repair_house",
  handler(ctx, { method }) {
    const s = ctx.state;
    const h = s.player.house;
    if (s.player.place !== s.player.home) throw new ActionRejected("not_here", "you are not at your house");
    if (h.collapsed) {
      paySilver(ctx, 540, "world:wages");
      passTime(ctx, 4 * MOMENTS_PER_WATCH, "You rebuild the house.");
      h.collapsed = false;
      h.roof = 50;
      record(ctx, "house_rebuilt");
      return;
    }
    if (method === "hire" && !s.player.hires.some((x) => x.kind === "plasterer")) throw new ActionRejected("not_here", "you have hired no plasterer");
    useMaterials(ctx, 30);
    passTime(ctx, (method === "self" ? 2 : 1) * MOMENTS_PER_WATCH, "You mend the roof.");
    h.roof = Math.min(100, h.roof + 50);
    record(ctx, "roof_repairs");
  },
  available: (ctx) => ctx.state.player.place === ctx.state.player.home,
});

// ---------- actions: store, take (§17.4) ----------

/** Where the player can store things here: the house, or a place where he rents storage. */
function storeHere(ctx: Ctx): { lot: LotWhere; kept: string } {
  const s = ctx.state;
  const p = placeHere(ctx);
  if (p && p.id === s.player.home) {
    if (s.player.house.collapsed) throw new ActionRejected("no_house", "your house has fallen in");
    return { lot: "house", kept: "house" };
  }
  if (p && s.player.rentals.some((r) => r.place === p.id && r.what === "storage" && r.until_day > today(s))) {
    return { lot: `place:${p.id}`, kept: p.id };
  }
  throw new ActionRejected("not_here", "you cannot store things here");
}

registerAction("needs", {
  type: "store",
  handler(ctx, { lot, tablet, qty }) {
    const s = ctx.state;
    const to = storeHere(ctx);
    if (lot !== undefined) {
      const l = findLot(s, lot);
      if (!l || l.where !== "carried" || l.pledged_to) throw new ActionRejected("unknown_target", `you carry no lot ${lot}`);
      const n = qty ?? l.qty;
      if (n > l.qty) throw new ActionRejected("not_enough_goods", `the lot holds only ${l.qty}`);
      relocateLot(ctx, l, n, to.lot);
    } else {
      const t = s.tablets[tablet!];
      if (!t || t.holder !== "player" || t.location !== "held") throw new ActionRejected("unknown_target", `you carry no tablet ${tablet}`);
      t.location = "stored";
      t.kept_at = to.kept;
    }
    advance(ctx, 1);
  },
});

registerAction("needs", {
  type: "take",
  handler(ctx, { lot, tablet, qty }) {
    const s = ctx.state;
    const from = storeHere(ctx);
    if (lot !== undefined) {
      const l = findLot(s, lot);
      if (!l || l.where !== from.lot || l.pledged_to) throw new ActionRejected("unknown_target", `no lot ${lot} stored here`);
      const n = qty ?? l.qty;
      if (n > l.qty) throw new ActionRejected("not_enough_goods", `the lot holds only ${l.qty}`);
      relocateLot(ctx, l, n, "carried");
    } else {
      const t = s.tablets[tablet!];
      if (!t || t.holder !== "player" || t.location !== "stored" || t.kept_at !== from.kept) {
        throw new ActionRejected("unknown_target", `no tablet ${tablet} stored here`);
      }
      t.location = "held";
      t.kept_at = null;
    }
    requireCapacity(ctx);
    noteLoad(ctx);
    advance(ctx, 1);
  },
});
