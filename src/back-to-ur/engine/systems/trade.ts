// System: trade (docs/engine/README.md §8; §17.4 buy, sell, check_weights, give).
// Prices with seasonal factors, drift and price shocks; haggling; weights true and false with
// detection; NPC short-weighting and check_weights; the market view. Spoilage is in needs.ts.
//
// Draw discipline: each buy/sell draws on trade/<seq>, always in this order and always all five:
//   1 haggle refusal  2 NPC cheats  3 cheat size (below(6))  4 player notices  5 player's false weights detected.

import { silverWords } from "../money.ts";
import { dateOfDay, MOMENTS_PER_WATCH, playableDay, dayOfDate, splitTime } from "../calendar.ts";
import type { Ctx } from "../context.ts";
import { ActionRejected, emit, rngFor } from "../context.ts";
import { fireTrigger, setLessonPrices } from "../lessons.ts";
import { standingBand } from "../money.ts";
import { chance } from "../odds.ts";
import { registerAction, registerDawnHook, registerViewSection } from "../registry.ts";
import { advance } from "../time.ts";
import type { Good, Person, Place } from "../types/content.ts";
import type { GameState, TradeRecord } from "../types/state.ts";
import type { View } from "../types/view.ts";
import { defaultSection } from "../view.ts";
import { needLow, placeHas, placeHere, record, requirePresent, today, goodWords, bareName } from "./common.ts";
import { DEED_DELTAS, recordDeed } from "./deeds.ts";
import { addGoods, countGoods, findLot, removeGoods, takeFromLot } from "./inventory.ts";
import { balance, BARLEY, moveSilver, personAcct } from "./ledger.ts";
import { capacityMilli, loadMilli, noteLoad, paySilver, requireCapacity } from "./movement.ts";
import { lotBulkMilli } from "../money.ts";

const lotBulk = (g: Good, qty: number) => lotBulkMilli(qty, g.bulk_milli ?? 0);
import { passTime } from "./time.ts";
import { favourDistrict, favourUsed, useFavour } from "../favours.ts";
import { handOver } from "./jobs.ts";

const B = BigInt;

/** Drift of a good in a district (permille, 1000 until first touched). */
export const driftOf = (s: GameState, district: string, good: string) => s.market.drift[district]?.[good] ?? 1000;

function setDrift(s: GameState, district: string, good: string, v: number): void {
  (s.market.drift[district] ??= {})[good] = Math.max(800, Math.min(1250, v));
}

/** Product of active price shocks for a good (as permille factors), for the given day. */
function shocks(s: GameState, good: string, day: number): number[] {
  return s.market.shocks.filter((x) => x.good === good && x.until_day > day).map((x) => x.permille);
}

/**
 * Total in grains for `qty` units (§8.1): market = base × seasonal/1000 × drift/1000 (× shocks);
 * ask = market × (1050 − 50h)/1000, bid = market × (950 + 50h)/1000; buy = ceil(qty × ask / price_qty),
 * sell = floor(qty × bid / price_qty). Merchants suspect ask +10%, shunned +25% (§12.1).
 * Exact: one division of BigInt numerators.
 */
export function quote(ctx: Ctx, goodId: string, district: string, side: "buy" | "sell", h: number, qty: number): number {
  const s = ctx.state;
  const g = ctx.idx.goods.get(goodId);
  if (!g) throw new Error(`quote: unknown good ${goodId}`);
  const day = today(s);
  const month = dateOfDay(day).month;
  let num = B(g.base_price_grains) * B(g.seasonal[month - 1]) * B(driftOf(s, district, goodId)) * B(qty);
  let den = B(g.price_qty) * 1000n * 1000n * 1000n;
  for (const p of shocks(s, goodId, day)) {
    num *= B(p);
    den *= 1000n;
  }
  num *= B(side === "buy" ? 1050 - 50 * h : 950 + 50 * h);
  if (side === "buy") {
    const band = standingBand(s.player.standing.merchants);
    const extra = band === "shunned" ? 1250 : band === "suspect" ? 1100 : 1000;
    num *= B(extra);
    den *= 1000n;
  }
  const q = num / den;
  const out = side === "buy" && q * den < num ? q + 1n : q;
  return Number(out);
}

