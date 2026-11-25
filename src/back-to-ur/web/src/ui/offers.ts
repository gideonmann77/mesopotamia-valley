// What the interface offers, from the content bundle and the view only (docs/client/README.md
// §5.5, §7.1; engine §3.2, §17.2, §17.4). The client never offers an action the view does not:
// a place's controls are its world verbs (the bundle's `places[].actions`) mapped to engine
// actions by the §3.2 table and kept only when the view's `actions_available` has them; a
// person's or a door's controls are their `interactables[].actions`. Quotes follow §17.2. Pure.

import type { ActionType } from "../../../engine/types/actions.ts";
import type { View } from "../api.ts";
import { formatSilver } from "../text/format.ts";

/** Engine §3.2: world verb → the engine actions it allows. */
export const VERB_ACTIONS: Record<string, readonly ActionType[]> = {
  talk: ["talk", "approach", "give"],
  buy: ["buy"],
  sell: ["sell"],
  weigh: ["check_weights"],
  hire: ["hire"],
  rent: ["rent"],
  store: ["store", "take", "rent", "retrieve_tablet"],
  lend: ["lend", "repay"],
  borrow: ["borrow", "repay"],
  write: ["lend", "borrow", "repay", "request_certificate"],
  read: ["read", "ask_reading", "investigate"],
  swear: ["swear"],
  offer: ["rite"],
  consult: ["seek_healer", "rite", "investigate"],
  eat: ["eat"],
  drink: ["drink"],
  sleep: ["sleep"],
  work: ["work"],
  petition: ["sue", "appear", "request_order", "denounce", "settle"],
  search: ["search"],
  learn: ["study", "tutor"],
};

/** What a place card offers to rent: the rooms and stores the place lets, nothing else (a house of your own lets none). */
export function rentChoices(services: readonly { kind: string }[]): { value: string; text: string }[] {
  return services.filter((s) => s.kind === "room" || s.kind === "storage").map((s) => ({ value: s.kind, text: s.kind === "room" ? "a room" : "a store" }));
}

export interface PlaceLike { id: string; actions?: readonly string[] }

/** The engine actions a place's world verbs allow (before the view's gate). */
export function placeVerbActions(place: PlaceLike | null | undefined): Set<ActionType> {
  const out = new Set<ActionType>();
  for (const v of place?.actions ?? []) for (const a of VERB_ACTIONS[v] ?? []) out.add(a);
  return out;
}

/** An action the player can take at this place now: the place allows it and the view offers it. */
export function placeOffers(place: PlaceLike | null | undefined, view: Pick<View, "actions_available">, t: ActionType): boolean {
  return placeVerbActions(place).has(t) && view.actions_available.includes(t);
}

/** The actions the view offers on one interactable (a person, a door, an exit). */
export function targetOffers(view: Pick<View, "district" | "actions_available">, target: string, t: ActionType): boolean {
  const it = view.district.interactables.find((i) => i.target === target);
  return !!it && it.actions.includes(t) && view.actions_available.includes(t);
}

type MarketEntry = View["here"]["market"][number];

/**
 * §17.2: prices are for `per_qty`; any other quantity is shown as "about ⌈qty × price[h] /
 * per_qty⌉" (the exact sum comes in the bought or sold event). `exact` is true only for per_qty.
 */
export function quoteFor(e: MarketEntry, mode: "buy" | "sell", haggle: 0 | 1 | 2, qty: number): { grains: number; exact: boolean } {
  const price = mode === "buy" ? e.ask[haggle] : e.bid[haggle];
  if (qty === e.per_qty) return { grains: price, exact: true };
  return { grains: Math.ceil((qty * price) / Math.max(1, e.per_qty)), exact: false };
}

