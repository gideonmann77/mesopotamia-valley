import type { District, NpcRole } from '../core/api';

/** What things cost, where and when, and who will buy (docs/v2/play.md §6). Pure. */

export interface Priced {
  id: string;
  /** Base price of one unit, grains. */
  price: number;
  /** Districts where it is made or landed (cheap), and where it is wanted (dear), when the content says. */
  where?: readonly string[];
  wanted?: readonly string[];
  /** Twelve factors, months I–XII, when the content gives them. */
  season?: readonly number[];
}
type Kind = District['kind'];
type Class = 'import' | 'river' | 'food' | 'cloth' | 'field' | 'other';

const CLASS: Record<string, Class> = {};
const put = (c: Class, ...ids: string[]) => { for (const i of ids) CLASS[i] = c; };
put('import', 'good.tin', 'good.copper', 'good.bitumen', 'good.sesame_oil', 'good.carnelian');
put('river', 'good.dried_fish', 'good.reed_mats', 'good.salt', 'item.grilled_fish', 'item.raw_fish');
put('food', 'good.ghee', 'good.beer', 'item.bread', 'item.beer_bowl', 'item.stew', 'item.onions');
put('field', 'good.barley', 'good.sesame', 'good.dates', 'good.sheep', 'good.wool');
put('cloth', 'good.textile', 'item.tunic', 'item.shawl');

/** Factors by the kind of district. Invented; everything within a quarter either way. */
const PLACE: Record<Class, Partial<Record<Kind, number>>> = {
  import: { harbour: 0.75, quay: 0.75, river: 0.8, precinct: 1.25, fields: 1.15, marsh: 1.15 },
  river: { harbour: 0.75, quay: 0.75, river: 0.75, marsh: 0.75, precinct: 1.25, fields: 1.1 },
  food: { precinct: 1.25, harbour: 1.1, quay: 1.1, fields: 0.85, marsh: 1.1 },
  field: { fields: 0.75, grove: 0.75, precinct: 1.25, marsh: 1.1 },
  cloth: { harbour: 1.25, quay: 1.25, precinct: 1.15 },
  other: { precinct: 1.1 },
};
/** The harbour quarter is houses by its kind but a quayside by its trade. */
const QUAYSIDE = new Set(['north_quarter']);

export function placeFactor(good: string, kind: Kind | null, district?: string): number {
  if (!kind) return 1;
  const k: Kind = district && QUAYSIDE.has(district) ? 'harbour' : kind;
  return PLACE[CLASS[good] ?? 'other'][k] ?? 1;
}

/** Version 1's seasonal rules (docs/world/goods.md), months I–XII. */
const SEASON: Record<string, readonly number[]> = {
  'good.barley': [0.6, 0.6, 0.6, 0.6, 0.6, 1, 1, 1, 1, 1, 1, 1],
  'good.sesame': [1, 1, 1, 1, 0.75, 0.75, 0.75, 1, 1, 1, 1, 1],
  'good.sesame_oil': [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.2, 1.2],
  'good.ghee': [0.8, 0.8, 0.8, 1, 1, 1, 1, 1, 1, 1, 1, 1],
  'good.dates': [1.2, 1.2, 1.2, 1.2, 1, 0.5, 0.5, 1, 1, 1, 1, 1],
  'good.wool': [0.7, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 0.7],
  'good.dried_fish': [1, 1, 1, 1, 1, 1, 1, 1, 0.8, 0.8, 0.8, 0.8],
  'good.reed_mats': [1, 1, 1, 1, 1, 1, 1, 1.3, 1.3, 1.3, 1, 1],
  'good.sheep': [1.08, 0.9, 1, 1, 1, 1, 1, 1, 1, 1.2, 1, 0.9],
};
export const seasonFactor = (good: string, month: number) => SEASON[good]?.[month - 1] ?? 1;

/** What a buyer gives of the going price. */
export const SELL_RATE = 0.85;

