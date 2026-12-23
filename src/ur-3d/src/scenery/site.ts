import type { Building, CityApi, StreetEdge } from '../core/api';
import { hash32, rng } from '../core/rng';

/**
 * Questions about the ground that placement needs: how far to water, walls, ways and houses,
 * what grows where. Built from the plan and `CityApi` only. Pure; no three.js.
 */
export type P = { x: number; z: number };
export type Crop = 'stubble' | 'plough' | 'green' | 'fallow' | 'salt' | 'sesame';
export interface Field { crop: Crop; rot: number; ditch: number; bund: number; strip: number; parcel: number }

export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const ease = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export function inside(poly: readonly P[], x: number, z: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) { const a = poly[i]!, b = poly[j]!; if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c; }
  return c;
}
/** A point in a building's own frame, and back (as api.ts Building.rot). */
export const toLocal = (b: { x: number; z: number; rot: number }, x: number, z: number): P => { const c = Math.cos(b.rot), s = Math.sin(b.rot), dx = x - b.x, dz = z - b.z; return { x: dx * c - dz * s, z: dx * s + dz * c }; };
export const toWorld = (b: { x: number; z: number; rot: number }, ox: number, oz: number): P => { const c = Math.cos(b.rot), s = Math.sin(b.rot); return { x: b.x + ox * c + oz * s, z: b.z - ox * s + oz * c }; };

/** Numbers by square of ground. */
export class Cells {
  private m = new Map<number, number[]>();
  constructor(readonly size: number) {}
  static key(ix: number, iz: number) { return (ix + 4096) * 8192 + (iz + 4096); }
  put(i: number, x0: number, z0: number, x1 = x0, z1 = z0) {
    const c = this.size;
    for (let ix = Math.floor(x0 / c); ix <= Math.floor(x1 / c); ix++) for (let iz = Math.floor(z0 / c); iz <= Math.floor(z1 / c); iz++) { const k = Cells.key(ix, iz), l = this.m.get(k); if (l) l.push(i); else this.m.set(k, [i]); }
  }
  at(x: number, z: number): readonly number[] { return this.m.get(Cells.key(Math.floor(x / this.size), Math.floor(z / this.size))) ?? NONE; }
  /** May repeat an id. */
  each(x: number, z: number, r: number, fn: (i: number) => void) {
    const c = this.size;
    for (let ix = Math.floor((x - r) / c); ix <= Math.floor((x + r) / c); ix++) for (let iz = Math.floor((z - r) / c); iz <= Math.floor((z + r) / c); iz++) { const l = this.m.get(Cells.key(ix, iz)); if (l) for (const i of l) fn(i); }
  }
}
const NONE: readonly number[] = [];