/** §17.4 `sue.claim.kind`, with the words the court panel shows. */
export const CLAIM_KINDS: readonly { value: string; text: string; amount: boolean }[] = [
  { value: "debt", text: "an unpaid debt", amount: true },
  { value: "silver", text: "silver owed to you", amount: true },
  { value: "barley", text: "barley owed to you", amount: true },
  { value: "goods", text: "goods owed to you", amount: true },
  { value: "theft", text: "theft", amount: true },
  { value: "injury", text: "an injury done to you", amount: true },
  { value: "false_weights", text: "false weights", amount: true },
  { value: "kill", text: "a killing (before the judges; a capital charge)", amount: false },
];

/** §17.4 `request_order.kind`. */
export const ORDER_KINDS: readonly { value: "enter" | "hold" | "field"; text: string }[] = [
  { value: "enter", text: "enter a house" },
  { value: "hold", text: "hold a person" },
  { value: "field", text: "take a field" },
];

/** People held in pledge on the player's loans (the subjects of `set_work` and `release`). */
export function pledgedPeople(view: Pick<View, "credit">): string[] {
  return [...new Set(view.credit.filter((c) => c.role === "creditor" && c.pledge && (c.pledge.kind === "person" || c.pledge.kind === "slave")).map((c) => c.pledge!.ref))];
}

/** Templates a forger can write (§17.4: a template id from the bundle's `templates`), with their slots. */
export interface TemplateInfo { id: string; kind: string; loan_type?: string | null; slots: Record<string, string> }
export function forgeryTemplates(templates: readonly TemplateInfo[] | undefined): TemplateInfo[] {
  return [...(templates ?? [])].sort((a, b) => a.kind.localeCompare(b.kind) || a.id.localeCompare(b.id));
}

type Goal = View["jobs"][number]["goal"];
interface Namer { nameOf(id: string): string }

/** An errand's goal in words (§5.7), from the view's `jobs[].goal`; null when there is none. */
export function goalWords(goal: Goal | undefined, store: Namer, markedPerson?: string | null): string | null {
  if (!goal) return null;
  const p = goal.params as Record<string, unknown>;
  // a goal that names nobody is done with the person its marker names (engine §16)
  const who = typeof p.person === "string" ? store.nameOf(p.person) : markedPerson ? store.nameOf(markedPerson) : null;
  const sum = typeof p.silver_grains === "number" ? `${formatSilver(p.silver_grains)} of silver` : null;
  // a good's name in a sentence is not capitalised ("Buy flat bread.")
  const good = typeof p.good === "string" ? store.nameOf(p.good).replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()) : null;
  const place = typeof p.place === "string" ? store.nameOf(p.place) : null;
  // a goal of several goods (engine §16): "2 flat bread and a bowl of beer"; "a or b" reads as the first
  const goods = Array.isArray(p.goods) ? (p.goods as { good: string; qty: number }[]).map((x) => {
    const n = store.nameOf(x.good.split("|")[0]).replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());
    return x.qty > 1 ? `${x.qty} ${n}` : n;
  }) : null;
  const goodsWords = goods ? (goods.length < 2 ? goods.join("") : `${goods.slice(0, -1).join(", ")} and ${goods[goods.length - 1]}`) : null;
  switch (goal.action) {
    case "give": return `Give ${who ?? "them"} ${sum ?? goodsWords ?? good ?? "what they ask"}.`;
    case "have": return `Buy ${good ?? "it"}, or bring some you carry.`;
    case "buy": return typeof p.qty === "number" && p.qty > 1 ? `Buy ${p.qty} ${good ?? "of it"}${who ? ` from ${who}` : ""} (one at a time or together).` : `Buy ${good ?? "it"}${who ? ` from ${who}` : ""}.`;
    case "sell": return `Sell ${good ?? "your goods"}${who ? ` to ${who}` : ""}.`;
    case "enter": return `Go to ${place ?? "the place"}.`;
    case "talk": return `Speak with ${who ?? "them"}.`;
    default: return `${goal.action.replace(/_/g, " ").replace(/^./, (c) => c.toUpperCase())}${who ? ` (${who})` : place ? ` (${place})` : ""}.`;
  }
}

