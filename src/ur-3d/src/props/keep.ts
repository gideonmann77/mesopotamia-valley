import type { NpcId, PropKind } from '../core/api';

/** A loose thing as the save keeps it (plain data). */
export interface SavedProp {
  kind: PropKind; variant: number; p: [number, number, number]; q: [number, number, number, number]; seed: number;
  held?: true; owner?: NpcId; /** Ids are handed out afresh each time: the name tells whether it is still he. */ ownerName?: string;
  good?: string; name?: string; value: number; holds?: string; forSale?: true; claimed?: true; paid?: true;
}

interface Kept {
  id: number; kind: PropKind; variant: number; seed: number; p: { x: number; y: number; z: number }; q: { x: number; y: number; z: number; w: number };
  held: boolean; owner: NpcId | null; good?: string; name?: string; value: number; holds?: string; forSale: boolean; claimed: boolean; paid: boolean;
}

const mm = (v: number) => Math.round(v * 1000) / 1000;

export function toSaved(r: Kept, ownerName?: string): SavedProp {
  const o: SavedProp = { kind: r.kind, variant: r.variant, p: [mm(r.p.x), mm(r.p.y), mm(r.p.z)], q: [mm(r.q.x), mm(r.q.y), mm(r.q.z), mm(r.q.w)], value: r.value, seed: r.seed };
  if (r.held) o.held = true;
  if (r.owner !== null) { o.owner = r.owner; o.ownerName = ownerName; }
  if (r.good) o.good = r.good;
  if (r.name) o.name = r.name;
  if (r.holds) o.holds = r.holds;
  if (r.forSale) o.forSale = true;
  if (r.claimed) o.claimed = true;
  if (r.paid) o.paid = true;
  return o;
}
