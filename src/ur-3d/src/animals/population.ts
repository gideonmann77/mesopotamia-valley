import type { Anchor, AnimalKind, CityApi, District, Vec2 } from '../core/api';
import { hash32, rng, type Rng } from '../core/rng';

/**
 * Where the animals of Ur are at the start (docs/v2/play.md §4, city.md, bible §5): pure and
 * seeded from the plan, so the same city always has the same donkeys at the same posts.
 */
export interface PlannedAnimal {
  kind: AnimalKind; x: number; z: number; yaw: number;
  tether?: { x: number; y: number; z: number; anchor: string };
  /** Flock or yoke this one belongs to. */
  group?: string;
}
export interface PlannedFlock { id: string; x: number; z: number; herder: boolean; range: number }
export interface PlannedBirds { x: number; y: number; z: number; count: number; roof: boolean }
export interface AnimalPlan { animals: PlannedAnimal[]; flocks: PlannedFlock[]; birds: PlannedBirds[]; ploughs: { id: string; x: number; z: number; yaw: number; length: number }[] }

export function insidePolygon(x: number, z: number, o: readonly Vec2[]): boolean {
  let c = false;
  for (let i = 0, j = o.length - 1; i < o.length; j = i++) {
    const a = o[i]!, b = o[j]!;
    if (a.z > z !== b.z > z && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c;
  }
  return c;
}

/** A walkable point in the district with `room` metres clear, nearest the city of several tries. */
function openPoint(city: CityApi, d: District, r: Rng, room: number, near: number): Vec2 | null {
  let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
  for (const p of d.outline) { x0 = Math.min(x0, p.x); x1 = Math.max(x1, p.x); z0 = Math.min(z0, p.z); z1 = Math.max(z1, p.z); }
  let best: Vec2 | null = null, bd = Infinity;
  for (let i = 0, hits = 0; i < 300 && hits < 12; i++) {
    const x = r.range(x0, x1), z = r.range(z0, z1);
    if (!insidePolygon(x, z, d.outline) || city.districtAt(x, z) !== d.id || !clear(city, x, z, room)) continue;
    hits++;
    // Near the walls, and on the land side of the river by choice.
    const dist = Math.abs(Math.hypot(x, z) - near) + (x < -200 ? 400 : 0);
    if (dist < bd) { bd = dist; best = { x, z }; }
  }
  return best;
}
function clear(city: CityApi, x: number, z: number, room: number): boolean {
  if (!city.walkable(x, z)) return false;
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    if (!city.walkable(x + Math.cos(a) * room, z + Math.sin(a) * room)) return false;
  }
  return true;
}
/** Nudge outward from a spot until it can be stood on. */
function stand(city: CityApi, x: number, z: number, r: Rng, reach = 5): Vec2 | null {
  if (city.walkable(x, z)) return { x, z };
  for (let i = 0; i < 24; i++) {
    const a = r.range(0, Math.PI * 2), d = 0.6 + (i / 24) * reach, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d;
    if (city.walkable(px, pz)) return { x: px, z: pz };
  }
  return null;
}

