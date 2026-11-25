// System: movement and carrying (docs/engine/README.md §6, §5.3, §5.4, §17.4 "Movement and hiring"):
// travel, enter, leave, approach, hire, dismiss, rent, work; capacity and load in milli-bulk.

import { greetOnApproach } from "./talk.ts";
import { townApproach } from "./town.ts";
import { silverWords } from "../money.ts";
import { dateOfDay, MOMENTS_PER_WATCH, splitTime, watchIndex, WATCHES, writtenDay } from "../calendar.ts";
import type { Ctx } from "../context.ts";
import { ActionRejected, emit, nextId } from "../context.ts";
import { fireTrigger } from "../lessons.ts";
import { lotBulkMilli, mulDivFloor, silverBulkMilli, TABLET_BULK_MILLI } from "../money.ts";
import { registerAction } from "../registry.ts";
import { placeEnterable, scheduledPlace } from "../schedule.ts";
import { advance } from "../time.ts";
import type { DistrictExit, ServiceKind } from "../types/content.ts";
import type { Hire } from "../types/state.ts";
import { feeHere, isPresent, placeHas, placeHere, pron, record, requirePresent, serviceHere, today } from "./common.ts";
import { changeStanding } from "./deeds.ts";
import { checkFestivalAttendance } from "./festivals.ts";
import { countGoods, removeGoods } from "./inventory.ts";
import { moveSilver, placeAcct } from "./ledger.ts";
import { passTime } from "./time.ts";

export const PLAYER_CAPACITY_MILLI = 5000;
/** §6 carriers: capacity in milli-bulk by hire kind. */
export const CARRIER_MILLI: Partial<Record<ServiceKind, number>> = {
  porter: 6000, donkey: 15000, donkey_driver: 15000, boat: 400000,
};
/** Default prices where content has no service (§6): grains, or sila, per unit. */
const DEFAULT_PRICE: Partial<Record<ServiceKind, { grains?: number; sila?: number }>> = {
  porter: { grains: 6 }, donkey: { sila: 10 }, donkey_driver: { grains: 10 }, boat: { grains: 30 },
  boat_passage: { grains: 30 }, plasterer: { grains: 6 },
};

/** Capacity of an owned donkey (§7.4): 15 bulk; halved after a day unfed; none after three, or lame. */
export function donkeyMilli(ctx: Ctx): number {
  const d = ctx.state.player.donkey;
  if (!d?.owned || d.lame_days > 0 || d.unfed_days >= 3) return 0;
  return d.unfed_days >= 1 ? 7500 : 15000;
}

/** Carrying capacity in milli-bulk (§6): the player, hired carriers, the donkey; boats only by boat. */
export function capacityMilli(ctx: Ctx, mode: "walk" | "boat"): number {
  let cap = PLAYER_CAPACITY_MILLI + donkeyMilli(ctx);
  for (const h of ctx.state.player.hires) {
    if (h.kind === "boat" && mode !== "boat") continue;
    cap += h.capacity_milli;
  }
  return cap;
}

/** Carried load in milli-bulk (§6): lots, silver (0.1 bulk a mina, ceil), tablets 100 each. */
export function loadMilli(ctx: Ctx): number {
  const { idx, state } = ctx;
  let load = silverBulkMilli(state.player.silver_grains);
  for (const l of state.inventory) if (l.where === "carried") load += lotBulkMilli(l.qty, idx.goods.get(l.good)?.bulk_milli ?? 0);
  for (const t of Object.values(state.tablets)) if (t.holder === "player" && t.location === "held") load += TABLET_BULK_MILLI;
  return load;
}

/** After anything that changes the load: first_overloaded fires when it exceeds the player's own capacity (§16). */
export function noteLoad(ctx: Ctx): void {
  if (loadMilli(ctx) > PLAYER_CAPACITY_MILLI) fireTrigger(ctx, "first_overloaded");
}

/** Reject with `overloaded` if the load exceeds what can be carried on foot. */
export function requireCapacity(ctx: Ctx, mode: "walk" | "boat" = "walk"): void {
  if (loadMilli(ctx) > capacityMilli(ctx, mode)) throw new ActionRejected("overloaded", "you cannot carry that much");
}

/** Pay a price in grains from carried silver (rejects not_enough_silver). */
export function paySilver(ctx: Ctx, grains: number, to: string): void {
  if (grains <= 0) return;
  if (ctx.state.player.silver_grains < grains) throw new ActionRejected("not_enough_silver", `you need ${silverWords(grains)} of silver`);
  moveSilver(ctx, "player", to, grains);
  fireTrigger(ctx, "first_silver_weighed");
}

// ---------- travel ----------

