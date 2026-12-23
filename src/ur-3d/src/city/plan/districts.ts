import type { District } from '../../core/api';
import { inside, offsetLine, p, pts, ribbon, type P } from './geom';
import { CANAL, EXTENT, PRECINCT, RIVER_LINE, WALL } from './data';
import type { Face, Network } from './network';

/** Where the kārum's own ways rule and country paths stop. */
export const KARUM_CORE: P[] = pts([[630, 84.5], [768, 84.5], [768, 280], [630, 280]]);
export const KARUM: P[] = pts([[634, 72], [770, 74], [824, 80], [824, 160], [776, 190], [776, 294], [634, 294]]);

const canalX = (z: number): number => {
  if (z <= CANAL[0]!.z) return CANAL[0]!.x;
  for (let i = 0; i + 1 < CANAL.length; i++) {
    const a = CANAL[i]!, b = CANAL[i + 1]!;
    if (z >= a.z && z <= b.z) return a.x + (b.x - a.x) * ((z - a.z) / (b.z - a.z));
  }
  return CANAL[CANAL.length - 1]!.x;
};

/** The quarter a piece of land inside the wall belongs to (docs/v2/city.md §4). */
export function quarterAt(x: number, z: number): string {
  if (inside(PRECINCT, x, z)) return 'precinct';
  const east = x > canalX(z);
  if (x > 514 && z > 60 && z < 262) return 'rampart';
  if (east) {
    if (z > 440 + (x > 470 ? 4 : 0) || (x < 300 && z > 400)) return 'south_quarter';
    if (z > 245) return 'old_quarter';
    if (z > 180 && x < 395) return 'old_quarter';
    return z < -58 || (x < 400 && z < -45) ? 'north_quarter' : 'east_quarter';
  }
  if (z > 408) return 'west_quarter';
  if (x > 0 && z > 150) return 'clergy_quarter';
  if (x > 150 && z > -45) return 'east_quarter';
  if (x < -30 && z > -56 + (x + 30) * 0.86) return 'west_quarter';
  return z < -40 ? 'north_quarter' : 'west_quarter';
}

const NAMES: Record<string, [string, District['kind'], string]> = {
  precinct: ['The sacred precinct', 'precinct', "Nanna's house and his household's: high blank walls, broad paved ways, a guard at every door."],
  old_quarter: ['The old quarter', 'quarter', 'The densest lanes in the city, rich beside poor, meeting at the Five Ways.'],
  clergy_quarter: ["The priests' quarter", 'quarter', "Quiet, well-kept lanes between Ningal's temple and the west harbour."],
  south_quarter: ['The new quarter', 'quarter', 'Wide straight streets and big houses with yards, laid out four generations ago.'],
  north_quarter: ['The harbour quarter', 'quarter', 'Boatmen, fishers and reed-workers round the silting north harbour.'],
  west_quarter: ['The west bank quarter', 'quarter', "Potters' smoke and poor houses between the precinct and the river wall."],
  east_quarter: ['The gate quarter', 'quarter', 'Shops, khans and donkey sheds along the great way.'],
  rampart: ['The wall', 'rampart', "Warad-Sîn's wall on its bank, coming down by the king's order."],
  karum: ['The kārum', 'quay', "The merchants' quay outside the great gate: berths, toll, storehouses."],
  river: ['The river', 'river', 'The Euphrates branch, brown and slow, going round the city to the south.'],
  marsh: ['The marsh', 'marsh', 'Reeds twice a man\'s height, still pools, reed houses on their islands.'],
  fields: ['The fields', 'fields', 'Barley strips, ditches and palm groves out to the edge of sight.'],
};

/** Outlines, most particular first: the first that contains a point is its district. */
export function districts(net: Network, faces: { face: Face; quarter: string }[]): District[] {
  void net;
  const out: District[] = [];
  const add = (id: string, outline: P[]) => { const [name, kind, blurb] = NAMES[id]!; out.push({ id, name, kind, blurb, outline: outline.map((q) => ({ x: Math.round(q.x * 10) / 10, z: Math.round(q.z * 10) / 10 })) }); };
  add('precinct', PRECINCT);
  for (const id of ['old_quarter', 'clergy_quarter', 'east_quarter', 'south_quarter', 'north_quarter', 'west_quarter']) {
    // The outer boundary of the quarter's faces: half-edges with no twin among them.
    const key = (a: P, b: P) => `${a.x.toFixed(2)},${a.z.toFixed(2)}>${b.x.toFixed(2)},${b.z.toFixed(2)}`;
    const half = new Map<string, [P, P]>();
    for (const f of faces) if (f.quarter === id) f.face.v.forEach((a, i) => {
      const b = f.face.v[(i + 1) % f.face.v.length]!, twin = key(b, a);
      if (half.has(twin)) half.delete(twin); else half.set(key(a, b), [a, b]);
    });
    const next = new Map<string, [P, P]>(), at = (q: P) => `${q.x.toFixed(2)},${q.z.toFixed(2)}`;
    for (const h of half.values()) next.set(at(h[0]), h);
    const loops: P[][] = [], used = new Set<string>();
    for (const start of next.keys()) {
      if (used.has(start)) continue;
      const loop: P[] = [];
      for (let k = start; next.has(k) && !used.has(k);) { used.add(k); const h = next.get(k)!; loop.push(h[0]); k = at(h[1]); }
      if (loop.length > 2) loops.push(loop);
    }
    const size = (l: P[]) => { let s = 0; for (let i = 0, j = l.length - 1; i < l.length; j = i++) s += l[j]!.x * l[i]!.z - l[i]!.x * l[j]!.z; return s; };
    loops.sort((a, b) => size(b) - size(a));
    for (const l of loops) if (size(l) > 800) add(id, l);
  }
  add('karum', KARUM);
  add('rampart', offsetLine(WALL, 33, true));
  add('river', ribbon(RIVER_LINE, 72));
  add('marsh', [...RIVER_LINE.map((q) => p(q.x - 60, q.z)).filter((q) => q.z > 480 && q.z < 900), p(-60, 960), p(200, 1000), p(200, EXTENT), p(-EXTENT, EXTENT), p(-EXTENT, 480)]);
  add('fields', [p(-EXTENT, -EXTENT), p(EXTENT, -EXTENT), p(EXTENT, EXTENT), p(-EXTENT, EXTENT)]);
  return out;
}
