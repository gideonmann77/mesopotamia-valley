import type { Building, CityApi, Vec2, Vec3 } from '../core/api';
import { hash32, rng, type Rng } from '../core/rng';
import { flat, inCourt, world } from './util';

/** Where the sixty lost things lie, worked out from the plan alone: the same city always hides them in the same places. */
export type Route = 'roof' | 'ground' | 'water' | 'sacred';
export type Place = 'loft' | 'high_roof' | 'wall' | 'tower' | 'ruin' | 'mausoleum' | 'mound' | 'mud' | 'bridge' | 'islet' | 'well' | 'kiln' | 'palm' | 'hull' | 'stage' | 'temple_court' | 'cemetery';
export interface Spot extends Vec3 {
  id: string; place: Place; route: Route; district: string;
  /** What stands under it, from the plan. */
  building?: number;
  /** Look for the true surface this far above and below `y` when he comes near. */
  above: number; below: number;
}

const QUARTERS = ['old_quarter', 'clergy_quarter', 'south_quarter', 'north_quarter', 'east_quarter', 'west_quarter'];

export function placeFinds(city: CityApi): Spot[] {
  const plan = city.plan, r = rng(hash32('finds', plan.seed)), out: Spot[] = [];
  const add = (place: Place, route: Route, p: Vec3, more: Partial<Spot> = {}) => {
    out.push({ id: `find.${out.length + 1}`, place, route, district: city.districtAt(p.x, p.z) ?? 'fields', above: 2.2, below: 2.5, x: p.x, y: p.y, z: p.z, ...more });
  };
  const clear = (p: Vec2, d: number) => out.every((q) => flat(p, q) >= d);
  /** The best `n` of a list, far enough apart, in an order that is the seed's. */
  const pick = <T,>(list: readonly T[], n: number, at: (t: T) => Vec2, gap: number, put: (t: T) => boolean | void) => {
    for (let g = gap; n > 0 && g > 3; g *= 0.6) for (const t of list) { if (n <= 0) break; if (clear(at(t), g) && put(t) !== false) n--; }
  };
  const shuffled = <T,>(l: readonly T[], key: (t: T) => number | string) => [...l].map((t) => ({ t, k: hash32(plan.seed, 'finds', key(t)) })).sort((a, b) => a.k - b.k).map((q) => q.t);

  // ── roofs: two lofts and a high roof in every quarter ──
  const houses = plan.buildings.filter((b) => b.size && !b.ruined && b.id !== plan.home && b.access === 'private');
  for (const q of QUARTERS) {
    const here = shuffled(houses.filter((b) => b.district === q), (b) => b.id);
    const lofts = here.filter((b) => b.loft && b.storeys === 1), high = here.filter((b) => b.storeys === 2 && climbable(city, b));
    pick(lofts, 2, (b) => b, 70, (b) => { const l = b.loft!, p = world(b, l.ox + l.hx * r.range(-0.4, 0.4), l.oz + l.hz * r.range(-0.4, 0.4)); add('loft', 'roof', { ...p, y: city.topAt(p.x, p.z) }, { building: b.id, above: 1.2 }); });
    pick(high, 1, (b) => b, 70, (b) => { const p = roofSpot(city, b, r); if (!p) return false; add('high_roof', 'roof', p, { building: b.id, above: 1.2 }); });
  }

  // ── the wall: its walk between two stairs, and the towers of the great gate ──
  const runs = shuffled((city.wallRuns ?? []).filter((w) => flat(w.a, w.b) > 45), (w) => Math.round(w.a.x));
  pick(runs, 4, (w) => ({ x: (w.a.x + w.b.x) / 2, z: (w.a.z + w.b.z) / 2 }), 260, (w) => {
    const t = r.range(0.35, 0.65), x = w.a.x + (w.b.x - w.a.x) * t, z = w.a.z + (w.b.z - w.a.z) * t;
    add('wall', 'roof', { x, y: city.heightAt(x, z) + w.height, z }, { district: 'rampart', above: 1.4 });
  });
  const tower = plan.buildings.find((b) => b.kind === 'gatehouse' && b.name === 'The Great Gate') ?? plan.buildings.find((b) => b.kind === 'gatehouse');
  if (tower) { const p = world(tower, -tower.hx * 0.45, tower.hz * 0.45); add('tower', 'roof', { ...p, y: tower.baseY + tower.height + 4 }, { building: tower.id, above: 3, below: 8 }); }

  // ── the god's own ground: to go there is sacrilege ──
  const zig = plan.buildings.find((b) => b.kind === 'ziggurat');
  if (zig) for (const [ox, oz, up] of [[27.5, 17, 11], [-15.5, 9.5, 16.7], [8.4, 4.6, 19.6]] as const) { const p = world(zig, ox, oz); add('stage', 'sacred', { ...p, y: zig.baseY + up }, { building: zig.id, above: 1.5, below: 1.5 }); }
  for (const [place, ox, oz] of [['place.ningal_temple', -0.46, 0.46], ['place.ganunmah', 0.06, 0.05], ['place.enki_temple', 0.05, 0.06]] as const) {
    const b = plan.buildings.find((q) => q.place === place);
    if (b) { const p = world(b, ox * b.hx, oz * b.hz); add('temple_court', 'sacred', { ...p, y: b.baseY + 0.1 }, { building: b.id, above: 1.6, below: 1 }); }
  }
  const cem = plan.buildings.find((b) => b.place === 'place.en_cemetery');
  if (cem) { const p = world(cem, cem.hx * 0.55, -cem.hz * 0.4); add('cemetery', 'sacred', { ...p, y: cem.baseY + 0.1 }, { building: cem.id, above: 1.6, below: 1 }); }

  // ── ruins, the plundered mausolea, the mound of the Ehursag ──
  const ruins = shuffled(plan.buildings.filter((b) => b.ruined && b.size), (b) => b.id);
  pick(ruins, 7, (b) => b, 120, (b) => { const p = world(b, b.hx * r.range(-0.3, 0.3), b.hz * r.range(-0.3, 0.3)); add('ruin', 'ground', { ...p, y: b.baseY + 0.05 }, { building: b.id, above: 2.4, below: 1.2 }); });
  const old = plan.buildings.find((b) => b.kind === 'ruin' && /Mausolea/.test(b.name ?? ''));
  if (old) for (const [ox, oz] of [[0.6, -0.5], [-0.5, -1.12]] as const) { const p = world(old, ox * old.hx, oz * old.hz); add('mausoleum', 'ground', { ...p, y: city.heightAt(p.x, p.z) }, { above: 6, below: 3 }); }
  const mound = plan.buildings.find((b) => b.kind === 'ruin' && /Ehursag/.test(b.name ?? ''));
  if (mound) { const p = world(mound, 0.5 * mound.hx, 0.5 * mound.hz); add('mound', 'ground', { ...p, y: mound.baseY + 1.8 }, { building: mound.id, above: 3, below: 2.5 }); }

  // ── the water's edge ──
  for (const id of ['north_harbour', 'west_harbour']) {
    const w = plan.water.find((q) => q.id === id);
    if (w) pick(mudOf(city, w.outline, w.level, r, 60), 2, (p) => p, 60, (p) => { add('mud', 'water', p, { above: 1.2, below: 1 }); });
  }
  const bridges = shuffled(city.bridges ?? [], (b) => `${b.id}`);
  pick(bridges, 3, (b) => b.a, 150, (b) => { const p = underBridge(city, b); if (!p) return false; add('bridge', 'water', p, { above: 0.4, below: 1.2 }); });
  const huts = shuffled(plan.buildings.filter((b) => b.kind === 'reed_hut' && b.district === 'marsh'), (b) => b.id);
  pick(huts, 4, (b) => b, 90, (b) => {
    for (const k of [1, -1]) for (const e of [1.7, 2.6]) { const p = world(b, 0.4 * b.hx, k * (b.hz + e)); if (!city.waterAt(p.x, p.z) && city.buildingAt(p.x, p.z) < 0) { add('islet', 'ground', { ...p, y: city.heightAt(p.x, p.z) }, { above: 1.5, below: 1 }); return; } }
    return false;
  });

  // ── by old wells, in the kiln field, at the crowns of palms ──
  pick(shuffled(city.anchors('well'), (a) => a.id), 3, (a) => a, 200, (a) => {
    for (let k = 0; k < 8; k++) { const w = k * Math.PI / 4 + a.rot, p = { x: a.x + Math.cos(w) * 1.15, z: a.z + Math.sin(w) * 1.15 }; if (city.walkable(p.x, p.z)) { add('well', 'ground', { ...p, y: city.heightAt(p.x, p.z) }, { above: 1.2, below: 0.8 }); return; } }
    return false;
  });
  pick(city.anchors('oven').filter((a) => a.what === 'brick_kiln'), 3, (a) => a, 12, (a) => { const w = a.rot + 2.1, p = { x: a.x + Math.cos(w) * 4.6, z: a.z + Math.sin(w) * 4.6 }; add('kiln', 'ground', { ...p, y: city.heightAt(p.x, p.z) }, { above: 1.5, below: 1 }); });
  const palms = shuffled(city.anchors('tree').filter((a) => (a.what === 'palm' || a.what === 'date_palm') && !city.waterAt(a.x, a.z)), (a) => a.id);
  const palm = (n: number, where: (d: string) => boolean) => pick(palms.filter((a) => where(a.district)), n, (a) => a, 150, (a) => { add('palm', 'roof', { x: a.x, y: city.heightAt(a.x, a.z) + 7.5, z: a.z }, { above: 9, below: 6 }); });
  palm(2, (d) => d === 'karum' || d === 'fields'); palm(1, (d) => QUARTERS.includes(d));

  // Should another seed's city lack something, the lanes make up the number.
  while (out.length < 60) { const p = city.randomStreetPoint(r, QUARTERS[out.length % QUARTERS.length]); if (clear(p, 25)) add('ruin', 'ground', p); }
  return out.slice(0, 60);
}