registerAction("movement", {
  type: "travel",
  handler(ctx, { district, mode }) {
    const s = ctx.state;
    const exits = (ctx.idx.districts.get(s.player.district)?.exits ?? []).filter((x) => x.to === district);
    const exit: DistrictExit | undefined = exits.find((x) => (x.mode ?? "walk") === (mode ?? x.mode ?? "walk"));
    if (!exit) throw new ActionRejected("unknown_target", `no way from here to ${district}`);
    const byBoat = (exit.mode ?? "walk") === "boat";
    if (byBoat) {
      const boat = s.player.hires.find((h) => h.kind === "boat") ?? s.player.hires.find((h) => h.kind === "boat_passage");
      if (!boat) throw new ActionRejected("not_here", "you need a hired boat or a passage");
      if (boat.kind === "boat_passage") s.player.hires = s.player.hires.filter((h) => h !== boat);
    }
    requireCapacity(ctx, byBoat ? "boat" : "walk");
    const day = today(s);
    const moments = (exit.moments ?? 6) + (!byBoat && s.weather.day === day && s.weather.rain ? 2 : 0);
    s.player.needs.fatigue = Math.max(0, s.player.needs.fatigue - 4);
    s.player.place = null;
    s.player.with_person = null;
    advance(ctx, moments);
    s.player.district = district;
    if (!s.player.visited_districts.includes(district)) s.player.visited_districts.push(district);
    const name = ctx.idx.districts.get(district)?.name ?? district;
    // a way that crossed the night into a new lived day says so (§6 travel): never a silent jump of the date
    const day1 = today(s);
    if (day1 !== day) {
      const n = writtenDay(dateOfDay(day1).day);
      const th = n === 1 ? "1st" : n === 22 ? "22nd" : `${n}th`;
      emit(ctx, "arrived", `You walk through the night and reach ${name} at dawn of the ${th} — the days between pass quietly.`, { district, moments, night: true });
    } else emit(ctx, "arrived", `You reach ${name}.`, { district, moments });
    record(ctx, "exits_travelled");
  },
});

// ---------- enter, leave, approach ----------

registerAction("movement", {
  type: "enter",
  handler(ctx, { place }) {
    const s = ctx.state;
    const p = ctx.idx.places.get(place);
    if (!p || p.district !== s.player.district) throw new ActionRejected("not_here", `${p?.name ?? "that place"} is not in this part of the city`);
    const { day, watch } = splitTime(s.t);
    if (p.sealed || !placeEnterable(ctx.idx, s, place, day, watch)) throw new ActionRejected("closed", `${p.name} is closed now`);
    advance(ctx, 1);
    s.player.place = place;
    s.player.with_person = null;
    if (!s.player.visited_places.includes(place)) s.player.visited_places.push(place);
    // §16 the homecoming is a conversation: the first time home, the household there greets him
    const first = !s.lessons.fired.includes(`first_enter:${place}`);
    const greeter = first && place === s.player.home ? (ctx.idx.set.scenario.household ?? []).find((id) => isPresent(ctx, id)) : undefined;
    emit(ctx, "entered", `You enter ${p.name}.`, { place, ...(greeter ? { greeted_by: greeter } : {}) });
    if (greeter) { s.player.with_person = greeter; greetOnApproach(ctx, greeter); }
    fireTrigger(ctx, `first_enter:${place}`);
    // §7.2: dress below the place's
    const quality = s.player.worn.garment?.quality ?? 0;
    if ((p.dress ?? 0) > quality && p.kind === "temple" && s.player.dress_penalty_day !== today(s)) {
      s.player.dress_penalty_day = today(s);
      changeStanding(ctx, "temple", -1);
    }
    checkFestivalAttendance(ctx);
  },
  available: (ctx) => ctx.state.player.place === null,
});

registerAction("movement", {
  type: "leave",
  handler(ctx) {
    if (ctx.state.player.place === null) throw new ActionRejected("not_here", "you are in the street");
    ctx.state.player.place = null;
    ctx.state.player.with_person = null;
  },
  available: (ctx) => ctx.state.player.place !== null,
});

/** A private house that cannot be entered now (§17.2 `private` doors): kind house, not his, with a master. */
export function privateShut(ctx: Ctx, place: string): boolean {
  const s = ctx.state;
  const p = ctx.idx.places.get(place);
  if (!p || p.kind !== "house" || place === s.player.home || p.who.length === 0) return false;
  if (s.player.rentals.some((r) => r.place === place)) return false;
  const { day, watch } = splitTime(s.t);
  return !placeEnterable(ctx.idx, s, place, day, watch);
}

/** The next watch but the night, from the one after now, at which a person is at a place by his schedule ("the evening", "the morning tomorrow"). */
export function nextWatchAt(ctx: Ctx, person: string, place: string): string | null {
  const { day, watch } = splitTime(ctx.state.t);
  const i = WATCHES.indexOf(watch);
  for (let k = 1; k <= WATCHES.length * 2; k++) {
    const w = WATCHES[(i + k) % WATCHES.length];
    const d = day + Math.floor((i + k) / WATCHES.length);
    if (w !== "night" && scheduledPlace(ctx.idx, person, d, w) === place) return `the ${w}${d > day ? " tomorrow" : ""}`;
  }
  return null;
}