export function planAnimals(city: CityApi): AnimalPlan {
  const out: AnimalPlan = { animals: [], flocks: [], birds: [], ploughs: [] };
  const seed = city.plan.seed, r = rng(hash32(seed, 'animals'));
  const add = (kind: AnimalKind, x: number, z: number, extra: Partial<PlannedAnimal> = {}) => {
    out.animals.push({ kind, x, z, yaw: extra.yaw ?? r.range(-Math.PI, Math.PI), ...extra });
  };
  const districts = city.plan.districts;

  // Donkeys at the hitching posts, heads to the post. (rot is the way the anchor faces.)
  for (const h of city.anchors('hitch')) {
    const a = rng(hash32(seed, 'hitch', h.id));
    const base = h.rot + a.range(-0.5, 0.5);
    let spot: Vec2 | null = null, yaw = base;
    for (let k = 0; k < 12 && !spot; k++) {
      const t = base + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.55;
      const x = h.x - Math.sin(t) * 1.75, z = h.z - Math.cos(t) * 1.75;
      if (city.walkable(x, z) && city.walkable(h.x - Math.sin(t) * 2.6, h.z - Math.cos(t) * 2.6)) { spot = { x, z }; yaw = t + Math.PI; }
    }
    spot ??= stand(city, h.x + 1, h.z, a) ?? { x: h.x, z: h.z };
    const ox = h.what === 'ox';
    add(ox ? 'ox' : 'donkey', spot.x, spot.z, { yaw, tether: { x: h.x, y: h.y, z: h.z, anchor: h.id } });
  }

  // Flocks in the fields with a herder; small ones in the streets and on the rampart.
  let fid = 0;
  const flock = (at: Vec2, sheep: number, goats: number, herder: boolean, range: number) => {
    const id = `flock${fid++}`, n = sheep + goats;
    out.flocks.push({ id, x: at.x, z: at.z, herder, range });
    for (let i = 0; i < n; i++) {
      const a = i * 2.4 + r() * 0.4, d = Math.sqrt((i + 0.5) / n) * (1 + Math.sqrt(n) * 0.95);
      const p = stand(city, at.x + Math.cos(a) * d, at.z + Math.sin(a) * d, r);
      if (p) add(i < sheep ? 'sheep' : 'goat', p.x, p.z, { group: id });
    }
  };
  for (const d of districts.filter((q) => q.kind === 'fields')) {
    for (let i = 0; i < 4; i++) { const p = openPoint(city, d, r, 7, 470 + i * 50); if (p) flock(p, r.int(9, 14), r.int(2, 4), true, 45); }
    for (let i = 0; i < 3; i++) {
      const p = openPoint(city, d, r, 9, 520 + i * 50);
      if (!p) continue;
      const id = `plough${i}`, yaw = r.range(-Math.PI, Math.PI);
      const rx = Math.cos(yaw), rz = -Math.sin(yaw);
      out.ploughs.push({ id, x: p.x, z: p.z, yaw, length: 9 });
      for (const s of [-0.62, 0.62]) add('ox', p.x + rx * s, p.z + rz * s, { yaw, group: id });
    }
  }
  const quarters = districts.filter((q) => q.kind === 'quarter' || q.kind === 'quay');
  for (const d of quarters) {
    if (r.chance(0.75)) {
      const p = city.randomStreetPoint(r, d.id);
      if (city.walkable(p.x, p.z)) flock(p, r.int(1, 3), r.int(2, 4), r.chance(0.6), 16);
    }
    if (d.kind === 'quarter') {
      const p = city.randomStreetPoint(r, d.id);
      if (city.walkable(p.x, p.z)) add('dog', p.x, p.z);
    }
  }

  // Pigs and dogs at the rubbish.
  const heaps = city.anchors('prop_cluster').filter((a) => /rubbish|midden|dung|refuse/.test(a.what ?? ''));
  for (const h of heaps) {
    const a = rng(hash32(seed, 'heap', h.id)), roll = a();
    const n = roll < 0.35 ? a.int(1, 3) : roll < 0.65 ? 1 : 0;
    for (let i = 0; i < n; i++) {
      const p = stand(city, h.x + a.range(-2, 2), h.z + a.range(-2, 2), a);
      if (p) add(roll < 0.35 ? 'pig' : 'dog', p.x, p.z);
    }
  }

  // Ducks on the water, geese on the bank.
  for (const w of city.plan.water) {
    if (!w.outline.length) continue;
    const a = rng(hash32(seed, 'fowl', w.id));
    const groups = w.kind === 'pool' ? 2 : w.kind === 'canal' ? 3 : w.kind === 'harbour' ? 4 : 5;
    for (let g = 0; g < groups; g++) {
      // Along the edge: a point on the outline, stepped a little to either side.
      const i = a.int(0, w.outline.length - 1), p = w.outline[i]!, q = w.outline[(i + 1) % w.outline.length]!;
      const t = a(), ex = p.x + (q.x - p.x) * t, ez = p.z + (q.z - p.z) * t;
      if (Math.max(Math.abs(ex), Math.abs(ez)) > city.plan.extent - 20) continue;
      const len = Math.hypot(q.x - p.x, q.z - p.z) || 1;
      let nx = -(q.z - p.z) / len, nz = (q.x - p.x) / len;
      if (!insidePolygon(ex + nx * 2, ez + nz * 2, w.outline)) { nx = -nx; nz = -nz; }
      const geese = a.chance(0.45), n = a.int(3, 6);
      for (let k = 0; k < n; k++) {
        const s = geese ? -a.range(1.5, 5) : a.range(3, 7), along = a.range(-3, 3);
        const x = ex + nx * s + (along * (q.x - p.x)) / len, z = ez + nz * s + (along * (q.z - p.z)) / len;
        if (geese ? city.walkable(x, z) : !!city.waterAt(x, z)) add(geese ? 'goose' : 'duck', x, z, { group: `fowl-${w.id}-${g}` });
      }
    }
  }

  // Doves in the open places and on roofs; a rare cat on a roof.
  const wells: Anchor[] = [...city.anchors('well'), ...city.anchors('stall').filter((_, i) => i % 9 === 0)];
  for (const s of wells.slice(0, 18)) {
    const p = stand(city, s.x + r.range(-3, 3), s.z + r.range(-3, 3), r);
    if (p && r.chance(0.7)) out.birds.push({ x: p.x, y: city.heightAt(p.x, p.z), z: p.z, count: r.int(8, 18), roof: false });
  }
  for (const d of quarters) for (let i = 0; i < 2; i++) {
    const p = city.randomStreetPoint(r, d.id);
    if (clear(city, p.x, p.z, 1.6)) out.birds.push({ x: p.x, y: city.heightAt(p.x, p.z), z: p.z, count: r.int(9, 20), roof: false });
  }
  const roofs = city.plan.buildings.filter((b) => !b.ruined && b.access === 'private');
  for (let i = 0; i < roofs.length; i += 24) {
    const b = roofs[Math.min(roofs.length - 1, i + r.int(0, 23))]!, c = Math.cos(b.rot), s = Math.sin(b.rot);
    // Off the middle (that may be an open court): halfway to the long side.
    const lx = b.hx * 0.72, lz = b.hz * r.range(-0.5, 0.5);
    const x = b.x + lx * c + lz * s, z = b.z - lx * s + lz * c, y = city.topAt(x, z);
    if (y < b.baseY + b.height - 0.6) continue;
    if (i % 96 === 48) add('cat', x, z);
    else out.birds.push({ x, y, z, count: r.int(6, 14), roof: true });
  }
  return out;
}