/** Price of `qty` units in whole grains, at least one. */
export function priceOf(g: Priced, district: { id: string; kind: Kind } | null, month: number, side: 'buy' | 'sell', qty = 1): number {
  const made = !!district && !!g.where?.includes(district.id), sought = !!district && !!g.wanted?.includes(district.id);
  const place = made !== sought ? (made ? 0.8 : 1.2) : placeFactor(g.id, district?.kind ?? null, district?.id);
  const season = g.season?.[month - 1] ?? seasonFactor(g.id, month);
  return Math.max(1, Math.round(g.price * qty * place * season * (side === 'sell' ? SELL_RATE : 1)));
}

// ── selling ──

export const FENCE_RATE = 0.4;
/** Regard below which a person will neither buy from him nor sell to him. */
export const REFUSES_BELOW = -40;
export const willDeal = (regard: number) => regard >= REFUSES_BELOW;

/** Each unit more in a day brings 4% less, never under half. */
const glut = (sold: number) => Math.max(0.5, 1 - 0.04 * sold);

export interface SaleOffer { unit: number; stolen: boolean; max: number }

export function saleOffer(o: { price: number; clean: number; stolen: number; fence: boolean; wants: boolean; soldToday: number }): SaleOffer | null {
  const at = (rate: number) => Math.max(1, Math.round(o.price * rate * glut(o.soldToday)));
  if (o.fence && o.stolen > 0) return { unit: at(FENCE_RATE), stolen: true, max: o.stolen };
  if (o.wants && !o.fence && o.clean > 0) return { unit: at(1), stolen: false, max: o.clean };
  return null;
}

const FOOD = ['item.raw_fish', 'good.dates', 'good.dried_fish', 'item.onions', 'item.bread', 'good.barley', 'good.ghee', 'good.salt'];
const WANTS: Partial<Record<NpcRole, ReadonlySet<string>>> = {
  merchant: new Set(['good.tin', 'good.copper', 'good.textile', 'good.wool', 'good.carnelian', 'good.sesame_oil', 'good.sesame', 'good.bitumen', 'item.copper_bowl', 'item.copper_knife']),
  vendor: new Set([...FOOD, 'good.sesame_oil', 'good.reed_mats', 'good.wool', 'item.jar', 'item.shawl', 'item.tunic', 'item.sandals', 'item.clay_plaque', 'item.sleeping_mat', 'item.copper_bowl', 'item.copper_knife']),
  alewife: new Set(['good.barley', 'good.dates', 'item.bread', 'good.dried_fish', 'item.raw_fish', 'item.jar']),
  priest: new Set(['good.sesame_oil', 'good.ghee', 'good.sheep', 'good.textile', 'good.dates', 'good.carnelian']),
  boatman: new Set(['good.bitumen', 'good.reed_mats', 'item.bread', 'good.beer']),
  soldier: new Set(['good.beer', 'good.dried_fish', 'item.bread', 'item.club', 'item.axe']),
};
export const wants = (role: NpcRole, good: string) => WANTS[role]?.has(good) ?? false;

/** How many of each good in the bag are another man's. */
export class StolenLedger {
  private n = new Map<string, number>();
  add(good: string, qty: number) { this.n.set(good, (this.n.get(good) ?? 0) + qty); }
  remove(good: string, qty: number) {
    const left = (this.n.get(good) ?? 0) - qty;
    if (left > 0) this.n.set(good, left); else this.n.delete(good);
  }
  /** Of `have` carried, how many are stolen / his own. */
  stolen(good: string, have: number) { return Math.min(have, this.n.get(good) ?? 0); }
  clean(good: string, have: number) { return have - this.stolen(good, have); }
  entries() { return [...this.n]; }
  clear() { this.n.clear(); }
  toJSON() { return [...this.n]; }
  fromJSON(d: any) { this.n = new Map(Array.isArray(d) ? d : []); }
}