registerAction("movement", {
  type: "leave_word",
  handler(ctx, { place }) {
    const s = ctx.state;
    const p = ctx.idx.places.get(place);
    if (!p || p.district !== s.player.district || s.player.place !== null) throw new ActionRejected("not_here", `you are not at the door of ${p?.name ?? "that house"}`);
    if (!privateShut(ctx, place)) throw new ActionRejected("refused", `nobody at ${p.name} takes word now`);
    const { day } = splitTime(s.t);
    if ((s.player.word_left ?? []).some((w) => w.place === place)) throw new ActionRejected("refused", "you have already left word there");
    const master = p.who[0];
    const m = ctx.idx.people.get(master);
    (s.player.word_left ??= []).push({ place, person: master, day });
    const when = nextWatchAt(ctx, master, place);
    const pr = pron(ctx, master);
    emit(ctx, "said", `The servant at ${p.name}: "I will tell ${m?.name ?? "my master"}, and ${pr.he} will expect you.${when ? ` ${pr.He} is at home in ${when}; come then, and you will be let in.` : ""}"`, { place });
    advance(ctx, 1);
  },
  available: (ctx) => ctx.state.player.place === null && (ctx.idx.placesByDistrict.get(ctx.state.player.district) ?? []).some((p) => privateShut(ctx, p.id) && !(ctx.state.player.word_left ?? []).some((w) => w.place === p.id)),
});

registerAction("movement", {
  type: "approach",
  handler(ctx, { person }) {
    const p = requirePresent(ctx, person);
    if (ctx.state.people[person]?.detained) throw new ActionRejected("not_here", `${p.name} is held and cannot speak with you`);
    ctx.state.player.with_person = person;
    // §17.4.1 approach greets, for no time
    greetOnApproach(ctx, person);
    // §24.5.6 a seller, a beggar, a man in plain trouble asks first
    townApproach(ctx, person);
  },
});

// ---------- hire, dismiss, rent, work ----------

/** Price of `units` of a service kind here: content service, else the §6 default. */
function priceOf(ctx: Ctx, kind: ServiceKind, units: number): { grains: number; sila: number } {
  const svc = serviceHere(ctx, kind);
  const p = svc ? { grains: svc.price_grains, sila: svc.price_sila } : DEFAULT_PRICE[kind] ?? {};
  return { grains: (p.grains ?? 0) * units, sila: (p.sila ?? 0) * units };
}

registerAction("movement", {
  type: "hire",
  handler(ctx, { kind, days }) {
    const s = ctx.state;
    const svc = serviceHere(ctx, kind as ServiceKind);
    if (!svc) throw new ActionRejected("not_here", "nobody here hires that out");
    const perDay = svc.per === "day";
    const units = perDay ? days : 1;
    const price = priceOf(ctx, svc.kind, units);
    if (price.sila > 0 && countGoods(s, "good.barley", ["carried"]) < price.sila) {
      throw new ActionRejected("not_enough_goods", `you need ${price.sila} sila of barley`);
    }
    paySilver(ctx, price.grains, "world:wages");
    if (price.sila > 0) removeGoods(ctx, "good.barley", price.sila, ["carried"], "world:wages");
    const hire: Hire = {
      id: nextId(s, "hire"), kind: svc.kind, service: svc.id, days_left: perDay ? days : 1,
      capacity_milli: CARRIER_MILLI[svc.kind] ?? 0,
    };
    s.player.hires.push(hire);
    advance(ctx, 1);
    record(ctx, "hires");
  },
});

registerAction("movement", {
  type: "dismiss",
  handler(ctx, { hire }) {
    const s = ctx.state;
    if (!s.player.hires.some((h) => h.id === hire)) throw new ActionRejected("unknown_target", `no hire ${hire}`);
    s.player.hires = s.player.hires.filter((h) => h.id !== hire);
  },
  available: (ctx) => ctx.state.player.hires.length > 0,
});

registerAction("movement", {
  type: "rent",
  handler(ctx, { what, months }) {
    const s = ctx.state;
    const p = placeHere(ctx);
    if (!p || !placeHas(p, "rent")) throw new ActionRejected("not_here", "nothing to rent here");
    const fee = feeHere(ctx, "rent", what, what === "storage" ? 20 : 10);
    paySilver(ctx, fee * months, placeAcct(p.id));
    const cur = s.player.rentals.find((r) => r.place === p.id && r.what === what && r.until_day > today(s));
    if (cur) cur.until_day += months * 4;
    else s.player.rentals.push({ place: p.id, what, until_day: today(s) + months * 4 });
    advance(ctx, 1);
  },
});

registerAction("movement", {
  type: "work",
  handler(ctx, { watches }) {
    const s = ctx.state;
    const p = placeHere(ctx);
    if (!p || !placeHas(p, "work")) throw new ActionRejected("not_here", "there is no work here");
    const w = watchIndex(splitTime(s.t).watch);
    // day watches only (dawn to evening): the work must end by the start of the night
    if (w + watches > 5) throw new ActionRejected("closed", "work is done by day");
    s.player.activity = "work";
    passTime(ctx, watches * MOMENTS_PER_WATCH, `You work ${watches} watches.`);
    s.player.activity = null;
    const pay = mulDivFloor(6, watches, 4);
    moveSilver(ctx, "world:wages", "player", pay);
    record(ctx, "watches_worked", watches);
  },
});