/** §8.3: refuse_bp = [0, 2000, 4500][h] + 30 × temper − 40 × max(0, merchants), clamped 0–9000, +1000 if a need is low. */
export function refuseBp(ctx: Ctx, counterparty: string | null, h: number): number {
  const temper = counterparty ? ctx.idx.people.get(counterparty)?.traits.temper ?? 50 : 50;
  const base = [0, 2000, 4500][h] + 30 * temper - 40 * Math.max(0, ctx.state.player.standing.merchants);
  return Math.max(0, Math.min(9000, base)) + (needLow(ctx.state) ? 1000 : 0);
}

/** The counterparty of trade at a place: its keeper, else its owner. */
export const keeperOf = (p: Place): string | null => p.terms?.keeper ?? p.owner ?? null;

/** A goods entry is traded now unless its `months` or `watches` (§3.2) exclude the present. */
export function tradedNow(ctx: Ctx, e: { months?: number[]; watches?: string[] }): boolean {
  const { day, watch } = splitTime(ctx.state.t);
  if (e.months && !e.months.includes(dateOfDay(day).month)) return false;
  return !e.watches || e.watches.includes(watch);
}

/** Weight sets the player owns (lots of goods with `weights`, carried or at the house). */
export function weightsOwned(ctx: Ctx): ("true_set" | "false_set")[] {
  const out = new Set<"true_set" | "false_set">();
  for (const l of ctx.state.inventory) {
    const w = ctx.idx.goods.get(l.good)?.weights;
    if (w && (l.where === "carried" || l.where === "house")) out.add(w);
  }
  return (["true_set", "false_set"] as const).filter((w) => out.has(w));
}

const refused = (s: GameState, who: string, good: string, day: number) =>
  s.market.refusals.some((r) => r.person === who && r.good === good && r.day === day);

interface Draws {
  refuse: boolean;
  npcCheats: boolean;
  pct: number;
  noticed: boolean;
  detected: boolean;
}

function draw(ctx: Ctx, keeper: Person | undefined, h: number): Draws {
  const r = rngFor(ctx, `trade/${ctx.state.seq}`);
  const refuse = chance(ctx, r, "trade.haggle_refused", refuseBp(ctx, keeper?.id ?? null, h));
  const honesty = keeper?.traits.honesty ?? 100;
  const npcCheats = chance(ctx, r, "trade.npc_cheats", (100 - honesty) * 50);
  const pct = 5 + r.below(6);
  const noticed = chance(ctx, r, "trade.notice_npc_cheat", 1000);
  const detected = chance(ctx, r, "trade.false_weights_detected", 1500 + (keeper?.role === "merchant" ? 1000 : 0));
  return { refuse: h > 0 && refuse, npcCheats, pct, noticed, detected };
}

