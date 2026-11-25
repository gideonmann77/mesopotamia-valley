// Shared helpers of the stage-2b systems: today, the current place, who is present, services and fees
// of the place, festivals (docs/engine/README.md §3.2, §5.4, §17.4). Helpers only (no actions).

import { dateOfDay, monthIdOfDay, MOMENTS_PER_DAY, splitTime, writtenDay, type Watch } from "../calendar.ts";
import type { Ctx } from "../context.ts";
import { ActionRejected } from "../context.ts";
import { whereIs } from "../schedule.ts";
import type { Month, Person, Place, Rite, Service, ServiceKind } from "../types/content.ts";
import type { GameState } from "../types/state.ts";

export const today = (s: GameState) => Math.floor(s.t / MOMENTS_PER_DAY);
export const nowWatch = (s: GameState): Watch => splitTime(s.t).watch;
export const monthNow = (ctx: Ctx): Month | undefined => ctx.idx.months.get(monthIdOfDay(today(ctx.state)));

/** The written date of a day for tablets (§5.1): year name of its month, month number, written day. */
export function tabletDate(ctx: Ctx, day = today(ctx.state)): { yearname: string; month: number; day: number } {
  const d = dateOfDay(day);
  const m = ctx.idx.months.get(monthIdOfDay(day));
  return { yearname: m?.yearname ?? `yearname.si${d.year}`, month: d.month, day: writtenDay(d.day) };
}

export function placeHere(ctx: Ctx): Place | undefined {
  return ctx.state.player.place ? ctx.idx.places.get(ctx.state.player.place) : undefined;
}

export function personOf(ctx: Ctx, id: string): Person {
  const p = ctx.idx.people.get(id);
  if (!p || !ctx.state.people[id]) throw new ActionRejected("unknown_target", `no such person ${id}`);
  return p;
}

/** People present with the player this watch: inside the player's place, or at doors in his street (§5.4, §12.3). */
export function presentPeople(ctx: Ctx): string[] {
  const s = ctx.state;
  const { day, watch } = splitTime(s.t);
  const out: string[] = [];
  for (const p of ctx.idx.set.people) {
    const w = whereIs(ctx.idx, s, p.id, day, watch);
    if (w.district !== s.player.district) continue;
    if (s.player.place ? w.place === s.player.place && !w.at_door : w.at_door) out.push(p.id);
  }
  return out;
}

/** §24.2 present: principals as above; a townsperson in the player's place, or (in the street) at a spot or a door. */
export function isPresent(ctx: Ctx, id: string): boolean {
  if (!ctx.idx.townspeople.has(id)) return presentPeople(ctx).includes(id);
  const s = ctx.state;
  const { day, watch } = splitTime(s.t);
  const w = whereIs(ctx.idx, s, id, day, watch);
  if (w.district !== s.player.district || w.inside_closed) return false;
  return s.player.place ? w.place === s.player.place && !w.at_door : !!w.spot || w.at_door;
}

/** Reject unless the person is present (`not_here`); returns their content. */
export function requirePresent(ctx: Ctx, id: string): Person {
  const p = personOf(ctx, id);
  if (!isPresent(ctx, id)) throw new ActionRejected("not_here", `${p.name} is not here`);
  return p;
}

/** A service of a kind offered at the current place (terms.hire). */
export function serviceHere(ctx: Ctx, kind: ServiceKind): Service | undefined {
  for (const id of placeHere(ctx)?.terms?.hire ?? []) {
    const s = ctx.idx.services.get(id);
    if (s?.kind === kind) return s;
  }
  return undefined;
}

/** The first service of a kind in content (for defaults that are not tied to a place). */
export function anyService(ctx: Ctx, kind: ServiceKind): Service | undefined {
  return ctx.idx.set.services.find((s) => s.kind === kind);
}

/** A fee in grains: the place's fees[verb], else the service of that kind here, else the default (§3.2). */
export function feeHere(ctx: Ctx, verb: string, kind: ServiceKind | null, dflt: number): number {
  const fees = placeHere(ctx)?.terms?.fees;
  if (fees && fees[verb] !== undefined) return fees[verb];
  if (kind) {
    const s = serviceHere(ctx, kind);
    if (s?.price_grains !== undefined) return s.price_grains;
  }
  return dflt;
}

/** The place has a verb in its `actions`. */
export const placeHas = (p: Place | undefined, verb: Place["actions"][number]) => !!p && p.actions.includes(verb);

