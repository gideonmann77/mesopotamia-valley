// System: the ending (docs/engine/README.md §15). At the dawn `ending` slot of the hidden end day the
// phase becomes `flight` (event city_empties); the flight actions choose what is carried north, what is
// hidden in the house vault and who comes; flight_depart ends the game. On departure every tablet is
// uncollectable and the debts the player owes are left behind. The epilogue is a neutral list of fixed
// templates with numbers built from the player's actions only (never from the heaven, the legal climate,
// job truths or the end day); a death (§15.5) gets its opening line, the same record, and the coda.
// The spoiler codex entries (unlock "ending") are unlocked when the phase becomes `ended`.

import { favoursOwed } from "../favours.ts";
import { inCity } from "./town.ts";
import { townGone } from "../town.ts";
import { silverWords } from "../money.ts";
import { MOMENTS_PER_DAY } from "../calendar.ts";
import type { Ctx } from "../context.ts";
import { ActionRejected, emit } from "../context.ts";
import { fireTrigger, unlockCodex } from "../lessons.ts";
import { lotBulkMilli, silverBulkMilli, TABLET_BULK_MILLI } from "../money.ts";
import { registerAction, registerAfterAction, registerDawnHook, registerViewSection } from "../registry.ts";
import type { FlightItem } from "../types/actions.ts";
import type { FlightEntry } from "../types/view.ts";
import type { FlightState, GameState } from "../types/state.ts";
import { record, today, tabletWords } from "./common.ts";

export const SHEKEL = 180;
export const PERSON_MILLI = 5000;
export const PLAYER_FLIGHT_MILLI = 5000;
export const DONKEY_FLIGHT_MILLI = 15000;

/** Stock lines (content has no death opening lines; filed). */
export const DEATH_LINES = {
  death_wound: (days: number) => `You died of your wounds after ${days} days in the city.`,
  death_sentence: (days: number) => `You were put to death by order of the court after ${days} days in the city.`,
};
export const CITY_EMPTIES = "At dawn the lanes are full of people carrying bundles toward the gaps in the wall. Doors stand open. The city is emptying.";

// ---------- the flight ----------

type Taken = FlightState["taken"][number];

function totalSilver(s: GameState) {
  return s.player.silver_grains + s.player.house_silver_grains;
}
const persons = (f: FlightState) => f.taken.filter((t) => t.kind === "person").length;

export function flightCapacity(ctx: Ctx): number {
  const s = ctx.state;
  const d = s.player.donkey;
  let cap = PLAYER_FLIGHT_MILLI;
  if (d?.owned && d.unfed_days === 0 && d.lame_days === 0) cap += DONKEY_FLIGHT_MILLI;
  for (const h of s.player.hires) if (h.kind !== "boat" && h.kind !== "boat_passage" && h.days_left > 0) cap += h.capacity_milli;
  return cap + PERSON_MILLI * (s.flight ? persons(s.flight) : 0);
}

function bulkOf(ctx: Ctx, t: { kind: string; ref: string; qty: number }): number {
  if (t.kind === "silver") return silverBulkMilli(t.qty * SHEKEL);
  if (t.kind === "tablet") return TABLET_BULK_MILLI;
  if (t.kind === "lot") {
    const lot = ctx.state.inventory.find((l) => l.lot === t.ref);
    return lot ? lotBulkMilli(t.qty, ctx.idx.goods.get(lot.good)?.bulk_milli ?? 0) : 0;
  }
  return 0;
}
export const flightLoad = (ctx: Ctx) => (ctx.state.flight?.taken ?? []).reduce((a, t) => a + bulkOf(ctx, t), 0);

/** §15.3 the people the player can take or ask: his household, people pledged to him, and (§24.7) at most
 *  four townspeople he has helped (a favour owed, or two requests done), in the city and met. */
function personCandidates(ctx: Ctx): string[] {
  const s = ctx.state;
  const out = new Set<string>(ctx.idx.set.scenario.household);
  for (const p of Object.values(s.pledges)) if ((p.kind === "person" || p.kind === "slave") && p.holder === "player") out.add(p.ref);
  for (const id of helpedTownspeople(ctx)) out.add(id);
  return [...out].filter((id) => s.people[id]?.alive && !s.people[id]?.fled).sort();
}