/** Smooth noise in [0, 1]. */
export function lattice(seed: number): (x: number, z: number) => number {
  const N = 64, r = rng(seed), v = Float32Array.from({ length: N * N }, () => r());
  return (x, z) => {
    const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, u = fx * fx * (3 - 2 * fx), w = fz * fz * (3 - 2 * fz);
    const x0 = ix & 63, x1 = (ix + 1) & 63, z0 = (iz & 63) * N, z1 = ((iz + 1) & 63) * N, a = v[z0 + x0]!, b = v[z0 + x1]!, c = v[z1 + x0]!, d = v[z1 + x1]!;
    return a + (b - a) * u + (c - a) * w + (a - b - c + d) * u * w;
  };
}
/** A number in [0, 1) for a grid square: quick and always the same. */
export function dice(ix: number, iz: number, salt: number): number {
  let h = Math.imul(ix, 73856093) ^ Math.imul(iz, 19349663) ^ Math.imul(salt + 1, 83492791);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

// ── fields: the same strips the city's ground is painted with (tests/scenery-place.test.ts holds the two together) ──
const fmod = (a: number, b: number) => ((a % b) + b) % b;
const SECTOR = [0.12, -0.32, 0.55];
const CROPS: Crop[] = ['stubble', 'stubble', 'stubble', 'plough', 'plough', 'plough', 'fallow', 'fallow', 'green', 'salt'];
export function fieldOf(x: number, z: number): Field {
  const sector = x > 640 && z > -260 ? 0 : z < -260 ? 1 : 2, rot = SECTOR[sector]!, c = Math.cos(rot), s = Math.sin(rot);
  const a = x * c - z * s, b = x * s + z * c, LU = 236, LV = 132, iu = Math.floor(a / LU), iv = Math.floor(b / LV), fu = fmod(a, LU), fv = fmod(b, LV);
  const parcel = Math.imul((iu * 73856093) ^ (iv * 19349663) ^ (sector * 83492791), 0x9e3779b1) >>> 0;
  return { crop: Math.hypot(x - 830, z - 470) < 75 ? 'sesame' : CROPS[(parcel >>> 7) % CROPS.length]!, rot, ditch: Math.min(fv, LV - fv), bund: Math.min(fu, LU - fu), strip: Math.floor(fv / 11), parcel };
}
export const isMeadow = (x: number, z: number) => (x < -97 && x + 22 * Math.sin(z / 47) + 9 * Math.sin(z / 13) < -128) || (z > 430 && z < 905 && x < 432);

const FAR = 99;
export class Site {
  readonly noise: (x: number, z: number) => number;
  private segs: { ax: number; az: number; dx: number; dz: number; l2: number }[] = [];
  private water = new Cells(16); private wall = new Cells(32); private ways = new Cells(16); private houses = new Cells(16); private moor = new Cells(16);
  private wallSegs: { ax: number; az: number; dx: number; dz: number; l2: number }[] = [];
  private marsh: P[][];

  constructor(readonly city: CityApi) {
    const { plan } = city;
    this.noise = lattice(hash32(plan.seed, 'scenery'));
    const seg = (a: P, b: P) => ({ ax: a.x, az: a.z, dx: b.x - a.x, dz: b.z - a.z, l2: (b.x - a.x) ** 2 + (b.z - a.z) ** 2 });
    for (const w of plan.water) for (let i = 0, j = w.outline.length - 1; i < w.outline.length; j = i++) {
      const s = seg(w.outline[j]!, w.outline[i]!); if (s.l2 < 1e-6) continue;
      const k = this.segs.push(s) - 1, n = Math.max(1, Math.ceil(Math.sqrt(s.l2) / 16));
      for (let q = 0; q < n; q++) { const x0 = s.ax + (s.dx * q) / n, z0 = s.az + (s.dz * q) / n, x1 = s.ax + (s.dx * (q + 1)) / n, z1 = s.az + (s.dz * (q + 1)) / n; this.water.put(k, Math.min(x0, x1), Math.min(z0, z1), Math.max(x0, x1), Math.max(z0, z1)); }
    }
    const { line } = plan.wall;
    line.forEach((a, i) => { const s = seg(a, line[(i + 1) % line.length]!), k = this.wallSegs.push(s) - 1; this.wall.put(k, Math.min(s.ax, s.ax + s.dx) - 40, Math.min(s.az, s.az + s.dz) - 40, Math.max(s.ax, s.ax + s.dx) + 40, Math.max(s.az, s.az + s.dz) + 40); });
    plan.edges.forEach((e, i) => { const a = plan.nodes[e.a]!, b = plan.nodes[e.b]!, r = e.width / 2 + 3; this.ways.put(i, Math.min(a.x, b.x) - r, Math.min(a.z, b.z) - r, Math.max(a.x, b.x) + r, Math.max(a.z, b.z) + r); });
    plan.buildings.forEach((b, i) => { const c = Math.abs(Math.cos(b.rot)), s = Math.abs(Math.sin(b.rot)), ex = b.hx * c + b.hz * s, ez = b.hx * s + b.hz * c; this.houses.put(i, b.x - ex, b.z - ez, b.x + ex, b.z + ez); });
    plan.anchors.forEach((a, i) => { if (a.kind === 'mooring') this.moor.put(i, a.x, a.z); });
    this.marsh = plan.districts.filter((d) => d.kind === 'marsh').map((d) => d.outline);
  }

  private near(cells: Cells, segs: Site['segs'], x: number, z: number, r: number): number {
    let best = FAR * FAR;
    cells.each(x, z, r, (i) => { const s = segs[i]!, t = clamp(((x - s.ax) * s.dx + (z - s.az) * s.dz) / s.l2, 0, 1), dx = s.ax + s.dx * t - x, dz = s.az + s.dz * t - z, d = dx * dx + dz * dz; if (d < best) best = d; });
    return Math.sqrt(best);
  }
  /** Metres to the nearest water's edge, negative in water; 99 beyond ~16 m. (Outlines of joined waters overlap: inside one counts as inside.) */
  shore(x: number, z: number): number { const d = this.near(this.water, this.segs, x, z, 16); return this.city.waterAt(x, z) ? -d : d; }
  /** Metres to the wall's centre line, 99 beyond ~40 m. */
  rampart(x: number, z: number): number { return this.near(this.wall, this.wallSegs, x, z, 0); }
  within(x: number, z: number): boolean { return inside(this.city.plan.wall.line, x, z); }
  inMarsh(x: number, z: number): boolean { return z > 470 && x < 210 && this.marsh.some((m) => inside(m, x, z)); }
  mooringNear(x: number, z: number, r: number): boolean { let hit = false; this.moor.each(x, z, r, (i) => { const a = this.city.plan.anchors[i]!; if (Math.hypot(a.x - x, a.z - z) < r) hit = true; }); return hit; }

  /** Metres from the edge of the nearest way (negative on it); ways within ~3 m are seen. */
  way(x: number, z: number, only?: (e: StreetEdge) => boolean): number {
    const { nodes, edges } = this.city.plan; let best = FAR;
    for (const i of this.ways.at(x, z)) { const e = edges[i]!; if (only && !only(e)) continue; best = Math.min(best, this.off(e, nodes[e.a]!, nodes[e.b]!, x, z) - e.width / 2); }
    return best;
  }
  private off(_e: StreetEdge, a: P, b: P, x: number, z: number): number { const dx = b.x - a.x, dz = b.z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(a.x + dx * t - x, a.z + dz * t - z); }
  /** A thing of radius r here leaves at least `clear` metres of every way free, and stands off its middle. */
  passable(x: number, z: number, r: number, clear = 1.2): boolean {
    const { nodes, edges } = this.city.plan;
    for (const i of this.ways.at(x, z)) { const e = edges[i]!, d = this.off(e, nodes[e.a]!, nodes[e.b]!, x, z); if (d - r < e.width / 2 && (d < r + 0.15 || e.width / 2 + d - r < clear)) return false; }
    return true;
  }
  /** The house within `pad` metres of a point, or -1. */
  house(x: number, z: number, pad = 0): number {
    let hit = -1;
    this.houses.each(x, z, pad, (i) => { if (hit < 0 && this.gap(this.city.plan.buildings[i]!, x, z) <= pad) hit = i; });
    return hit;
  }
  private gap(b: Building, x: number, z: number): number { const l = toLocal(b, x, z); return Math.hypot(Math.max(0, Math.abs(l.x) - b.hx), Math.max(0, Math.abs(l.z) - b.hz)); }
  housesNear(x: number, z: number, r: number): Building[] { const out = new Set<number>(); this.houses.each(x, z, r, (i) => out.add(i)); return [...out].map((i) => this.city.plan.buildings[i]!); }

  /** 0..1: how thick the reeds stand. Shallows and wet banks; never deep water, ways, landings or houses. */
  reeds(x: number, z: number): number {
    const d = this.shore(x, z), marsh = this.inMarsh(x, z);
    if (!marsh && d > 4) return 0;
    const w = d < 6 ? this.city.waterAt(x, z) : null, y = this.city.heightAt(x, z);
    if (w && y < w.level - 1.05) return 0;
    const n = this.noise(x / 23 + 5, z / 23 + 11) * 0.7 + this.noise(x / 7, z / 7 + 31) * 0.3;
    let v: number;
    if (marsh) v = ease((n - 0.33) / 0.13);
    else {
      if (y > 1.4) return 0;
      const kind = w?.kind ?? this.bank(x, z);
      if (this.rampart(x, z) < 15 && this.gateNear(x, z)) return 0;
      const need = kind === 'harbour' ? 0.4 : kind === 'river' ? 0.45 : kind === 'pool' ? 0.25 : this.within(x, z) ? 0.56 : 0.47;
      v = ease((n - need) / 0.12) * (d > 0 ? 1 - ease(d / 4) : 1);
    }
    if (v < 0.04) return 0;
    if (this.way(x, z, notCrest) < 0.8 || this.mooringNear(x, z, 6.5) || this.house(x, z, marsh ? 5 : 2) >= 0) return 0;
    return v;
  }
  private bank(x: number, z: number) { for (const [dx, dz] of [[4, 0], [-4, 0], [0, 4], [0, -4], [3, 3], [-3, 3], [3, -3], [-3, -3]]) { const w = this.city.waterAt(x + dx!, z + dz!); if (w) return w.kind; } return 'canal'; }
  private gateNear(x: number, z: number) { return this.city.plan.wall.gates.some((g) => Math.hypot(g.x - x, g.z - z) < 24); }
}
const notCrest = (e: StreetEdge) => !(e.kind === 'path' && e.name === 'The Rampart Crest');