/** Festivals of a day (§3.5): the rites whose day matches. */
export function festivalsOn(ctx: Ctx, day: number): Rite[] {
  const m = ctx.idx.months.get(monthIdOfDay(day));
  const d = dateOfDay(day).day;
  return (m?.festivals ?? []).filter((f) => f.day === d).flatMap((f) => {
    const r = ctx.idx.rites.get(f.rite);
    return r ? [r] : [];
  });
}

/** Any need below 25 (§7.1). */
export const needLow = (s: GameState) => s.player.needs.satiety < 25 || s.player.needs.thirst < 25 || s.player.needs.fatigue < 25;

/** Count a neutral epilogue figure (§15.4). */
export function record(ctx: Ctx, key: string, n = 1): void {
  ctx.state.record[key] = (ctx.state.record[key] ?? 0) + n;
}

/** A person's pronouns for event text: he/she, his/her, him/her, capitalised by `cap`. */
export function pron(ctx: Ctx, id: string): { he: string; He: string; his: string; him: string } {
  const f = ctx.idx.people.get(id)?.sex === "f";
  return f ? { he: "she", He: "She", his: "her", him: "her" } : { he: "he", He: "He", his: "his", him: "him" };
}

/** A good's name inside a sentence: "A bowl of beer" → "bowl of beer" (lower case, no article). */
export const bareName = (name: string) => name.replace(/^(a|an|the) /i, "").replace(/^./, (c) => c.toLowerCase());

/** A word in the plural: "bread" → "breads", "bowl" → "bowls"; fish, sheep and words in -s stay. */
function plural(w: string): string {
  if (/(s|fish|sheep|barley|wool|salt|ghee|oil|beer)$/.test(w)) return w;
  if (/[^aeiou]y$/.test(w)) return w.slice(0, -1) + "ies";
  if (/(ch|sh|x)$/.test(w)) return w + "es";
  return w + "s";
}

/** A quantity of a good in words: "1 mina of tin", "60 sila of barley", "flat bread", "2 flat breads", "3 bowls of mutton stew". */
export function goodWords(g: { name: string; unit?: string }, qty: number): string {
  const name = bareName(g.name);
  const unit = g.unit ?? "count";
  if (unit === "count") {
    if (qty === 1) return name;
    const m = /^(\S+)( of .*)$/.exec(name);
    return `${qty} ${m ? plural(m[1]) + m[2] : name.replace(/(\S+)$/, (w) => plural(w))}`;
  }
  return `${qty} ${unit === "mina" && qty !== 1 ? "minas" : unit} of ${name}`;
}

/** A sentence's first letter in capitals. */
export const cap = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);

const TABLET_WORDS: Record<string, string> = {
  loan: "a loan tablet", sale: "a tablet of sale", lease: "a lease tablet", pledge: "a tablet of pledge",
  partnership: "a partnership tablet", verdict: "a tablet of the judges' verdict", no_claim: "a tablet of no further claim",
  lost_certificate: "a tablet for a lost tablet", receipt: "a receipt", letter: "a letter", royal_pass: "a tablet of the king",
};
/** A tablet in words by its template's kind: "a loan tablet", "a receipt". */
export const tabletWords = (kind: string) => TABLET_WORDS[kind] ?? "a tablet";

/** What a pledge is, in words: the person's name, the field, the object. */
export function pledgeWords(ctx: Ctx, p: { kind: string; ref: string }): string {
  if (p.kind === "person" || p.kind === "slave") return ctx.idx.people.get(p.ref)?.name ?? "the pledged person";
  if (p.kind === "field") { const n = ctx.idx.places.get(p.ref)?.name; return n ? `the field, ${n}` : "the field"; }
  const lot = ctx.state.inventory.find((l) => l.lot === p.ref);
  const g = lot && ctx.idx.goods.get(lot.good);
  return g ? `the ${bareName(g.name)}` : "the pledge";
}

/** A content event the game has just shown (events.md, with readings): noted for people to read it (#40). */
export function noteEventSeen(ctx: Ctx, textOrId: string): void {
  const e = ctx.idx.set.events.find((x) => x.readings && (x.id === textOrId || x.text === textOrId));
  if (!e) return;
  const seen = (ctx.state.player.events_seen ??= []);
  seen.push({ id: e.id, day: today(ctx.state) });
  if (seen.length > 12) seen.splice(0, seen.length - 12);
}