/** Where an open commission can be done now (§5.7 Commissions): its first marker that is `now`, else "Not now:" the first. */
export function whereNow(j: Pick<View["jobs"][number], "markers">, store: Namer): string | null {
  const m = j.markers.find((x) => x.now) ?? j.markers[0];
  if (!m) return null;
  const at = [m.person ? store.nameOf(m.person) : null, m.place ? `at ${store.nameOf(m.place)}` : null].filter(Boolean).join(", ");
  const words = m.person ? at : m.place ? store.nameOf(m.place) : "";
  return `${m.now ? "Now" : "Not now"}: ${words ? `${words}, ` : ""}in ${theDistrict(store.nameOf(m.district))}`;
}
const theDistrict = (n: string) => (/^the /i.test(n) ? n.replace(/^The /, "the ") : `the ${n}`);

/** §5.3: a shut door is tried with `enter` (the house-search lesson) only at a private house an open commission (not an errand) marks. */
export function doorTried(v: Pick<View, "jobs">, door: View["district"]["doors"][number]): boolean {
  return door.kind === "private" && v.jobs.some((j) => !j.goal && !/^closed/.test(j.status) && j.markers.some((m) => m.place === door.place));
}

/** What an open errand asks the player to give this person, for the give form's default. */
export function errandAsk(view: Pick<View, "jobs">, person: string): { silver_grains: number } | null {
  for (const j of view.jobs) {
    const g = j.goal;
    if (!g || g.action !== "give" || /^closed/.test(j.status)) continue;
    const p = g.params as Record<string, unknown>;
    if (p.person === person && typeof p.silver_grains === "number") return { silver_grains: p.silver_grains };
  }
  return null;
}

/** A claim's kind in words from the player's side: "to you" as claimant, "to him"/"to her" as defendant. */
export function claimWords(kind: string, role: "claimant" | "defendant", otherSex: "m" | "f" | undefined): string {
  const text = CLAIM_KINDS.find((k) => k.value === kind)?.text ?? kind.replace(/_/g, " ");
  return role === "claimant" ? text : text.replace(/ to you\b/, ` to ${otherSex === "f" ? "her" : "him"}`);
}

/**
 * §5.5: what the trade view opens on — the good an open errand asks the player to buy here, or,
 * for an errand to sell, the first good he carries that they buy here (the tin). Null when no
 * open errand asks for anything traded here.
 */
export function errandTrade(view: Pick<View, "jobs" | "here" | "player">): { mode: "buy" | "sell"; good: string } | null {
  const market = view.here.market ?? [];
  const carried = (good: string) => (view.player.inventory ?? []).some((i) => i.good === good && i.where === "carried" && i.qty > 0);
  for (const j of view.jobs) {
    const g = j.goal;
    if (!g || /^closed/.test(j.status)) continue;
    const p = g.params as Record<string, unknown>;
    if (g.action === "buy" || g.action === "have") {
      const good = typeof p.good === "string" ? p.good : null;
      if (good && market.some((e) => e.good === good && e.ask.some((x) => x > 0))) return { mode: "buy", good };
    }
    // a goal of goods to hand over: the first still wanting that is sold here (engine §16)
    if (g.action === "give" && Array.isArray(p.goods)) {
      const qtyOf = (good: string) => (view.player.inventory ?? []).filter((i) => i.good === good && i.where === "carried").reduce((a, i) => a + i.qty, 0);
      for (const line of p.goods as { good: string; qty: number }[]) {
        const alts = line.good.split("|");
        if (alts.reduce((a, x) => a + qtyOf(x), 0) >= line.qty) continue;
        const sold = alts.find((x) => market.some((e) => e.good === x && e.ask.some((y) => y > 0)));
        if (sold) return { mode: "buy", good: sold };
      }
    }
    if (g.action === "sell") {
      const e = market.find((m) => (typeof p.good !== "string" || m.good === p.good) && m.bid.some((x) => x > 0) && carried(m.good));
      if (e) return { mode: "sell", good: e.good };
    }
  }
  return null;
}