function tradeHandler(side: "buy" | "sell") {
  return (ctx: Ctx, params: { good: string; qty: number; haggle: number; weights: "theirs" | "own_true" | "own_false"; eat?: boolean }) => {
    const s = ctx.state;
    const { good, qty, haggle: h, weights } = params;
    const p = placeHere(ctx);
    const entry = p?.terms?.goods?.find((x) => x.good === good && tradedNow(ctx, x));
    if (!p || !placeHas(p, side) || !entry || !(side === "buy" ? entry.sells : entry.buys)) {
      throw new ActionRejected("not_here", `${bareName(ctx.idx.goods.get(good)?.name ?? "that")} is not ${side === "buy" ? "sold" : "bought"} here`);
    }
    const g = ctx.idx.goods.get(good) as Good;
    if (qty % g.lot !== 0) throw new ActionRejected("bad_params", `qty must be a multiple of ${g.lot}`);
    const keeperId = keeperOf(p);
    const keeper = keeperId ? ctx.idx.people.get(keeperId) : undefined;
    const who = keeperId ?? p.id;
    const day = today(s);
    if (refused(s, who, good, day)) throw new ActionRejected("refused", "they will not trade that with you again today");
    if (weights !== "theirs") {
      const set = weights === "own_true" ? "true_set" : "false_set";
      if (!weightsOwned(ctx).includes(set)) throw new ActionRejected("not_enough_goods", "you own no such weights");
    }
    const isDonkey = good === "good.donkey";
    if (side === "buy" && params.eat && (!g.food || !placeHas(p, "eat"))) throw new ActionRejected("refused", g.food ? `${bareName(g.name)} is not eaten here; buy it and eat it where you like` : `${bareName(g.name)} is not food`);
    const honest = quote(ctx, good, s.player.district, side, h, qty);
    if (side === "buy") {
      if (s.player.silver_grains < honest) throw new ActionRejected("not_enough_silver", `you need ${honest} grains`);
      if (isDonkey && (qty !== 1 || s.player.donkey?.owned)) throw new ActionRejected("refused", "you can keep one donkey");
    } else if (isDonkey) {
      if (!s.player.donkey?.owned || qty !== 1) throw new ActionRejected("not_enough_goods", "you have no donkey to sell");
    } else if (countGoods(s, good, ["carried"]) < qty) throw new ActionRejected("not_enough_goods", `you do not carry ${qty} ${g.name}`);

    const d = draw(ctx, keeper, h);
    const rec: TradeRecord = { seq: s.seq, day, person: keeperId, good, side, short_grains: 0, checked: false };
    if (d.refuse) {
      s.market.refusals.push({ person: who, good, day });
      emit(ctx, "haggle_refused", `${keeper?.name ?? "The trader"} will not deal on those terms.`, { good, person: keeperId });
      fireTrigger(ctx, "first_haggle_refused");
      advance(ctx, 1);
      return;
    }
    let silver = honest;
    if (weights === "own_false") {
      const gain = Math.floor(honest / 10);
      rec.player_cheat_grains = gain;
      if (d.detected) {
        rec.detected = true;
        s.market.trades.push(rec);
        emit(ctx, "false_weights_detected", `${keeper?.name ?? "The trader"} catches your weights: they are false.`, { good, person: keeperId });
        fireTrigger(ctx, "first_false_weights_detected");
        recordDeed(ctx, { kind: "false_weights", deltas: { ...DEED_DELTAS.false_weights }, victim: keeperId, victimAware: true });
        record(ctx, "false_weights_detected");
        advance(ctx, 1);
        return;
      }
      silver = side === "buy" ? honest - gain : honest + gain;
    } else if (weights === "theirs" && d.npcCheats) {
      let short = Math.floor((honest * d.pct) / 100);
      if (side === "buy") short = Math.min(short, s.player.silver_grains - honest);
      if (d.noticed) {
        emit(ctx, "cheated_noticed", `You see the scale tip wrong; ${keeper?.name ?? "the trader"} weighs again, fairly.`, { good, person: keeperId });
        fireTrigger(ctx, "first_cheated_noticed");
      } else {
        rec.short_grains = short;
        silver = side === "buy" ? honest + short : honest - short;
      }
    }

    const keeperAcct = keeperId && s.people[keeperId] ? personAcct(keeperId) : "world:market";
    if (side === "buy") {
      // §24.5.2 a price favour of a townsperson of this district: a tenth less, once
      const fav = useFavour(ctx, "price", (f) => favourDistrict(ctx, f.person) === s.player.district);
      if (fav) {
        const off = Math.floor(silver / 10);
        silver -= off;
        favourUsed(ctx, fav, `${ctx.idx.people.get(fav.person)?.name ?? "Someone"}'s word goes before you: a tenth comes off, ${silverWords(off)} less.`, { grains_off: off });
      }
      paySilver(ctx, silver, keeperAcct);
      if (isDonkey) s.player.donkey = { owned: true, unfed_days: 0, lame_days: 0 };
      else addGoods(ctx, good, qty, "carried", "world:market");
      try { requireCapacity(ctx); } catch (e) {
        if (!(e instanceof ActionRejected)) throw e;
        // §16: said plainly, with the way round it
        const yard = ctx.idx.places.get("place.donkey_yard");
        const loads = (m: number) => String(Math.round(m / 500) / 2).replace(/\.5$/, "½").replace(/^0½/, "½");
        throw new ActionRejected("overloaded", `you cannot carry ${goodWords(g, qty)} as well: you already carry ${loads(loadMilli(ctx) - lotBulk(g, qty))} of ${loads(capacityMilli(ctx, "walk"))} loads; a donkey carries more${yard ? `: ${yard.name.replace(/^The /, "the ")} hires them` : ""}, or store goods at home`);
      }
      setDrift(s, s.player.district, good, driftOf(s, s.player.district, good) + Math.floor((100 * qty) / g.market_depth));
      emit(ctx, "bought", `You buy ${goodWords(g, qty)} for ${silverWords(silver)} of silver.`, { good, qty, grains: silver, person: keeperId });
      fireTrigger(ctx, "first_purchase");
      // §7.1 meals: bought to eat here, it is eaten at once (one moment in all)
      if (params.eat) eatNow(ctx, g, qty);
      record(ctx, "bought_lots");
      record(ctx, "bought_grains", silver);
    } else {
      if (isDonkey) s.player.donkey = null;
      else removeGoods(ctx, good, qty, ["carried"], keeperAcct === "world:market" || good !== BARLEY ? "world:market" : keeperAcct);
      const fromKeeper = keeperAcct === "world:market" ? 0 : Math.max(0, Math.min(silver, balance(s, "silver", keeperAcct)));
      moveSilver(ctx, keeperAcct, "player", fromKeeper);
      moveSilver(ctx, "world:market", "player", silver - fromKeeper);
      setDrift(s, s.player.district, good, driftOf(s, s.player.district, good) - Math.floor((100 * qty) / g.market_depth));
      emit(ctx, "sold", `You sell ${goodWords(g, qty)} for ${silverWords(silver)} of silver.`, { good, qty, grains: silver, person: keeperId });
      fireTrigger(ctx, "first_silver_weighed");
      fireTrigger(ctx, "first_sale");
      record(ctx, "sold_lots");
      record(ctx, "sold_grains", silver);
    }
    s.market.trades.push(rec);
    s.player.weights_owned = weightsOwned(ctx);
    if (keeper?.rebel_associate) recordDeed(ctx, { kind: "rebel_business", deltas: { ...DEED_DELTAS.rebel_business } });
    noteLoad(ctx);
    advance(ctx, 1);
  };
}

