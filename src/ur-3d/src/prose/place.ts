import type { Building, CityApi, Vec2 } from '../core/api';
import { hash32, rng } from '../core/rng';
import type { Reading } from './types';

/**
 * Where each readable thing lies. Decided from the plan alone, so the same city always has the same
 * letters in the same lanes; system.ts settles each on the real wall or floor with a ray once he is near.
 */
export interface Spot {
  reading: Reading;
  /** `wall`: flat against it, at eye height, facing along (nx, nz). `floor`: lying on the ground or a roof. */
  on: 'wall' | 'floor';
  x: number; y: number; z: number;
  nx: number; nz: number;
  building?: number;
}
type Placed = Reading & { where: string };

export function world(b: Building, ox: number, oz: number): Vec2 {
  const c = Math.cos(b.rot), s = Math.sin(b.rot);
  return { x: b.x + ox * c + oz * s, z: b.z - ox * s + oz * c };
}

export function placeReadings(city: CityApi, list: readonly Placed[]): Spot[] {
  const plan = city.plan, used = new Map<number, number>(), taken: Vec2[] = [], out: Spot[] = [];
  const free = (p: Vec2, d: number) => taken.every((t) => Math.hypot(t.x - p.x, t.z - p.z) > d);
  const take = (s: Spot) => { taken.push(s); if (s.building !== undefined) used.set(s.building, (used.get(s.building) ?? 0) + 1); out.push(s); };

  /** The buildings a `where` speaks of: a place id, a building's name, or a kind with an optional district. */
  const buildings = (what: string): Building[] => {
    if (what.startsWith('place.')) {
      const own = plan.buildings.filter((b) => b.place === what);
      if (own.length) return own;
      const at = plan.landmarks.find((l) => l.place === what) ?? plan.anchors.find((a) => a.place === what);
      if (!at) return [];
      return plan.buildings.map((b) => ({ b, d: Math.hypot(b.x - at.x, b.z - at.z) - Math.max(b.hx, b.hz) }))
        .filter((e) => e.d < 25).sort((a, b) => a.d - b.d).slice(0, 2).map((e) => e.b);
    }
    const named = plan.buildings.filter((b) => b.name === what);
    if (named.length) return named;
    const [kind, district] = what.split('@');
    return plan.buildings.filter((b) => b.kind === kind && (!district || b.district === district) && !b.ruined);
  };

  /** A clear stretch of outer wall with a street in front of it. */
  const onWall = (r: Placed, bs: Building[], rand: ReturnType<typeof rng>, most: number): Spot | null => {
    for (let i = 0; i < 260 && bs.length; i++) {
      const id = rand.pick(bs), side = rand.int(0, 3), t = rand.range(-0.78, 0.78);
      if ((used.get(id.id) ?? 0) >= most) continue;
      const lx = side < 2 ? (side ? 1 : -1) : 0, lz = side < 2 ? 0 : side === 2 ? 1 : -1;
      const p = world(id, lx ? lx * id.hx : t * id.hx, lz ? lz * id.hz : t * id.hz), q = world(id, lx, lz);
      const nx = q.x - id.x, nz = q.z - id.z;
      const stand = { x: p.x + nx * 0.9, z: p.z + nz * 0.9 };
      if (!city.walkable(stand.x, stand.z) || city.buildingAt(stand.x, stand.z) >= 0) continue;
      if (id.doors.some((d) => Math.hypot(d.x - p.x, d.z - p.z) < d.width / 2 + 0.6)) continue;
      if (!free(p, 3)) continue;
      return { reading: r, on: 'wall', x: p.x, y: city.heightAt(stand.x, stand.z) + rand.range(1.25, 1.5), z: p.z, nx, nz, building: id.id };
    }
    return null;
  };
  const atDoor = (r: Placed, bs: Building[], rand: ReturnType<typeof rng>): Spot | null => {
    for (let i = 0; i < 120 && bs.length; i++) {
      const b = rand.pick(bs), d = b.doors.length ? rand.pick(b.doors) : null;
      if (!d || (used.get(b.id) ?? 0) >= 2) continue;
      const nx = Math.cos(d.facing), nz = -Math.sin(d.facing), side = (rand.chance(0.5) ? 1 : -1) * (d.width / 2 + 0.45);
      const p = { x: d.x - nz * side, z: d.z + nx * side }, stand = { x: p.x + nx * 0.9, z: p.z + nz * 0.9 };
      if (!city.walkable(stand.x, stand.z) || !free(p, 1.2)) continue;
      return { reading: r, on: 'wall', x: p.x, y: city.heightAt(stand.x, stand.z) + (r.type === 'socket' ? 0.55 : 1.35), z: p.z, nx, nz, building: b.id };
    }
    return null;
  };
  const onRoof = (r: Placed, bs: Building[], rand: ReturnType<typeof rng>, most: number): Spot | null => {
    for (let i = 0; i < 200 && bs.length; i++) {
      const b = rand.pick(bs);
      if ((used.get(b.id) ?? 0) >= most) continue;
      const ox = rand.range(-0.7, 0.7) * b.hx, oz = rand.range(-0.7, 0.7) * b.hz, k = b.court;
      if (k && Math.abs(ox - k.ox) < k.hx + 0.6 && Math.abs(oz - k.oz) < k.hz + 0.6) continue;
      if (b.stair && Math.hypot(ox - b.stair.ox, oz - b.stair.oz) < 1.4) continue;
      const p = world(b, ox, oz);
      if (!free(p, 1.5)) continue;
      return { reading: r, on: 'floor', ...p, y: b.baseY + b.height, nx: Math.cos(b.rot), nz: -Math.sin(b.rot), building: b.id };
    }
    return null;
  };
  const inStreet = (r: Placed, district: string, rand: ReturnType<typeof rng>): Spot | null => {
    const es = plan.edges.filter((e) => (e.kind === 'lane' || e.kind === 'street' || e.kind === 'quay' || e.kind === 'processional' || e.kind === 'path')
      && plan.nodes[e.a]!.district === district);
    for (let i = 0; i < 200 && es.length; i++) {
      const e = rand.pick(es), a = plan.nodes[e.a]!, b = plan.nodes[e.b]!, len = Math.hypot(b.x - a.x, b.z - a.z);
      if (len < 2) continue;
      const t = rand.range(0.15, 0.85), dx = (b.x - a.x) / len, dz = (b.z - a.z) / len, off = (rand.chance(0.5) ? 1 : -1) * Math.max(0, e.width / 2 - 0.7);
      const p = { x: a.x + dx * len * t - dz * off, z: a.z + dz * len * t + dx * off };
      if (!city.walkable(p.x, p.z) || city.buildingAt(p.x, p.z) >= 0 || city.waterAt(p.x, p.z) || !free(p, 14)) continue;
      return { reading: r, on: 'floor', ...p, y: city.heightAt(p.x, p.z), nx: dx, nz: dz };
    }
    return null;
  };
  const byAnchor = (r: Placed, what: string, rand: ReturnType<typeof rng>): Spot | null => {
    const [thing, district] = what.split('@') as [string, string?], [kind, sort] = thing.split(':') as [string, string?];
    const as = plan.anchors.filter((a) => a.kind === kind && (!sort || a.what === sort) && (!district || a.district === district));
    for (let i = 0; i < 260 && as.length; i++) {
      const a = rand.pick(as), ang = rand.range(0, Math.PI * 2), d = (a.radius ?? 0.5) + rand.range(0.45, 0.9);
      const p = { x: a.x + Math.cos(ang) * d, z: a.z + Math.sin(ang) * d }, y = city.heightAt(p.x, p.z);
      if (!city.walkable(p.x, p.z) || city.buildingAt(p.x, p.z) >= 0 || city.waterAt(p.x, p.z) || Math.abs(y - a.y) > 1.2 || !free(p, 5)) continue;
      return { reading: r, on: 'floor', ...p, y, nx: Math.cos(ang), nz: Math.sin(ang) };
    }
    return null;
  };

  for (const r of list) {
    const rand = rng(hash32('readings', plan.seed, r.id)), i = r.where.indexOf(':'), how = r.where.slice(0, i), what = r.where.slice(i + 1);
    const one = /^place\.|^[A-Z]/.test(what);
    const s = how === 'wall' ? onWall(r, buildings(what), rand, one ? 9 : 1)
      : how === 'door' ? atDoor(r, buildings(what), rand) ?? onWall(r, buildings(what), rand, 9)
      : how === 'roof' ? onRoof(r, buildings(what), rand, one ? 9 : 2)
      : how === 'anchor' ? byAnchor(r, what, rand)
      : inStreet(r, what, rand);
    if (s) take(s);
  }
  return out;
}