/** §24.7 why a helped townsperson is offered, in words. */
function helpedWhy(ctx: Ctx, id: string): string | undefined {
  if (!ctx.idx.townspeople.has(id)) return undefined;
  const he = ctx.idx.townspeople.get(id)!.sex === "f" ? "she" : "he", him = he === "she" ? "her" : "him";
  const n = Object.entries(ctx.state.town?.hooks ?? {}).filter(([h, hs]) => hs.status === "done" && ctx.idx.hooks.get(h)?.person === id).length;
  const NUM = ["no", "one", "two", "three", "four", "five", "six"];
  if (n >= 2) return `you did ${NUM[n] ?? n} things for ${him}`;
  return favoursOwed(ctx.state).some((f) => f.person === id) ? `${he} owes you a favour` : undefined;
}

/** §24.7 helped townspeople, most requests done first, then the earliest met; at most four. */
function helpedTownspeople(ctx: Ctx): string[] {
  const s = ctx.state;
  const doneBy = new Map<string, number>();
  for (const [id, hs] of Object.entries(s.town?.hooks ?? {})) {
    const w = ctx.idx.hooks.get(id);
    if (w && hs.status === "done") doneBy.set(w.person, (doneBy.get(w.person) ?? 0) + 1);
  }
  const owes = new Set(favoursOwed(s).map((f) => f.person));
  return s.player.met
    .filter((id, i, a) => a.indexOf(id) === i && ctx.idx.townspeople.has(id) && (owes.has(id) || (doneBy.get(id) ?? 0) >= 2) && inCity(ctx, id))
    .map((id, i) => ({ id, i, n: doneBy.get(id) ?? 0 }))
    .sort((a, b) => b.n - a.n || a.i - b.i)
    .slice(0, 4).map((x) => x.id);
}

const NORTH = /\b(north|upriver|Babylon|Nippur|Kisurra|Larsa|Kiš|Isin)\b/;

const heldPledge = (s: GameState, person: string) =>
  Object.values(s.pledges).find((p) => (p.kind === "person" || p.kind === "slave") && p.holder === "player" && p.ref === person);

function norm(ctx: Ctx, item: FlightItem): Taken {
  const s = ctx.state;
  if ("silver" in item) return { kind: "silver", ref: "silver", qty: item.qty };
  if ("tablet" in item) {
    const t = s.tablets[item.tablet];
    if (!t || t.holder !== "player" || (t.location !== "held" && t.location !== "stored" && t.location !== "hidden")) throw new ActionRejected("unknown_target", "you have no such tablet");
    return { kind: "tablet", ref: item.tablet, qty: 1 };
  }
  if ("lot" in item) {
    const lot = s.inventory.find((l) => l.lot === item.lot);
    if (!lot || lot.pledged_to || (lot.where !== "carried" && lot.where !== "house")) throw new ActionRejected("unknown_target", "you have no such goods");
    const qty = item.qty ?? lot.qty;
    if (qty > lot.qty) throw new ActionRejected("not_enough_goods", "you do not have so much");
    return { kind: "lot", ref: item.lot, qty };
  }
  return { kind: "person", ref: item.person, qty: 1 };
}

function used(f: FlightState, kind: string, ref: string): number {
  return [...f.taken, ...f.hidden].filter((t) => t.kind === kind && t.ref === ref).reduce((a, t) => a + t.qty, 0);
}

function requireFree(ctx: Ctx, t: Taken): void {
  const s = ctx.state, f = flightOf(ctx);
  if (t.kind === "silver") {
    if ((used(f, "silver", "silver") + t.qty) * SHEKEL > totalSilver(s)) throw new ActionRejected("not_enough_silver", "you do not have so much silver");
  } else if (t.kind === "lot") {
    const lot = s.inventory.find((l) => l.lot === t.ref)!;
    if (used(f, "lot", t.ref) + t.qty > lot.qty) throw new ActionRejected("not_enough_goods", "that is already packed or hidden");
  } else if (used(f, t.kind, t.ref) > 0) throw new ActionRejected("refused", "that is already chosen");
}

