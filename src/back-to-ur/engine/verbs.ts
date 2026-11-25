// The here verbs (docs/engine/README.md §17.2 "The here verbs"; client §5.0 rule 3): what the player
// can do where he stands, each tried on a copy of the state through the same `apply` the action
// goes through, so the view never offers what would be refused, and each refusal is said plainly
// with what would make it possible.

import { splitTime } from "./calendar.ts";
import type { ContentIndex } from "./content_index.ts";
import { ActionRejected, type Ctx } from "./context.ts";
import { quote } from "./systems/trade.ts";
import { apply } from "./dispatch.ts";
import type { GameState } from "./types/state.ts";
import type { HereVerb } from "./types/view.ts";
import { whereIs } from "./schedule.ts";

/** Whether a person is in the place the player is in now (by his schedule and state). */
function presentAt(idx: ContentIndex, s: GameState, person: string): boolean {
  const { day, watch } = splitTime(s.t);
  const w = whereIs(idx, s, person, day, watch);
  return !!s.player.place && w.place === s.player.place && !w.at_door;
}

type Cand = { verb: string; label: string; type: string; params: Record<string, unknown>; primary?: boolean; grains?: number; where?: string };

const lower = (x: string) => x.replace(/^(A|An|The) /, (m) => m.toLowerCase());
const bare = (x: string) => x.replace(/^(a|an|the) /i, "").replace(/^./, (c) => c.toLowerCase());

/** Where a good is sold, in words ("the Quay Booths"), for a refusal's way round it. */
function soldAt(idx: ContentIndex, good: (g: string) => boolean): string | null {
  const names = idx.set.places.filter((p) => (p.terms?.goods ?? []).some((e) => e.sells && good(e.good))).map((p) => lower(p.name));
  if (!names.length) return null;
  return names.length === 1 ? names[0] : `${names.slice(0, 2).join(" and ")}`;
}

/** A refusal in plain words, with the way round it where there is one. */
function plain(idx: ContentIndex, c: Cand, e: ActionRejected): string {
  const msg = e.message.replace(/^./, (x) => x.toUpperCase());
  if (c.type === "repair_house" && e.code === "not_enough_goods") {
    const where = soldAt(idx, (g) => !!idx.goods.get(g)?.material);
    return `You need straw and clay for the roof${where ? `; ${where} sell them` : ""}.`;
  }
  if (c.type === "repair_house" && c.params.method === "hire" && e.code === "not_here") return "Hire a plasterer first; the masons' yard hires them out.";
  if (c.type === "sleep" && e.code === "refused") return "It is too early to sleep; come back in the evening.";
  if (c.verb === "give_errand" && e.code === "not_enough_goods") return `You do not carry it all yet${c.where ? `; ${c.where}` : ""}.`;
  if (e.code === "not_enough_silver") return `You do not carry enough silver: ${e.message.replace(/^you /, "you ")}.`;
  return `${msg}.`.replace(/\.\.$/, ".");
}

