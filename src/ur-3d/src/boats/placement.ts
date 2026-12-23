import type { Anchor, CityApi } from '../core/api';
import { hash32, rng } from '../core/rng';
import { HULLS, type BoatKind } from './sim';

/** Which boat lies at which mooring: pure and seeded (city.md, bible §5 "Boats"). */
export interface PlannedBoat { anchor: string; kind: BoatKind; x: number; z: number; yaw: number; district: string; /** Drawn up on the mud, clear of the water. */ beached: boolean; variant: number }

/** Level of the water at a point with room under a keel, or null: the bank and the mudbanks count as land. */
export function afloat(city: CityApi, x: number, z: number, draught = 0.22): number | null {
  const w = city.waterAt(x, z);
  return w && bedAt(city, x, z) < w.level - draught ? w.level : null;
}

/** The bottom under the water. Under a bridge heightAt answers with the deck: then it is the bed beside it that counts. */
export function bedAt(city: CityApi, x: number, z: number): number {
  for (const b of city.bridges ?? []) {
    const dx = b.b.x - b.a.x, dz = b.b.z - b.a.z, L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L;
    const t = (x - b.a.x) * ux + (z - b.a.z) * uz, o = (z - b.a.z) * ux - (x - b.a.x) * uz, half = b.width / 2 + 0.3;
    if (t < 0 || t > L || Math.abs(o) > half) continue;
    const at = (s: number) => city.heightAt(b.a.x + ux * t - uz * s, b.a.z + uz * t + ux * s);
    return Math.max(at(half + 0.4), at(-half - 0.4));
  }
  return city.heightAt(x, z);
}

export function kindFor(a: Anchor, city: CityApi): BoatKind {
  const what = a.what ?? '';
  if (/cargo|barge|ship/.test(what)) return 'cargo_boat';
  if (/coracle|quppu/.test(what)) return 'coracle';
  if (/reed|canoe|fish/.test(what)) return 'reed_boat';
  const r = rng(hash32(city.plan.seed, 'boat', a.id));
  const d = city.plan.districts.find((q) => q.id === a.district);
  const quay = d?.kind === 'quay' || /karum|quay/.test(a.district) || /karum|quay/.test(a.place ?? '');
  if (quay) return 'cargo_boat';
  if (/harbour|north_quarter/.test(a.district)) return r.chance(0.35) ? 'cargo_boat' : r.chance(0.6) ? 'reed_boat' : 'coracle';
  return r.chance(0.6) ? 'reed_boat' : 'coracle';
}

export function planBoats(city: CityApi): PlannedBoat[] {
  return city.anchors('mooring').map((a) => {
    const r = rng(hash32(city.plan.seed, 'moor', a.id));
    const kind = kindFor(a, city);
    let x = a.x, z = a.z;
    const wet = (px: number, pz: number) => afloat(city, px, pz) !== null;
    let beached = a.what === 'beached' || a.what === 'stranded';
    if (!beached && !wet(x, z)) {
      // The mooring is on the bank: float the boat off the nearest water, though a few small ones stay drawn up.
      let found = false;
      for (let q = 0.5; q <= 14 && !found; q += 0.5) for (let k = 0; k < 16 && !found; k++) {
        const t = (k * Math.PI) / 8, px = a.x + Math.cos(t) * q, pz = a.z + Math.sin(t) * q;
        if (wet(px, pz)) { x = px; z = pz; found = true; }
      }
      beached = !found || (kind !== 'cargo_boat' && r.chance(0.2));
      if (beached) { x = a.x; z = a.z; }
    }
    let yaw = a.rot + (kind === 'coracle' ? r.range(-3, 3) : r.range(-0.06, 0.06));
    if (!beached) {
      // Ease off the quay if the hull would lie on it; turn along the bank if it still does.
      const h = HULLS[kind];
      const dry = (px: number, pz: number, y: number) => {
        let ox = 0, oz = 0, n = 0;
        for (const l of [-0.56, -0.28, 0, 0.28, 0.6]) for (const s of [-0.72, 0.72]) {
          const qx = px - Math.sin(y) * l * h.length + Math.cos(y) * s * h.beam, qz = pz - Math.cos(y) * l * h.length - Math.sin(y) * s * h.beam;
          if (!wet(qx, qz)) { ox += px - qx; oz += pz - qz; n++; }
        }
        return { ox, oz, n };
      };
      let bestN = 99, best = { x, z, yaw };
      for (const y of [yaw, yaw + Math.PI / 2]) {
        let px = x, pz = z;
        for (let i = 0; i < 60; i++) {
          const d = dry(px, pz, y);
          if (d.n < bestN) { bestN = d.n; best = { x: px, z: pz, yaw: y }; }
          if (!d.n) break;
          const l = Math.hypot(d.ox, d.oz) || 1;
          if (Math.hypot(d.ox, d.oz) < 1e-3) { px += Math.sin(a.rot) * 0.3; pz += Math.cos(a.rot) * 0.3; }
          else { px += (d.ox / l) * 0.3; pz += (d.oz / l) * 0.3; }
        }
        if (!bestN) break;
      }
      if (bestN <= 2) { x = best.x; z = best.z; yaw = best.yaw; } else if (bestN < 99) { beached = !wet(best.x, best.z) || kind !== 'cargo_boat'; x = best.x; z = best.z; yaw = best.yaw; }
    }
    return { anchor: a.id, kind, x, z, yaw, district: a.district, beached, variant: r.int(0, 2) };
  });
}
