import type { Rng } from '../../core/rng';
import { dist, len, type P, type Rect } from './geom';
import { atan2 as matan2 } from './maths';
import { BREACHES, PASSAGES, WALL } from './data';
import { doorOn, isClear, type Block, type Lot, type Packer } from './blocks';

/**
 * Houses on the rampart (bible §1.4: on the east side they stand on it, their blank backs the
 * city's edge). Short rows are dug into the inner foot of the bank: floors at the lane, backs in
 * the earth, roofs a step below the crest, so each row is a way up to the wall.
 */
const FRONT = 14.35, BACK = 6.7, EAST = [5, 6, 7, 8, 9];

export function rampartRows(pk: Packer, blocks: Block[], lots: Lot[], r: Rng): void {
  for (const k of EAST) {
    const a = WALL[k]!, b = WALL[k + 1]!, L = dist(a, b), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, rot = -matan2(uz, ux), d = (FRONT + BACK) / 2;
    const at = (t: number): P => ({ x: a.x + ux * t - uz * d, z: a.z + uz * t + ux * d });
    for (let t = r.range(9, 20); t < L - 24;) {
      const n = r.int(3, 7), row: Lot[] = [];
      for (let i = 0; i < n && t < L - 14; i++) {
        const w = r.range(6.2, 9.4), c = at(t + w / 2), x: Rect = { x: c.x, z: c.z, hx: w / 2, hz: (FRONT - BACK) / 2, rot };
        const open = [...BREACHES.map((q) => ({ q, m: 22 })), ...PASSAGES.map((q) => ({ q, m: 17 }))].some(({ q, m }) => len(q.x - c.x, q.z - c.z) < m + w / 2);
        const door = open || !isClear(pk, x) ? null : doorOn(pk, x, 'v+', r);
        if (!door) { t += 2; break; }
        row.push({ r: x, cls: 'linear', block: blocks.length, door, low: true });
        t += w;
      }
      if (row.length > 1) {
        const c = row[row.length >> 1]!.r;
        blocks.push({ id: blocks.length, district: 'rampart', c: { x: c.x, z: c.z }, area: 0, face: { v: [], edges: [] } });
        lots.push(...row);
      }
      if (row.length) t += r.range(10, 28);
    }
  }
}