function addTaken(ctx: Ctx, t: Taken): void {
  const f = ctx.state.flight!;
  const same = f.taken.find((x) => x.kind === t.kind && x.ref === t.ref);
  if (same && (t.kind === "silver" || t.kind === "lot")) same.qty += t.qty;
  else f.taken.push(t);
}

function label(ctx: Ctx, t: { kind: string; ref: string; qty: number }): string {
  if (t.kind === "silver") return `${silverWords(t.qty * SHEKEL)} of silver`;
  if (t.kind === "tablet") return tabletWords(ctx.idx.templates.get(ctx.state.tablets[t.ref]?.template ?? "")?.kind ?? "");
  if (t.kind === "lot") {
    const lot = ctx.state.inventory.find((l) => l.lot === t.ref);
    const g = ctx.idx.goods.get(lot?.good ?? "");
    const name = g?.name ?? "Goods";
    const unit = g?.unit ?? "count";
    if (unit === "count") return t.qty === 1 ? name : `${name}, ${t.qty}`;
    return `${name}, ${t.qty} ${unit === "mina" ? (t.qty === 1 ? "mina" : "minas") : unit}`;
  }
  return ctx.idx.people.get(t.ref)?.name ?? t.ref;
}

const itemOf = (t: { kind: string; ref: string; qty: number }): FlightItem =>
  t.kind === "silver" ? { silver: true, qty: t.qty } : t.kind === "lot" ? { lot: t.ref, qty: t.qty } : t.kind === "tablet" ? { tablet: t.ref } : { person: t.ref };

registerDawnHook("ending", {
  name: "ending.flight",
  run(ctx) {
    const s = ctx.state;
    if (s.phase !== "play" || today(s) !== s.hidden.end_day) return;
    beginFlight(ctx);
  },
});

/** §15.3: the phase becomes flight (the dawn of the end day; also scripted setup start_day = end_day). */
export function beginFlight(ctx: Ctx): void {
  const s = ctx.state;
  {
    s.phase = "flight";
    s.combat = null;
    s.player.detained = null;
    s.flight = { capacity_milli: 0, taken: [], hidden: [], asked: [] };
    s.flight.capacity_milli = flightCapacity(ctx);
    emit(ctx, "city_empties", CITY_EMPTIES, {});
    emit(ctx, "flight_choice", "Choose what to carry, what to hide, and whom to ask.", { capacity_milli: s.flight.capacity_milli });
    fireTrigger(ctx, "flight_begins");
  }
}

/** The flight state (created if the phase was set without one, e.g. by a test or a tool). */
function flightOf(ctx: Ctx): FlightState {
  return (ctx.state.flight ??= { capacity_milli: PLAYER_FLIGHT_MILLI, taken: [], hidden: [], asked: [] });
}

const refreshCap = (ctx: Ctx) => (ctx.state.flight!.capacity_milli = flightCapacity(ctx));

registerAction("ending", {
  type: "flight_take",
  handler(ctx, { item }) {
    const s = ctx.state, f = flightOf(ctx);
    const t = norm(ctx, item);
    requireFree(ctx, t);
    if (t.kind === "person") {
      if (!personCandidates(ctx).includes(t.ref)) throw new ActionRejected("unknown_target", "no such person with you");
      const pl = heldPledge(s, t.ref);
      if (!pl && !ctx.idx.set.scenario.household.includes(t.ref)) throw new ActionRejected("refused", "only a free person can be asked to come; the others go where you take them");
      if (pl && pl.kind === "person" && ctx.idx.people.get(t.ref)?.flight === "kin") {
        throw new ActionRejected("refused", `${label(ctx, t)} goes to his own kin`);
      }
      addTaken(ctx, t);
      refreshCap(ctx);
      emit(ctx, "flight_choice", `${label(ctx, t)} will come with you.`, { person: t.ref });
      return;
    }
    if (flightLoad(ctx) + bulkOf(ctx, t) > flightCapacity(ctx)) throw new ActionRejected("overloaded", "you cannot carry that much");
    addTaken(ctx, t);
    emit(ctx, "flight_choice", `You pack ${label(ctx, t)}.`, {});
  },
});