/** §7.1 a meal bought where it is eaten: the food goes straight from the counter to the player. */
function eatNow(ctx: Ctx, g: Good, qty: number): void {
  removeGoods(ctx, g.id, qty, ["carried"], "world:market");
  const n = ctx.state.player.needs;
  const lots = qty / g.lot;
  n.satiety = Math.max(0, Math.min(100, n.satiety + (g.food?.satiety ?? 0) * lots));
  n.thirst = Math.max(0, Math.min(100, n.thirst + (g.food?.thirst ?? 0) * lots));
  emit(ctx, "ate", `You eat the ${bareName(g.name)} at the counter.`, { good: g.id, qty });
}

const canTrade = (verb: "buy" | "sell") => (ctx: Ctx) => {
  const p = placeHere(ctx);
  return !!p && placeHas(p, verb) && !!p.terms?.goods?.length;
};

// §16 a lesson's prices are the trade view's (an ask for one, no haggling, in the district he is in)
setLessonPrices((ctx, good) => {
  const g = ctx.idx.goods.get(good);
  if (!g) return null;
  try { return Math.round(quote(ctx, good, ctx.state.player.district, "buy", 0, g.price_qty) / g.price_qty); } catch { return null; }
});

registerAction("trade", { type: "buy", handler: tradeHandler("buy"), available: canTrade("buy") });
registerAction("trade", { type: "sell", handler: tradeHandler("sell"), available: canTrade("sell") });

registerAction("trade", {
  type: "check_weights",
  handler(ctx, { person }) {
    const s = ctx.state;
    const p = placeHere(ctx);
    if (!p?.terms?.standard_weights && !weightsOwned(ctx).includes("true_set")) throw new ActionRejected("not_here", "there are no standard weights here");
    const day = today(s);
    const found = s.market.trades.filter((t) => t.short_grains > 0 && !t.checked && t.day > day - 4 && (person === undefined || t.person === person));
    for (const t of found) t.checked = true;
    const grains = found.reduce((a, t) => a + t.short_grains, 0);
    passTime(ctx, MOMENTS_PER_WATCH, "You check your purchases against true weights.");
    emit(ctx, "weights_checked", found.length ? `${found.length} of your trades were weighed short, by ${grains} grains in all.` : "Every weight was true.", { trades: found.length, grains });
    if (found.length) fireTrigger(ctx, "first_cheated_noticed");
  },
});

registerAction("trade", {
  type: "give",
  handler(ctx, { person, silver_grains, lot, job }) {
    const s = ctx.state;
    const who = requirePresent(ctx, person);
    if (job !== undefined) {
      // §16 the hand-over: what the errand asks goes to the one who asked
      const words = handOver(ctx, job, person);
      emit(ctx, "said", `You give ${who.name} ${words}.`, { person });
    } else if (silver_grains !== undefined) {
      // said first, so what the payment sets going (the toll's errands) follows it
      emit(ctx, "said", `You weigh out ${silver_grains < 180 ? `${silver_grains} grains` : silverWords(silver_grains)} of silver for ${who.name}.`, { person, grains: silver_grains });
      paySilver(ctx, silver_grains, personAcct(person));
      if (silver_grains >= 180) {
        const deed = recordDeed(ctx, { kind: "bribe", deltas: {}, victim: null });
        s.people[person].bribed.push(deed.id);
      }
    } else {
      const l = findLot(s, lot!);
      if (!l || l.where !== "carried" || l.pledged_to) throw new ActionRejected("unknown_target", `you carry no lot ${lot}`);
      takeFromLot(ctx, l, l.qty, l.good === BARLEY ? personAcct(person) : "world");
      emit(ctx, "said", `You give ${who.name} your ${ctx.idx.goods.get(l.good)?.name ?? l.good}.`, { person, good: l.good });
    }
    record(ctx, "gifts");
    advance(ctx, 1);
  },
});