/** Two storeys can be reached only from something lower beside it, or by its own ladder. */
export function climbable(city: CityApi, b: Building): boolean {
  if (city.anchors('ladder').some((a) => a.building === b.id)) return true;
  return (city.neighbours?.(b.id) ?? []).some((i) => { const n = city.plan.buildings[i]!; const gap = b.baseY + b.height - (n.baseY + n.height); return !n.ruined && gap < 3.7; });
}

/** A spot on a roof: off the court and the stair, a metre in from the brink. */
export function roofSpot(city: CityApi, b: Building, r: Rng): Vec3 | null {
  let best: Vec3 | null = null, bs = -Infinity;
  for (let i = 0; i < 40; i++) {
    const ox = r.range(-1, 1) * (b.hx - 1), oz = r.range(-1, 1) * (b.hz - 1);
    if (inCourt(b, ox, oz, 0.7) || (b.stair && Math.hypot(ox - b.stair.ox, oz - b.stair.oz) < 1.8)) continue;
    const p = world(b, ox, oz), y = city.topAt(p.x, p.z);
    if (y < b.baseY + b.height - 0.2) continue;
    const s = y * 10 + Math.hypot(ox, oz);
    if (s > bs) { bs = s; best = { ...p, y }; }
  }
  return best;
}

/** Mud and shallows a few steps in from the bank of a harbour. */
function mudOf(city: CityApi, line: readonly Vec2[], level: number, r: Rng, tries: number): Vec3[] {
  const c = { x: 0, z: 0 }; for (const p of line) { c.x += p.x / line.length; c.z += p.z / line.length; }
  const out: Vec3[] = [];
  for (let i = 0; i < tries; i++) {
    const p = line[r.int(0, line.length - 1)]!, d = flat(p, c) || 1;
    for (let k = 1; k < 26; k += 0.8) {
      const x = p.x + (c.x - p.x) / d * k, z = p.z + (c.z - p.z) / d * k, y = city.heightAt(x, z);
      if (city.buildingAt(x, z) < 0 && y < level + 0.12 && y > level - 0.55) { out.push({ x, y, z }); break; }
    }
  }
  return out;
}

/** In the mud at the foot of a bridge, beside the deck. */
function underBridge(city: CityApi, b: { a: Vec3; b: Vec3; width: number; water: string }): Vec3 | null {
  const l = flat(b.a, b.b) || 1, ux = (b.b.x - b.a.x) / l, uz = (b.b.z - b.a.z) / l, level = city.plan.water.find((w) => w.id === b.water)?.level ?? -0.8;
  for (const side of [1, -1]) for (const [from, dir] of [[b.a, 1], [b.b, -1]] as const) for (let d = -3; d < l * 0.6; d += 0.25) {
    const o = side * (b.width / 2 + 0.55), x = from.x + ux * d * dir - uz * o, z = from.z + uz * d * dir + ux * o, y = city.heightAt(x, z);
    if (y < level + 0.35 && y > level - 0.7 && city.buildingAt(x, z) < 0) return { x, y, z };
  }
  return null;
}