function candidates(idx: ContentIndex, s: GameState): Cand[] {
  const out: Cand[] = [];
  const here = s.player.place ? idx.places.get(s.player.place) : undefined;
  const has = (v: string) => !!here && (here.actions as string[]).includes(v);
  const { watch } = splitTime(s.t);
  const atHome = !!here && here.id === s.player.home;
  const lodging = !!here && (has("sleep") || s.player.rentals.some((r) => r.place === here.id && r.what === "room"));
  const night = watch === "evening" || watch === "night";
  if (atHome || lodging) out.push({ verb: "sleep", label: "Sleep until dawn", type: "sleep", params: {}, primary: night });
  // §16 the hand-over: what an open errand asks to be given to someone here ("Give Amat-Ninsun the bread and beer")
  for (const inst of Object.values(s.jobs).sort((a, b) => a.id.localeCompare(b.id))) {
    const job = idx.jobs.get(inst.job);
    const gp = job?.goal?.params as { person?: string; goods?: unknown[] } | undefined;
    if (!job || job.mode !== "errand" || job.goal?.action !== "give" || !gp?.goods || !gp.person || inst.status !== "accepted") continue;
    const p = idx.people.get(gp.person);
    if (!p || !s.player.place || !presentAt(idx, s, gp.person)) continue;
    const marks = (job.marks ?? []).map((m) => idx.places.get(m)?.name).filter((x): x is string => !!x).map(lower);
    out.push({ verb: "give_errand", label: `Give ${p.name} the ${job.title.replace(/ for .*$/, "").toLowerCase()}`, type: "give", params: { person: gp.person, job: inst.id }, primary: true, where: marks.length ? `${marks.join(" and ")} ${marks.length > 1 ? "sell" : "sells"} it` : undefined });
  }
  // food carried, the most filling first
  const carried = new Map<string, number>();
  for (const l of s.inventory) if (l.where === "carried" && !l.pledged_to) carried.set(l.good, (carried.get(l.good) ?? 0) + l.qty);
  const foods = [...carried.entries()].map(([g, q]) => ({ g: idx.goods.get(g)!, q })).filter((x) => x.g?.food && x.q >= x.g.lot);
  foods.sort((a, b) => (b.g.food!.satiety - a.g.food!.satiety) || a.g.id.localeCompare(b.g.id));
  for (const f of foods.filter((x) => x.g.food!.satiety >= x.g.food!.thirst)) out.push({ verb: "eat", label: `Eat the ${bare(f.g.name)} you carry`, type: "eat", params: { good: f.g.id, lots: 1 } });
  // a meal where food is sold and eaten
  if (here && has("eat") && has("buy")) {
    for (const e of here.terms?.goods ?? []) {
      const g = idx.goods.get(e.good);
      if (!e.sells || !g?.food || g.food.satiety < 15) continue;
      if (e.watches && !e.watches.includes(watch)) continue;
      if (e.months) continue;
      out.push({ verb: "eat_meal", label: `Eat ${bare(g.name)} here`, type: "buy", params: { good: g.id, qty: g.lot, haggle: 0, weights: "theirs", eat: true } });
    }
  }
  // drink: water where there is water, then drink carried
  if (here && (here.kind === "well" || here.terms?.water)) out.push({ verb: "drink", label: "Drink water", type: "drink", params: { source: "water" } });
  for (const f of [...carried.entries()].map(([g, q]) => ({ g: idx.goods.get(g)!, q })).filter((x) => x.g?.food && x.q >= x.g.lot && x.g.food.thirst > x.g.food.satiety)) {
    out.push({ verb: "drink", label: `Drink the ${bare(f.g.name)} you carry`, type: "drink", params: { source: f.g.id } });
  }
  out.push({ verb: "rest", label: "Rest a watch without sleeping", type: "rest", params: { watches: 1 } });
  if (atHome) {
    out.push({ verb: "repair_house", label: "Repair the roof yourself", type: "repair_house", params: { method: "self" } });
    if (s.player.hires.some((h) => h.kind === "plasterer")) out.push({ verb: "repair_house", label: "Have your plasterer repair the roof", type: "repair_house", params: { method: "hire" } });
  }
  if (here && has("work")) out.push({ verb: "work", label: "Work here a watch", type: "work", params: { watches: 1 } });
  if (here?.terms?.school) out.push({ verb: "study", label: "Study signs at the school", type: "study", params: {} });
  out.push({ verb: "wait", label: "Wait a watch", type: "wait", params: { watches: 1 } });
  return out;
}

/** §17.2 `here.verbs`, in the order the here view lists them. */
export function hereVerbs(idx: ContentIndex, s: GameState): HereVerb[] {
  if (s.phase !== "play" || s.combat) return [];
  const verbs: HereVerb[] = [];
  for (const c of candidates(idx, s)) {
    let ok = true, why: string | null = null, moments = 0, grains = 0;
    try {
      const r = apply(idx, s, { type: c.type, params: c.params } as never, { dry: true });
      moments = r.state.t - s.t;
      // a purchase is quoted at its asked price (a trader's hidden short weight never shows here)
      grains = c.type === "buy"
        ? quote({ idx, state: s, events: [] } as unknown as Ctx, String(c.params.good), s.player.district, "buy", 0, Number(c.params.qty))
        : Math.max(0, s.player.silver_grains - r.state.player.silver_grains);
    } catch (e) {
      if (!(e instanceof ActionRejected)) throw e;
      ok = false;
      why = plain(idx, c, e);
      if (c.type === "sleep") moments = 0;
    }
    if (!ok && (c.verb === "wait" || c.verb === "work" || c.verb === "study" || c.verb === "eat_meal")) continue;
    verbs.push({ verb: c.verb, label: c.label, action: { type: c.type, params: c.params }, moments, grains, ok, why, primary: !!c.primary && ok });
  }
  // a refused sleep at home in the day is shown greyed but never first
  const sleep = verbs.findIndex((v) => v.verb === "sleep");
  if (sleep > 0 || (sleep === 0 && !verbs[0].ok)) verbs.push(...verbs.splice(sleep, 1));
  return verbs;
}