registerAction("ending", {
  type: "flight_leave",
  handler(ctx, { item }) {
    const f = flightOf(ctx);
    const t = norm(ctx, item);
    const i = f.taken.findIndex((x) => x.kind === t.kind && x.ref === t.ref);
    if (i < 0) throw new ActionRejected("unknown_target", "that is not packed");
    const x = f.taken[i];
    if ((x.kind === "silver" || x.kind === "lot") && "qty" in item && item.qty !== undefined && item.qty < x.qty) x.qty -= item.qty;
    else f.taken.splice(i, 1);
    if (t.kind === "person" && flightLoad(ctx) > flightCapacity(ctx)) throw new ActionRejected("overloaded", "without that person you cannot carry what is packed");
    refreshCap(ctx);
    emit(ctx, "flight_choice", `You leave ${label(ctx, t)}.`, {});
  },
});

registerAction("ending", {
  type: "flight_hide",
  handler(ctx, { item }) {
    const s = ctx.state, f = flightOf(ctx);
    const t = norm(ctx, item);
    if (t.kind === "person") throw new ActionRejected("bad_params", "people cannot be hidden in the vault");
    requireFree(ctx, t);
    f.hidden.push({ kind: t.kind, ref: t.ref, qty: t.qty } as FlightState["hidden"][number]);
    if (t.kind === "tablet") s.tablets[t.ref].location = "hidden";
    emit(ctx, "flight_choice", `You hide ${label(ctx, t)} in the house vault.`, {});
  },
});

registerAction("ending", {
  type: "flight_ask",
  handler(ctx, { person }) {
    const s = ctx.state, f = flightOf(ctx);
    if (!personCandidates(ctx).includes(person)) throw new ActionRejected("unknown_target", "you cannot reach that person now");
    if (f.asked.includes(person)) throw new ActionRejected("refused", "you have asked already");
    f.asked.push(person);
    const tp = ctx.idx.townspeople.get(person);
    if (tp) {
      // §24.7 a townsperson answers from his own end: leaving north, he comes; else he declines
      let answer: string;
      if (tp.at_end.fate === "leaves" && NORTH.test(tp.at_end.text)) {
        addTaken(ctx, { kind: "person", ref: person, qty: 1 });
        refreshCap(ctx);
        answer = "I will come with you.";
      } else if (tp.at_end.fate === "leaves") {
        const to = tp.beats.flatMap((b) => b.changes).find((c) => c.person === person && c.kind === "flight")?.to ?? "our own people";
        answer = `We go our own way, to ${to}.`;
      } else answer = "I cannot leave; my place is here.";
      (f.answers ??= {})[person] = answer;
      emit(ctx, "said", `${tp.name}: "${answer}"`, { person });
      return;
    }
    const p = ctx.idx.people.get(person)!;
    const pl = heldPledge(s, person);
    if (p.flight === "go_with_player_if_asked" && !(pl && pl.kind === "person" && p.flight !== "go_with_player_if_asked")) {
      addTaken(ctx, { kind: "person", ref: person, qty: 1 });
      refreshCap(ctx);
      emit(ctx, "said", `${p.name}: "I will come with you."`, { person });
    } else if (p.flight === "kin") {
      emit(ctx, "said", `${p.name}: "I go to my own kin."`, { person });
    } else {
      emit(ctx, "said", `${p.name}: "I stay here."`, { person });
    }
  },
});

registerAction("ending", {
  type: "flight_depart",
  handler(ctx) {
    const s = ctx.state, f = flightOf(ctx);
    for (const t of Object.values(s.tablets)) if (t.status !== "settled" && t.status !== "voided") t.uncollectable = true;
    const carried = { silver: 0, lots: 0, tablets: 0, people: 0 };
    for (const t of f.taken) {
      if (t.kind === "silver") carried.silver += t.qty;
      else if (t.kind === "lot") carried.lots += 1;
      else if (t.kind === "tablet") carried.tablets += 1;
      else carried.people += 1;
    }
    record(ctx, "carried_silver_shekels", carried.silver);
    record(ctx, "carried_lots", carried.lots);
    record(ctx, "carried_tablets", carried.tablets);
    record(ctx, "carried_people", carried.people);
    record(ctx, "hidden_things", f.hidden.length);
    emit(ctx, "departed", "You leave Ur by the north road.", {});
    finish(ctx, "flight");
  },
});

