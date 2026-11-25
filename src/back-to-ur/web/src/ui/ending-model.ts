// The ending's data (docs/client/README.md §5.13; engine §15.3–§15.5). The view types the flight's
// candidates, taken and hidden lists as unknown[]; this reads any of the item shapes the action
// table names (silver + qty, lot, tablet, person), either bare or under `item`, and drops the
// rest. The epilogue is paged by the player, at most three lines a box (§7). Pure.

import type { FlightItem } from "../../../engine/types/actions.ts";
import { pageText } from "./pager.ts";

export interface FlightEntry { kind: "silver" | "lot" | "tablet" | "person"; item: FlightItem; label: string | null; bulk_milli: number | null;
  /** engine §24.7 a helped townsperson: why offered; once asked, his answer and whether he comes */
  why?: string; answer?: string; coming?: boolean }

function asItem(x: unknown): FlightItem | null {
  if (!x || typeof x !== "object") return null;
  const o = x as Record<string, unknown>;
  if (o.silver === true && typeof o.qty === "number") return { silver: true, qty: o.qty };
  if (typeof o.lot === "string") return typeof o.qty === "number" ? { lot: o.lot, qty: o.qty } : { lot: o.lot };
  if (typeof o.tablet === "string") return { tablet: o.tablet };
  if (typeof o.person === "string") return { person: o.person };
  return null;
}

export function flightEntries(raw: readonly unknown[] | null | undefined): FlightEntry[] {
  const out: FlightEntry[] = [];
  for (const x of raw ?? []) {
    if (!x || typeof x !== "object") continue;
    const o = x as Record<string, unknown>;
    const item = asItem(o.item) ?? asItem(o);
    if (!item) continue;
    const kind = "silver" in item ? "silver" : "lot" in item ? "lot" : "tablet" in item ? "tablet" : "person";
    out.push({ kind, item, label: typeof o.label === "string" ? o.label : null, bulk_milli: typeof o.bulk_milli === "number" ? o.bulk_milli : null,
      ...(typeof o.why === "string" ? { why: o.why } : {}), ...(typeof o.answer === "string" ? { answer: o.answer } : {}), ...(typeof o.coming === "boolean" ? { coming: o.coming } : {}) });
  }
  return out;
}

export const itemKey = (i: FlightItem) => JSON.stringify(i);

/** §5.13 the rows the flight lists: every candidate, and a person already coming (the engine lists him under taken). */
export function flightRows(f: { candidates?: readonly unknown[]; taken?: readonly unknown[] }): FlightEntry[] {
  const rows = flightEntries(f.candidates);
  const have = new Set(rows.map((r) => itemKey(r.item)));
  for (const t of flightEntries(f.taken)) if (t.kind === "person" && !have.has(itemKey(t.item))) rows.push(t);
  return rows;
}

/** Group epilogue lines into pages of at most three wrapped lines; a line is never split. */
export function epiloguePages(lines: readonly string[], cols = 60): string[][] {
  const pages: string[][] = [];
  let cur: string[] = [];
  let used = 0;
  for (const l of lines) {
    const h = pageText(l, cols)[0].split("\n").length + (pageText(l, cols).length - 1) * 3;
    if (cur.length && used + h > 3) {
      pages.push(cur);
      cur = [];
      used = 0;
    }
    cur.push(l);
    used += h;
  }
  if (cur.length) pages.push(cur);
  return pages;
}