// ---------- dawn: drift, refusals, shocks, the seasonal step (§8.2, §5.2 slot 4) ----------

/** A content date → day number (via the year name's Samsu-iluna equivalent). */
export function contentDay(ctx: Ctx, date: { yearname: string; month: number; day: number }): number | null {
  const yn = ctx.idx.yearNames.get(date.yearname);
  if (!yn) return null;
  const year = yn.si_equivalent.year + (date.month < yn.si_equivalent.month_from ? 1 : 0);
  return dayOfDate({ year, month: date.month, day: playableDay(date.day) });
}

/** Start a price shock (§8.2): drift × permille for `days` days. Also for the events system. */
export function applyPriceShock(ctx: Ctx, good: string, permille: number, days: number): void {
  ctx.state.market.shocks.push({ good, permille, until_day: today(ctx.state) + days });
}

registerDawnHook("market", {
  name: "trade.market",
  run(ctx) {
    const s = ctx.state;
    if (s.t === 0) return;
    const day = today(s);
    s.market.refusals = s.market.refusals.filter((r) => r.day >= day);
    s.market.shocks = s.market.shocks.filter((x) => x.until_day > day);
    s.market.trades = s.market.trades.filter((t) => t.day > day - 30);
    const districts = [...ctx.idx.districts.keys()].sort();
    for (const D of districts) {
      const goods = new Set<string>();
      for (const p of ctx.idx.placesByDistrict.get(D) ?? []) for (const g of p.terms?.goods ?? []) goods.add(g.good);
      for (const g of [...goods].sort()) {
        const cur = driftOf(s, D, g);
        const r = rngFor(ctx, `market/${day}/${D}/${g}`);
        setDrift(s, D, g, cur + Math.floor((1000 - cur) / 10) + (r.below(41) - 20));
      }
    }
    // scheduled price shocks (§3.12 effect price_shock on a `scheduled` event): the effect only; the events system owns the text
    for (const e of ctx.idx.set.events) {
      if (e.kind !== "scheduled" || !e.date || typeof e.effect !== "object" || !("price_shock" in e.effect)) continue;
      if (contentDay(ctx, e.date) !== day) continue;
      const ps = e.effect.price_shock;
      applyPriceShock(ctx, ps.good, ps.permille, ps.days);
    }
    // barley's seasonal step (§16 first_price_season_turn)
    const barley = ctx.idx.goods.get(BARLEY);
    if (barley && day % 4 === 0) {
      const m = dateOfDay(day).month;
      if (barley.seasonal[m - 1] !== barley.seasonal[(m + 10) % 12]) fireTrigger(ctx, "first_price_season_turn");
    }
  },
});

// ---------- view: here.market (§17.2) ----------

registerViewSection("here", (ctx): View["here"] => {
  const base = defaultSection("here", ctx);
  const p = placeHere(ctx);
  const keeper = p ? keeperOf(p) ?? p.id : null;
  const day = today(ctx.state);
  const market: View["here"]["market"] = (p && (placeHas(p, "buy") || placeHas(p, "sell")) ? (p.terms?.goods ?? []).filter((e) => tradedNow(ctx, e)) : []).flatMap((e) => {
    const g = ctx.idx.goods.get(e.good);
    if (!g) return [];
    const D = ctx.state.player.district;
    const lv = [0, 1, 2] as const;
    return [{
      good: g.id,
      ask: e.sells ? (lv.map((h) => quote(ctx, g.id, D, "buy", h, g.price_qty)) as [number, number, number]) : [0, 0, 0],
      bid: e.buys ? (lv.map((h) => quote(ctx, g.id, D, "sell", h, g.price_qty)) as [number, number, number]) : [0, 0, 0],
      per_qty: g.price_qty,
      refused: keeper !== null && refused(ctx.state, keeper, g.id, day),
    }];
  });
  return { place: base.place, market, services: base.services, person: base.person, verbs: base.verbs };
});

