// Trade panel helpers (docs/client/README.md §5.5). Pure.

import { formatQty } from "../text/format.ts";
import type { ScalePhase } from "./weights.ts";

const PAN_CAP = 3;

/** What the goods' pan shows for a quantity: up to three copies, and a ×N mark above when more than one. */
export function panLoad(unit: string, qty: number, lot: number): { copies: number; mark: string | null } {
  const q = Math.max(0, Math.floor(qty));
  const pieces = unit === "count" || !unit ? q : Math.max(1, Math.round(q / Math.max(1, lot)));
  if (pieces <= 1) return { copies: 1, mark: null };
  return { copies: Math.min(PAN_CAP, pieces), mark: unit === "count" || !unit ? `×${q}` : formatQty(unit, q) };
}

/** The beam's lean in words, under the scale. */
export function tiltWords(phase: ScalePhase, haggle: 0 | 1 | 2, mode: "buy" | "sell"): string {
  if (phase === "idle") return "";
  if (phase === "struck") return "The beam is level: the silver balances the goods.";
  if (phase === "refused") return "They would not take that price.";
  if (haggle === 0) return "The beam leans to the goods until you put in their price.";
  return mode === "buy" ? "The beam leans further: you offer less than they ask." : "The beam leans further: you ask more than they offer.";
}

/** Carried goods as "3 flat bread, 1 gur 30 sila of barley"; "nothing" when none. */
export function carriedList(inv: { good: string; qty: number; where: string }[], info: (good: string) => { name: string; unit: string }): string {
  const sums = new Map<string, number>();
  for (const i of inv) if (i.where === "carried" && i.qty > 0) sums.set(i.good, (sums.get(i.good) ?? 0) + i.qty);
  const parts = [...sums].map(([good, q]) => {
    const g = info(good);
    const name = g.name.toLowerCase();
    return g.unit === "count" || !g.unit ? `${q} ${name}` : `${formatQty(g.unit, q)} of ${name}`;
  });
  if (!parts.length) return "nothing";
  if (parts.length > 4) return `${parts.slice(0, 4).join(", ")} and ${parts.length - 4} more`;
  return parts.join(", ");
}

/** §5.5 a price favour of a townsperson of this district: said before the purchase (engine §24.5.2). */
export function favourLine(store: { view: import("../api.ts").View | null; content: import("../api.ts").ContentBundle | null; nameOf(id: string): string }): string | null {
  const v = store.view;
  if (!v) return null;
  const f = (v.favours ?? []).find((x) => x.kind === "price" && store.content?.townspeople?.find((t) => t.id === x.person)?.district === v.player.district);
  return f ? `${store.nameOf(f.person)}'s word goes before you here: a tenth comes off your next purchase.` : null;
}

/** §5.5 the result line: a favour used is said before the purchase it served. */
export function resultWith(favour: string | null, line: string): string {
  return favour ? `${favour} ${line}` : line;
}

/** #60, §5.5: the sum weighed while a price favour will be used — a tenth (rounded down) off, as the engine takes it. */
export const withFavour = (grains: number, favour: boolean): number => (favour ? grains - Math.floor(grains / 10) : grains);

/** §5.5: a Buy or Sell the engine refused, as the result line: "Not bought: …" with the reason in the world's words. */
export function refusedResult(mode: "buy" | "sell", line: string): string {
  const why = line.trim().replace(/^./, (c) => c.toLowerCase()).replace(/[.]?$/, ".");
  return `${mode === "buy" ? "Not bought" : "Not sold"}: ${why}`;
}
