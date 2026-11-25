// Typed reads of the content bundle (engine §3.17) for the panels. The bundle's goods, remedies and
// people carry more than api.ts names; these helpers read the fields the panels use and nothing
// that could vary by game (content is the same in every game). Pure apart from the Store type.

import type { Mark } from "../../../engine/types/content.ts";
import type { Store } from "../store.ts";
import { formatDate, type DateParts } from "../text/format.ts";

export interface GoodInfo {
  id: string; name: string; unit: string; lot: number; price_qty: number; mark: Mark; source?: string;
  food: boolean; drink: boolean; clothing: string | null; amulet: boolean; weapon: boolean; bulk_milli: number;
}

export function goodInfo(store: Store, id: string): GoodInfo {
  const g = store.content?.goods.find((x) => x.id === id) as Record<string, unknown> | undefined;
  const food = g?.food as { satiety?: number; thirst?: number } | undefined;
  const clothing = g?.clothing as { slot?: string } | undefined;
  return {
    id,
    name: (g?.name as string) ?? id,
    unit: (g?.unit as string) ?? "count",
    lot: (g?.lot as number) ?? 1,
    price_qty: (g?.price_qty as number) ?? 1,
    mark: (g?.mark as Mark) ?? "invented",
    source: g?.source as string | undefined,
    food: !!food && (food.satiety ?? 0) > 0,
    drink: !!food && (food.thirst ?? 0) > 0,
    clothing: clothing ? clothing.slot ?? "garment" : null,
    amulet: !!g?.amulet,
    weapon: !!g?.weapon,
    bulk_milli: (g?.bulk_milli as number) ?? 0,
  };
}

export interface RemedyInfo { id: string; name: string; deity: string; kind: string; places: string[]; place_kinds: string[]; grains: number; goods: { good: string; qty: number }[]; moments: number; words: string; mark: Mark; source?: string; asks: boolean }

export function remedies(store: Store): RemedyInfo[] {
  return ((store.content?.remedies ?? []) as Record<string, unknown>[]).map((r) => {
    const cost = (r.cost ?? {}) as { grains?: number; goods?: { good: string; qty: number }[] };
    return {
      id: String(r.id), name: String(r.name ?? r.id), deity: String(r.deity ?? ""), kind: String(r.kind ?? ""),
      places: (r.places as string[]) ?? [], place_kinds: (r.place_kinds as string[]) ?? [],
      grains: cost.grains ?? 0, goods: cost.goods ?? [], moments: Number(r.moments ?? 0), words: String(r.words ?? ""),
      mark: (r.mark as Mark) ?? "invented", source: r.source as string | undefined,
      asks: Array.isArray(r.answers) && (r.answers as unknown[]).length > 0,
    };
  });
}

/** The remedies offered at a place (§7.1: "listing the place's remedies and costs"). */
export function remediesAt(store: Store, placeId: string | null): RemedyInfo[] {
  if (!placeId) return [];
  const kind = store.place(placeId)?.kind ?? "";
  return remedies(store).filter((r) => r.places.includes(placeId) || r.place_kinds.includes(kind));
}

export function powerName(store: Store, id: string): string {
  const p = ((store.content?.powers ?? []) as { id: string; name: string }[]).find((x) => x.id === id);
  return p?.name ?? id;
}

export function serviceInfo(store: Store, id: string): { name: string; mark: Mark; source?: string } {
  const s = store.content?.services.find((x) => x.id === id) as Record<string, unknown> | undefined;
  return { name: String(s?.name ?? id), mark: (s?.mark as Mark) ?? "invented", source: s?.source as string | undefined };
}

const DATE_DAYS = [1, 8, 15, 22];

/**
 * The written date of a game day number (four playable days a month, engine §5.1; the bundle's
 * months in calendar order). Used for deadlines: dates, never "days left" (§5.7).
 */
export function dateOfDay(day: number, months: readonly { id: string; number: number; yearname?: unknown; [k: string]: unknown }[], yearNames: readonly { id: string; king: string; year: number }[]): string {
  const m = months[Math.floor(Math.max(0, day) / 4)];
  if (!m) return `day ${day}`;
  const yn = yearNames.find((y) => y.id === m.yearname);
  const parts: DateParts = { date_day: DATE_DAYS[Math.max(0, day) % 4], month: m.number, month_id: m.id, year: yn?.year ?? 0, king: yn?.king ?? "" };
  return formatDate(parts, months as unknown as { id: string; name: string }[]);
}

export function dateLabel(store: Store, day: number): string {
  const c = store.content;
  return dateOfDay(day, (c?.months ?? []) as never, c?.year_names ?? []);
}