// ---------- the epilogue ----------

const n = (s: GameState, k: string) => s.record[k] ?? 0;
const plural = (k: number, one: string, many = `${one}s`) => `${k} ${k === 1 ? one : many}`;
const times = (k: number) => (k === 1 ? "once" : k === 2 ? "twice" : `${k} times`);
const andList = (xs: string[]) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} and ${xs[xs.length - 1]}`);
/** One sentence from its clauses, those with nothing to count (0, "", false) left out; nothing when no lead. */
function say(L: string[], lead: (string | number | false)[], rest: (string | number | false)[] = []) {
  const head = lead.filter((x): x is string => typeof x === "string" && !!x);
  if (!head.length) return;
  const tail = rest.filter((x): x is string => typeof x === "string" && !!x);
  L.push(`${andList(head)}${tail.length ? `; ${andList(tail)}` : ""}.`);
}

/** The neutral record (§15.4): fixed templates with numbers, from the player's actions only. */
export function epilogueLines(ctx: Ctx, cause: "flight" | "death_wound" | "death_sentence"): string[] {
  const s = ctx.state;
  const days = Math.floor(s.t / MOMENTS_PER_DAY);
  const L: string[] = [];
  if (cause !== "flight") L.push(DEATH_LINES[cause](days));
  else L.push(`You were in the city ${days} days.`);
  // signs learned in the city: those known now that the scenario did not start with
  const atStart = new Set(ctx.idx.set.scenario.known_signs);
  const learned = s.literacy.known_signs.filter((x) => !atStart.has(x)).length;
  L.push(`You walked in ${plural(s.player.visited_districts.length, "district")} and learned ${learned ? plural(learned, "sign") : "no signs"}.`);
  // every other line: plain sentences; a clause with nothing to count is left out, and a line
  // with nothing at all is left out (§15.4)
  const bl = n(s, "bought_lots"), sl = n(s, "sold_lots");
  if (bl) say(L, [`You bought goods ${times(bl)} for ${silverWords(n(s, "bought_grains"))}`], [sl && `you sold goods ${times(sl)} for ${silverWords(n(s, "sold_grains"))}`]);
  else say(L, [sl && `You sold goods ${times(sl)} for ${silverWords(n(s, "sold_grains"))}`]);
  const debts = Object.values(s.debts);
  const lent = debts.filter((d) => d.creditor === "player");
  const owed = debts.filter((d) => d.debtor === "player");
  const st = (list: typeof debts, ...ks: string[]) => list.filter((d) => ks.includes(d.status)).length;
  if (lent.length) {
    const ext = lent.filter((d) => d.extended_times > 0).length;
    say(L, [`You lent ${times(lent.length)}`], [
      [st(lent, "paid"), "collected"], [ext, "extended"], [st(lent, "forgiven"), "forgiven"], [st(lent, "defaulted"), "not repaid"],
    ].filter(([k]) => k).map(([k, w]) => `${plural(k as number, "debt was", "debts were")} ${w}`));
  }
  if (owed.length) {
    const paid = st(owed, "paid"), left = st(owed, "open", "due", "extended", "defaulted");
    say(L, [`You borrowed ${times(owed.length)}`], [paid && `you repaid ${paid === owed.length && paid > 1 ? "all of it" : plural(paid, "debt")}`, left && `you left ${plural(left, "debt")} owing`]);
  }
  const pledges = Object.values(s.pledges).filter((p) => p.holder === "player");
  if (pledges.length) L.push(`You took ${plural(pledges.length, "pledge")}.`);
  const seized = n(s, "seized_people"), released = n(s, "released_people");
  say(L, [seized && `You seized ${plural(seized, "person", "people")}`, released && `${seized ? "released" : "You released"} ${plural(released, "person", "people")}`]);
  const jobs = Object.values(s.jobs).filter((j) => j.status !== "offered");
  const rep = (r: string) => jobs.filter((j) => j.report === r).length;
  const court = (r: string) => jobs.filter((j) => j.court_result === r).length;
  if (jobs.length) {
    // the player's reports, one clause, its verb said once: "you reported 1 recovered and 2 as not owed"
    const reports = [
      rep("recovered") && `${rep("recovered")} recovered`, rep("void") && `${rep("void")} as not owed`, rep("false") && `${rep("false")} as not genuine`, rep("failed") && `${rep("failed")} as failed`,
    ].filter((x): x is string => !!x);
    say(L, [`You took ${plural(jobs.length, "commission")}`], [reports.length > 0 && `you reported ${andList(reports)}`]);
    say(L, [court("won") && `Courts in your presence ruled for you ${times(court("won"))}`, court("lost") && `${court("won") ? "against you" : "Courts in your presence ruled against you"} ${times(court("lost"))}`]);
  }
  const cases = Object.values(s.cases);
  const fines = cases.filter((c) => c.fine_from === "player").reduce((a, c) => a + c.fine_paid, 0);
  const brought = cases.filter((c) => c.claimant === "player").length, faced = cases.filter((c) => c.defendant === "player").length;
  say(L, [brought && `You brought ${plural(brought, "case")}`, faced && `${brought ? "faced" : "You faced"} ${plural(faced, "case")}`]);
  const oaths = n(s, "oaths_sworn"), settled = cases.filter((c) => c.stage === "settled").length;
  if (oaths) L.push(`You swore ${plural(oaths, "oath")}.`);
  if (settled) L.push(`You settled ${plural(settled, "case")}.`);
  if (fines) L.push(`You paid ${silverWords(fines)} of silver in fines.`);
  const fights = s.counters.combat ?? 0;
  if (fights) say(L, [`You fought ${times(fights)}`], [n(s, "opponents_down") && `${plural(n(s, "opponents_down"), "opponent")} fell to you`, n(s, "opponents_killed") && `${n(s, "opponents_killed")} died`]);
  // rites by kind, the catch-all kind last and named as such
  const rites = Object.entries(s.fortune.rites_done).filter(([, k]) => (k ?? 0) > 0)
    .sort(([a], [b]) => Number(a === "other") - Number(b === "other") || a.localeCompare(b));
  if (rites.length) L.push(`You performed rites: ${andList(rites.map(([k, v]) => `${k === "other" ? "other rites" : k.replace(/_/g, " ")} ${times(v ?? 0)}`))}.`);
  // §24.7 the townspeople the player came to know, by where they were at the end
  const town = townEnds(ctx);
  if (town) L.push(town);
  if (cause === "flight") {
    const carried = [
      n(s, "carried_silver_shekels") && `${plural(n(s, "carried_silver_shekels"), "shekel")} of silver`,
      n(s, "carried_lots") && `${plural(n(s, "carried_lots"), "lot")} of goods`,
      n(s, "carried_tablets") && plural(n(s, "carried_tablets"), "tablet"),
      n(s, "carried_people") && plural(n(s, "carried_people"), "person", "people"),
    ].filter(Boolean) as string[];
    L.push(carried.length ? `You carried north ${andList(carried)}.` : "You carried nothing north.");
    if (n(s, "hidden_things")) L.push(`You hid ${plural(n(s, "hidden_things"), "thing")} in the house vault.`);
    L.push("Every tablet left in the city could no longer be collected.");
  }
  return L;
}

/** §24.7 "Of the people you came to know, {names} were still in Ur when you left; {names} had gone
 *  before you; {names} had died." Clauses with nobody left out; at most eight names each, first met first. */
function townEnds(ctx: Ctx): string | null {
  const s = ctx.state;
  const day = Math.floor(s.t / MOMENTS_PER_DAY);
  const known = [...new Set(s.player.met)].filter((id) => ctx.idx.townspeople.has(id));
  if (!known.length) return null;
  const stayed: string[] = [], left: string[] = [], died: string[] = [];
  for (const id of known) {
    const p = ctx.idx.townspeople.get(id)!;
    const n = s.people[id];
    const gone = n && !n.alive ? "dead" : n?.fled ? "fled" : townGone(ctx.idx, s, p, day);
    (gone === "dead" ? died : gone === "fled" ? left : stayed).push(p.name);
  }
  const names = (xs: string[]) => andList(xs.slice(0, 8));
  const parts = [
    stayed.length && `${names(stayed)} ${stayed.length === 1 ? "was" : "were"} still in Ur when you left`,
    left.length && `${names(left)} had gone before you`,
    died.length && `${names(died)} had died`,
  ].filter((x): x is string => !!x);
  return `Of the people you came to know, ${parts.join("; ")}.`;
}

function finish(ctx: Ctx, cause: "flight" | "death_wound" | "death_sentence"): void {
  const s = ctx.state;
  if (cause === "flight") {
    s.phase = "ended";
    emit(ctx, "game_over", "The game is over.", { cause });
  }
  s.epilogue = { cause, lines: epilogueLines(ctx, cause) };
  for (const e of [...ctx.idx.set.codex].sort((a, b) => a.id.localeCompare(b.id))) if (e.spoiler && e.unlock === "ending") unlockCodex(ctx, e.id);
}

registerAfterAction({
  name: "ending.epilogue",
  run(ctx, type, params) {
    const s = ctx.state;
    if (type === "swear") record(ctx, "oaths_sworn");
    if (type === "after_combat" && (params as { choice?: string }).choice === "kill") record(ctx, "opponents_killed");
    if (s.phase === "ended" && s.epilogue && s.epilogue.cause !== "flight" && s.epilogue.lines.length === 0) finish(ctx, s.epilogue.cause);
  },
});

// ---------- view (§17.3 flight, epilogue) ----------

registerViewSection("flight", (ctx) => {
  const s = ctx.state, f = s.flight;
  if (!f || s.phase !== "flight") return null;
  const entry = (t: { kind: string; ref: string; qty: number }) => {
    const e: FlightEntry = { item: itemOf(t), label: label(ctx, t), bulk_milli: bulkOf(ctx, t) };
    if (t.kind === "person" && ctx.idx.townspeople.has(t.ref)) {
      const why = helpedWhy(ctx, t.ref);
      if (why) e.why = why;
      const answer = f.answers?.[t.ref];
      if (answer !== undefined) { e.answer = answer; e.coming = f.taken.some((x) => x.kind === "person" && x.ref === t.ref); }
    }
    return e;
  };
  const cands: { kind: string; ref: string; qty: number }[] = [];
  const shekels = Math.floor(totalSilver(s) / SHEKEL);
  if (shekels > 0) cands.push({ kind: "silver", ref: "silver", qty: shekels });
  for (const l of [...s.inventory].sort((a, b) => a.lot.localeCompare(b.lot))) if (!l.pledged_to && (l.where === "carried" || l.where === "house")) cands.push({ kind: "lot", ref: l.lot, qty: l.qty });
  for (const t of Object.values(s.tablets).sort((a, b) => a.id.localeCompare(b.id))) if (t.holder === "player" && (t.location === "held" || t.location === "stored")) cands.push({ kind: "tablet", ref: t.id, qty: 1 });
  // a townsperson asked and not coming stays listed with his answer (§24.7)
  for (const p of personCandidates(ctx)) if (!f.asked.includes(p) || (f.answers?.[p] !== undefined && !f.taken.some((x) => x.kind === "person" && x.ref === p))) cands.push({ kind: "person", ref: p, qty: 1 });
  return { capacity_milli: flightCapacity(ctx), load_milli: flightLoad(ctx), candidates: cands.map(entry), taken: f.taken.map(entry), hidden: f.hidden.map(entry) };
});

registerViewSection("epilogue", (ctx) => {
  const s = ctx.state;
  if (s.phase !== "ended" || !s.epilogue) return null;
  const c = ctx.idx.codex.get("codex.coda");
  return {
    cause: s.epilogue.cause,
    lines: [...s.epilogue.lines],
    coda: c ? { id: c.id, title: c.title, body: c.body, mark: c.mark, ...(c.source ? { source: c.source } : {}) } : null,
  };
});
