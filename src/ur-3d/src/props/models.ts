import * as THREE from 'three';
import type { PropKind, ShapeDesc } from '../core/api';
import { rng, hash32 } from '../core/rng';
import {
  ball, box, cyl, fracture, merge, paint, pillow, place, smooth, strut, vessel, wobble,
  type Geo, type Profile, type Shard, type Tint,
} from './geom';

/**
 * The shapes of loose things (bible §5): plain buff and red-brown Old Babylonian ware
 * with a little bitumen, reed and palm-fibre baskets, sacks, stools, fish, loaves.
 * Every shape is centred on its middle; `half` is its half extent. Tints multiply the
 * shared materials; the 'goods' material is white, so its tints are the true colours.
 */
export type Mat = 'pottery' | 'basket' | 'wood' | 'reed' | 'reed_mat' | 'cloth' | 'copper' | 'stone' | 'mudbrick' | 'goods';
export interface Part {
  mat: Mat; hi: Geo; lo: Geo;
  /** Its grain runs along x, not up: the shared materials draw grain along a mesh's own y, so such a part is stored standing and laid down by its matrix. */
  lying?: boolean;
}
export interface Model {
  parts: Part[];
  half: { x: number; y: number; z: number };
  shape: ShapeDesc;
  /** What it breaks into. */
  shards?: Shard[];
  /** What this variant is called or holds, for picking by `what`. */
  tag?: string;
  /** Not of clay: does not break though its kind does. */
  tough?: boolean;
}
export interface KindSpec {
  noun: string;
  models: Model[];
  /** kg */
  mass: number;
  /** Speed lost in one step (m/s) that breaks it. Absent: does not break. */
  breakAt?: number;
  /** Goes into the bag, not the hands. */
  bag?: boolean;
  /** Carried in both arms, on one arm, or cannot be carried. */
  carry: 'hand' | 'arms' | 'no';
  size: 'small' | 'medium' | 'large';
  /** Default value in grains. */
  value: number;
  /** Tints an item may take (multiplied on the material). */
  tints: number[][];
  /** Bits that fly out when it breaks or tips. */
  spills?: ScatterName;
  friction?: number;
}
export type ScatterName = 'date' | 'onion' | 'grain' | 'loaf' | 'fishlet' | 'splinter' | 'reedbit' | 'clay';

// Mostly buff and cream, some red (bible §5); the pottery material is a red-brown.
const CLAY = [[1, 1, 1], [1.1, 1.35, 1.75], [1.2, 1.6, 2.3], [0.85, 0.85, 0.9], [1.0, 1.2, 1.45], [1.15, 1.45, 1.9]];
const PLAIN = [[1, 1, 1], [1.06, 1.04, 0.98], [0.93, 0.92, 0.9], [1.02, 0.98, 0.92]];
/** Dry coiled reed and palm: greyer than fresh reed. */
const STRAW = [[0.95, 0.88, 1.25], [0.85, 0.76, 1.0], [1.05, 0.98, 1.4], [0.75, 0.62, 0.8]];
const BITUMEN = new THREE.Color(0x2a2320);
const WHITE = new THREE.Color(1, 1, 1);

const cylinder = (r: number, h: number): ShapeDesc => ({ kind: 'cylinder', halfHeight: h / 2, radius: r });
const boxShape = (x: number, y: number, z: number): ShapeDesc => ({ kind: 'box', hx: x, hy: y, hz: z });

type Paint = 'plain' | 'zigzag' | 'drip' | 'band' | 'soot';

/** The fired clay: mottled, grimy at the foot, sooty if it is a cooking pot. */
function potPaint(kind: Paint, top: number, bottom: number, seed: number): Tint {
  const R = rng(seed), phase = R() * 6, tmp = new THREE.Color();
  return (x, y, z) => {
    const a = Math.atan2(z, x), t = (y - bottom) / (top - bottom);
    let dark = 0;
    if (kind === 'soot') dark = Math.max(0, 0.75 - t * 1.6);
    const mottled = 0.94 + 0.08 * Math.sin(a * 3 + y * 11 + phase) + 0.05 * Math.sin(y * 60);
    const grime = t < 0.12 ? 0.85 : 1;
    tmp.copy(WHITE).multiplyScalar(mottled * grime).lerp(BITUMEN, dark * 0.92);
    return tmp;
  };
}

/** Bitumen on the shoulder, smeared on in strips a hair proud of the wall: crude zigzags, drips and bands. */
function bitumen(kind: Paint, p: Profile, seed: number): Geo[] {
  if (kind !== 'zigzag' && kind !== 'drip' && kind !== 'band') return [];
  const R = rng(seed + 99), bottom = p[0]![1], H = p[p.length - 1]![1] - bottom, maxR = Math.max(...p.map(([r]) => r));
  const radius = (y: number) => { for (let i = 1; i < p.length; i++) { const [r0, y0] = p[i - 1]!, [r1, y1] = p[i]!; if (y <= y1 && y1 > y0) return r0 + ((r1 - r0) * (y - y0)) / (y1 - y0); } return p[p.length - 1]![0]; };
  const strip = (pts: [number, number, number][]) => { // angle, height 0..1, half width (m)
    const v: number[] = [], idx: number[] = [];
    pts.forEach(([a, t, w], i) => {
      const [a0, t0] = pts[Math.max(0, i - 1)]!, [a1, t1] = pts[Math.min(pts.length - 1, i + 1)]!;
      const du = (a1 - a0) * maxR, dv = (t1 - t0) * H, l = Math.hypot(du, dv) || 1;
      for (const s of [-1, 1]) {
        const y = bottom + t * H + (s * w * du) / l, r = radius(y) + 0.0015 + maxR * 0.012, an = a - (s * w * dv) / l / maxR;
        v.push(Math.cos(an) * r, y, Math.sin(an) * r);
      }
      if (i) { const o = i * 2; idx.push(o - 2, o - 1, o, o, o - 1, o + 1, o - 2, o, o - 1, o, o + 1, o - 1); }
    });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(idx);
    const n = new Float32Array(v.length); for (let i = 0; i < v.length; i += 3) { const l = Math.hypot(v[i]!, v[i + 2]!) || 1; n[i] = v[i]! / l; n[i + 1] = 0.2; n[i + 2] = v[i + 2]! / l; }
    g.setAttribute('normal', new THREE.BufferAttribute(n, 3));
    return paint(g, 0x2b2522);
  };
  const w = maxR * 0.05;
  if (kind === 'band') return [0.78, 0.7].map((t) => strip(Array.from({ length: 21 }, (_, i) => [(i / 20) * 6.2832, t + 0.006 * Math.sin(i * 2.1), w * (0.8 + 0.3 * Math.sin(i * 3.3))] as [number, number, number])));
  if (kind === 'zigzag') { const n = 11; return [strip(Array.from({ length: n * 2 + 1 }, (_, i) => [(i / (n * 2)) * 6.2832, 0.68 + (i % 2 && i < n * 2 ? 0.075 : 0) + (i && i < n * 2 ? R.range(-0.008, 0.008) : 0), w * 0.65] as [number, number, number]))]; }
  return Array.from({ length: 5 }, (_, k) => {
    const a = k * 1.2566 + R.range(-0.3, 0.3), len = R.range(0.14, 0.36);
    return strip([0, 0.3, 0.7, 0.92, 1].map((u) => [a + 0.03 * Math.sin(u * 4 + k), 0.95 - len * u, w * [0.9, 0.6, 0.65, 0.95, 0.15][[0, 0.3, 0.7, 0.92, 1].indexOf(u)]!] as [number, number, number]));
  });
}

interface PotSpec { p: Profile; paint: Paint; wall?: number; depth?: number; seg?: number; extra?: (lo: boolean) => Geo[]; tag?: string }

function pot(s: PotSpec, seed: number): Model {
  const h = s.p[s.p.length - 1]![1], mid = h / 2;
  const maxR = Math.max(...s.p.map(([r]) => r));
  const wall = s.wall ?? Math.max(0.006, maxR * 0.07), depth = s.depth ?? h * 0.4;
  const shift = (p: Profile): Profile => p.map(([r, y]) => [r, y - mid] as [number, number]);
  const hiP = shift(smooth(s.p, 15)), loP = shift(smooth(s.p, 7));
  const tint = potPaint(s.paint, mid, -mid, seed);
  const hi = vessel(hiP, s.seg ?? 16, wall, depth, tint);
  const lo = vessel(loP, 8, wall, depth * 0.5, tint);
  const ex = (l: boolean) => (s.extra ? s.extra(l).map((g) => g.translate(0, -mid, 0)) : []);
  return {
    parts: [{ mat: 'pottery', hi: merge([hi, ...bitumen(s.paint, hiP, seed), ...ex(false)]), lo: merge([lo, ...ex(true)]) }],
    half: { x: maxR, y: mid, z: maxR },
    // A shade slimmer than the belly so that packed goods do not start out touching.
    shape: cylinder(maxR * 0.94, h),
    shards: fracture(shift(smooth(s.p, 10)), wall, seed),
    tag: s.tag,
  };
}

const JARS: PotSpec[] = [
  { paint: 'plain', p: [[0, 0], [0.045, 0.002], [0.09, 0.05], [0.128, 0.14], [0.122, 0.22], [0.075, 0.28], [0.052, 0.31], [0.056, 0.335], [0.075, 0.35]] },
  { paint: 'zigzag', p: [[0, 0], [0.04, 0.002], [0.07, 0.07], [0.115, 0.17], [0.125, 0.235], [0.085, 0.29], [0.06, 0.315], [0.06, 0.36], [0.078, 0.38]] },
  { paint: 'drip', p: [[0, 0], [0.055, 0.002], [0.115, 0.07], [0.14, 0.14], [0.115, 0.215], [0.07, 0.25], [0.066, 0.28], [0.085, 0.3]] },
];
const POTS: PotSpec[] = [
  { paint: 'soot', p: [[0, 0], [0.07, 0.008], [0.13, 0.05], [0.155, 0.11], [0.135, 0.165], [0.112, 0.185], [0.12, 0.2], [0.135, 0.21]], depth: 0.14 },
  { paint: 'soot', p: [[0, 0], [0.06, 0.005], [0.11, 0.04], [0.13, 0.09], [0.118, 0.14], [0.1, 0.16], [0.125, 0.18]], depth: 0.12, extra: (lo) => lo ? [] : [strut([0.11, 0.165, 0], [0.155, 0.13, 0], 0.011, 5), strut([0.155, 0.13, 0], [0.125, 0.085, 0], 0.011, 5), strut([-0.11, 0.165, 0], [-0.155, 0.13, 0], 0.011, 5), strut([-0.155, 0.13, 0], [-0.125, 0.085, 0], 0.011, 5)] },
];
const BOWLS: PotSpec[] = [
  { paint: 'plain', p: [[0, 0], [0.04, 0.002], [0.045, 0.012], [0.075, 0.035], [0.1, 0.065], [0.106, 0.075]], depth: 0.065, wall: 0.007 },
  { paint: 'band', p: [[0, 0], [0.035, 0.002], [0.05, 0.03], [0.062, 0.05], [0.055, 0.085], [0.066, 0.12]], depth: 0.105, wall: 0.006 }, // carinated cup
  { paint: 'plain', p: [[0, 0], [0.06, 0.002], [0.1, 0.022], [0.128, 0.05], [0.13, 0.06]], depth: 0.05, wall: 0.008 },
];
const STORAGE: PotSpec[] = [
  { paint: 'drip', p: [[0, 0], [0.09, 0.004], [0.2, 0.12], [0.29, 0.34], [0.3, 0.52], [0.24, 0.7], [0.17, 0.78], [0.165, 0.83], [0.205, 0.87]], depth: 0.4, seg: 20 },
  { paint: 'zigzag', p: [[0, 0], [0.11, 0.004], [0.2, 0.14], [0.265, 0.36], [0.28, 0.58], [0.22, 0.77], [0.15, 0.84], [0.15, 0.9], [0.185, 0.93]], depth: 0.4, seg: 20 },
  { paint: 'band', p: [[0, 0], [0.12, 0.004], [0.26, 0.13], [0.33, 0.32], [0.32, 0.5], [0.25, 0.64], [0.2, 0.69], [0.205, 0.73], [0.235, 0.76]], depth: 0.36, seg: 20 },
];
const JUG: PotSpec = {
  paint: 'plain', p: [[0, 0], [0.05, 0.002], [0.09, 0.05], [0.112, 0.12], [0.1, 0.19], [0.06, 0.235], [0.045, 0.26], [0.05, 0.29], [0.06, 0.3]],
  extra: (lo) => {
    // The strainer spout: a pierced cup on the shoulder.
    const g = [strut([0.085, 0.16, 0], [0.175, 0.225, 0], 0.024, lo ? 4 : 7, 0xffffff, 0.016)];
    if (!lo) { g.push(place(ball(0.021, 7, 0x5a4334, 0.45), 0.177, 0.227, 0, 0, 0, -0.9)); for (let i = 0; i < 5; i++) g.push(place(ball(0.004, 4, 0x1c1410), 0.184 + 0.004 * Math.cos(i * 1.256), 0.231 + 0.008 * Math.sin(i * 1.256), 0.011 * Math.cos(i * 1.256))); }
    return g;
  },
};

function lamp(): Model {
  const m = pot({ paint: 'plain', p: [[0, 0], [0.025, 0.002], [0.05, 0.016], [0.062, 0.034], [0.06, 0.038]], depth: 0.03, wall: 0.006, seg: 14 }, 5);
  const p = m.parts[0]!;
  for (const g of [p.hi, p.lo]) { // pinch one side out into a spout
    const a = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < a.count; i++) { const x = a.getX(i), z = a.getZ(i), k = Math.max(0, x) / 0.062; a.setX(i, x * (1 + 0.45 * k * k)); a.setZ(i, z * (1 - 0.5 * k * k)); }
  }
  p.hi = merge([p.hi, place(ball(0.036, 8, 0x3a2a14, 0.15), 0, 0.004, 0), strut([0.04, 0.008, 0], [0.09, 0.022, 0], 0.005, 4, 0x120d0a)]);
  return m;
}

/** Coiled basket: ridged walls, a rolled rim, and what it holds heaped to the top. */
function basket(h: number, r0: number, r1: number, load: string | null, seed: number): Model {
  const coil = (n: number): Profile => {
    const p: [number, number][] = [[0, -h / 2], [r0 * 0.9, -h / 2]];
    for (let i = 0; i <= n; i++) { const t = i / n; p.push([r0 + (r1 - r0) * Math.sin(t * 1.5) + (i % 2 ? 0.006 : 0), -h / 2 + h * t]); }
    return p;
  };
  const R = rng(seed);
  const stripes: Tint = (x, y, z) => { const d = Math.sin(Math.atan2(z, x) * 6 + y * 30); return Math.abs(y - h * 0.18) < h * 0.09 && d > 0.2 ? 0xa87850 : 0xffffff; };
  const parts: Part[] = [{
    mat: 'basket',
    hi: merge([vessel(coil(10), 16, 0.014, h * 0.55, stripes, 0x6b5636), paint(new THREE.TorusGeometry(r1, 0.013, 5, 18).rotateX(Math.PI / 2).translate(0, h / 2, 0), 0xe8d8b8)]),
    lo: vessel(coil(3), 8, 0.014, h * 0.3, 0xffffff, 0x6b5636),
  }];
  if (load) {
    const y = h / 2 - 0.03, heap: Geo[] = [], lo: Geo[] = [];
    if (load === 'barley') {
      const cone = (seg: number) => { const g = new THREE.SphereGeometry(r1 * 0.93, seg, 5, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.42, 1); g.translate(0, y - 0.01, 0); return paint(g, (x, _y, z) => (Math.sin(x * 190) * Math.sin(z * 170) > 0 ? 0xd9b861 : 0xc49a48)); };
      heap.push(cone(18)); lo.push(cone(8));
    } else {
      const spec = { dates: [0.02, 0x5a2c14, 0x7c4020, 1.6], onions: [0.034, 0xc98f58, 0xe6d3b0, 0.9], bread: [0.08, 0xb98448, 0xd2a263, 0.3], fish: [0.03, 0x4a463c, 0x6a6456, 0.5] }[load] ?? [0.03, 0x99774d, 0xbb9966, 1];
      const [r, a, b, sy] = spec as [number, number, number, number];
      const n = load === 'bread' ? 7 : load === 'dates' ? 34 : 20;
      const under = (seg: number, k: number) => { const g = new THREE.SphereGeometry(r1 * 0.88, seg, 4, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, k, 1); g.translate(0, y - 0.03, 0); return paint(g, a); };
      heap.push(under(10, 0.3)); lo.push(under(7, 0.5));
      for (let i = 0; i < n; i++) {
        const q = Math.sqrt((i + 0.4) / n) * (r1 - r * 0.9), an = i * 2.4, up = (1 - (q / r1) ** 2) * 0.05;
        const t = R.chance(0.5) ? a : b;
        heap.push(load === 'fish'
          ? place(fishGeo(0.17, true, i), Math.cos(an) * q * 0.6, y + up + i * 0.0015, Math.sin(an) * q * 0.6, 0, R() * 6, 0)
          : place(ball(r, load === 'bread' ? 9 : 5, t, sy === 1.6 ? 0.8 : sy, sy === 1.6 ? 1.5 : 1), Math.cos(an) * q, y + up, Math.sin(an) * q, R.range(-0.4, 0.4), R() * 6, R.range(-0.4, 0.4)));
      }
    }
    parts.push({ mat: 'goods', hi: merge(heap), lo: merge(lo) });
  }
  return { parts, half: { x: r1, y: h / 2, z: r1 }, shape: cylinder(r1 * 0.95, h), tag: load ?? 'empty' };
}

function sack(upright: boolean): Model {
  const tmp = new THREE.Color();
  const cloth: Tint = (x, y, z) => { const a = Math.atan2(z, x); return tmp.setScalar(0.9 + 0.1 * Math.sin(a * 9 + y * 9) + (y > 0.12 ? -0.22 * Math.abs(Math.sin(a * 7)) : 0)); };
  if (upright) {
    const make = (n: number) => merge([
      wobble(pillow(0.42, 0.5, 0.34, n, 1.7, cloth), 0.012, 13, 3).translate(0, -0.05, 0),
      cyl(0.1, 0.045, 0.1, n * 2, 0xe0d4b8).translate(0, 0.25, 0),
      cyl(0.052, 0.052, 0.025, n * 2, 0x6a5030).translate(0, 0.205, 0),
    ]);
    return { parts: [{ mat: 'cloth', hi: make(4), lo: make(2) }], half: { x: 0.21, y: 0.3, z: 0.17 }, shape: boxShape(0.19, 0.3, 0.155), tag: 'upright' };
  }
  const make = (n: number) => merge([
    wobble(pillow(0.68, 0.24, 0.42, n, 1.9, cloth), 0.01, 11, 7),
    place(cyl(0.07, 0.035, 0.08, n * 2, 0xe8dcc0), 0.36, 0, 0, 0, 0, -Math.PI / 2),
  ]);
  return { parts: [{ mat: 'cloth', hi: make(4), lo: make(2) }], half: { x: 0.35, y: 0.12, z: 0.21 }, shape: boxShape(0.33, 0.115, 0.195), tag: 'lying' };
}

function chest(long: boolean): Model {
  const w = long ? 0.66 : 0.46, h = 0.34, d = 0.36;
  const hi = [box(w, h - 0.04, d, 0xf2e4d0).translate(0, -0.02, 0), box(w + 0.03, 0.035, d + 0.03, 0xffffff).translate(0, h / 2 - 0.018, 0)];
  for (const x of [-1, 1]) {
    for (const z of [-1, 1]) hi.push(box(0.045, h, 0.045, 0xc8a888).translate(x * (w / 2 - 0.01), 0, z * (d / 2 - 0.01)));
    hi.push(box(0.05, 0.012, d + 0.04, 0xb89070).translate(x * w * 0.28, h / 2 + 0.004, 0));
  }
  hi.push(box(w + 0.012, 0.02, d + 0.012, 0xb08a68).translate(0, -0.06, 0), ball(0.022, 6, 0xd8b890).translate(0, h / 2 - 0.07, d / 2 + 0.012));
  return { parts: [{ mat: 'wood', hi: merge(hi), lo: box(w, h, d), lying: true }], half: { x: w / 2 + 0.015, y: h / 2, z: d / 2 + 0.015 }, shape: boxShape(w / 2, h / 2, d / 2) };
}

function stool(reedSeat: boolean): Model {
  const h = 0.4, top = h / 2, legs: Geo[] = [];
  for (let i = 0; i < 3; i++) {
    const a = i * 2.094 + 0.5, c = Math.cos(a), s = Math.sin(a);
    legs.push(strut([c * 0.17, -top, s * 0.17], [c * 0.1, top - 0.03, s * 0.1], 0.019, 6, 0xe8d4bc, 0.024));
    const b = a + 2.094; legs.push(strut([c * 0.145, -0.07, s * 0.145], [Math.cos(b) * 0.145, -0.07, Math.sin(b) * 0.145], 0.01, 4, 0xd8c0a0));
  }
  const seat = (n: number) => wobble(cyl(0.175, 0.165, 0.045, n), 0.003, 20, 2).translate(0, top - 0.022, 0);
  const parts: Part[] = reedSeat
    ? [{ mat: 'wood', hi: merge(legs), lo: merge(legs.filter((_, i) => i % 2 === 0)) }, { mat: 'reed_mat', hi: seat(14), lo: seat(7) }]
    : [{ mat: 'wood', hi: merge([...legs, seat(14)]), lo: merge([...legs.filter((_, i) => i % 2 === 0), seat(7)]) }];
  return { parts, half: { x: 0.18, y: top, z: 0.18 }, shape: cylinder(0.165, h) };
}

export const TABLE = { w: 1.7, h: 0.46, d: 0.66 };
function table(w: number): Model {
  const { h, d } = TABLE, hi: Geo[] = [], legs: Geo[] = [], R = rng(hash32('table', w));
  const planks = 4;
  for (let i = 0; i < planks; i++) hi.push(place(box(w + R.range(-0.05, 0.05), 0.035, d / planks - 0.008, R.pick([0xffffff, 0xe8d8c8, 0xf4e6d4])), R.range(-0.015, 0.015), h / 2 - 0.018, (i - 1.5) * (d / planks), 0, R.range(-0.006, 0.006)));
  for (const x of [-1, 1]) {
    legs.push(box(0.05, 0.05, d - 0.04, 0xc8b096).translate(x * (w / 2 - 0.13), h / 2 - 0.06, 0));
    for (const z of [-1, 1]) legs.push(strut([x * (w / 2 - 0.08), -h / 2, z * (d / 2 - 0.05)], [x * (w / 2 - 0.13), h / 2 - 0.05, z * (d / 2 - 0.08)], 0.024, 6, 0xc8b096));
  }
  const lo: Geo[] = [];
  for (const x of [-1, 1]) for (const z of [-1, 1]) lo.push(box(0.045, h, 0.045, 0xc8b096).translate(x * (w / 2 - 0.1), 0, z * (d / 2 - 0.07)));
  return { parts: [{ mat: 'wood', hi: merge(hi), lo: box(w, 0.035, d).translate(0, h / 2 - 0.018, 0), lying: true }, { mat: 'wood', hi: merge(legs), lo: merge(lo) }], half: { x: w / 2, y: h / 2, z: d / 2 }, shape: boxShape(w / 2, h / 2, d / 2) };
}

/** Euphrates carp: a deep-bellied body, forked tail, fins; lies on its side along x. */
export function fishGeo(len: number, lo: boolean, seed = 0): Geo {
  const n = lo ? 5 : 9, g = new THREE.SphereGeometry(0.5, n + 1, n);
  g.rotateZ(Math.PI / 2);
  const p = g.getAttribute('position') as THREE.BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i); const k = x > 0 ? 1 : 1 - 0.55 * (x / -0.5) ** 2;
    p.setXYZ(i, x * len * 0.82 + len * 0.06, p.getY(i) * len * 0.13, p.getZ(i) * len * 0.3 * k);
  }
  g.computeVertexNormals();
  const warm = (seed % 3) * 0.05, col = new THREE.Color();
  const body = paint(g, (_x, y, z) => {
    const back = Math.min(1, Math.max(0, 0.42 + z / (len * 0.24)));
    col.setRGB(0.07 + warm * 0.6, 0.075 + warm * 0.35, 0.05).lerp(new THREE.Color(0.42, 0.37, 0.26), Math.pow(1 - back, 1.6));
    if (Math.sin(z * 600 + _x * 300) > 0.6) col.multiplyScalar(0.82);
    void y; return col;
  });
  const fin = (pts: number[][], tint: number) => {
    const f = new THREE.BufferGeometry(); const v: number[] = [];
    for (const [a, b, c] of [[0, 1, 2], [0, 2, 1]]) v.push(...pts[a!]!, ...pts[b!]!, ...pts[c!]!);
    f.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return paint(f, tint);
  };
  const t = -len * 0.33;
  const out = [body,
    fin([[t, 0, 0], [-len * 0.52, 0.002, len * 0.13], [-len * 0.42, 0, 0]], 0x7b6a55), fin([[t, 0, 0], [-len * 0.42, 0, 0], [-len * 0.52, 0.002, -len * 0.13]], 0x7b6a55)];
  if (!lo) {
    out.push(fin([[len * 0.12, 0, len * 0.13], [-len * 0.1, 0.004, len * 0.21], [-len * 0.14, 0, len * 0.1]], 0x6d5e4c));
    out.push(fin([[len * 0.1, 0.002, -len * 0.12], [-len * 0.02, 0.004, -len * 0.19], [0, 0, -len * 0.12]], 0x8f6f55));
    for (const s of [1, -1]) out.push(ball(len * 0.016, 5, 0x14100c).translate(len * 0.38, s * len * 0.034, len * 0.035));
  }
  return merge(out);
}
function fish(kind: 'one' | 'string' | 'carp'): Model {
  if (kind !== 'string') {
    const l = kind === 'one' ? 0.3 : 0.46;
    return { parts: [{ mat: 'goods', hi: fishGeo(l, false, l * 10), lo: fishGeo(l, true, l * 10) }], half: { x: l / 2, y: l * 0.065, z: l * 0.15 }, shape: boxShape(l / 2, l * 0.065, l * 0.13), tag: kind };
  }
  const make = (lo: boolean) => {
    const g: Geo[] = [];
    for (let i = 0; i < 4; i++) g.push(place(fishGeo(0.24, lo, i), 0.0 - Math.abs(i - 1.5) * 0.012, (i % 2) * 0.012 - 0.006, (i - 1.5) * 0.062, 0, (i - 1.5) * 0.16, 0));
    if (!lo) g.push(strut([0.09, 0.01, -0.12], [0.1, 0.012, 0.12], 0.004, 4, 0xb89a5c), strut([0.1, 0.012, 0.12], [0.17, 0.004, 0.02], 0.004, 4, 0xb89a5c), strut([0.17, 0.004, 0.02], [0.09, 0.01, -0.12], 0.004, 4, 0xb89a5c));
    return merge(g);
  };
  return { parts: [{ mat: 'goods', hi: make(false), lo: make(true) }], half: { x: 0.14, y: 0.022, z: 0.14 }, shape: boxShape(0.13, 0.022, 0.13), tag: 'string' };
}

function bread(n: number): Model {
  const h = 0.026 * n, R = rng(n * 77);
  const make = (seg: number) => merge(Array.from({ length: n }, (_, i) => {
    const r = R.range(0.112, 0.13);
    const col = new THREE.Color();
    const g = pillow(r * 2, 0.032, r * 2, seg, 1.15, (x, y, z) => {
      const d = Math.hypot(x, z) / r, spot = Math.sin(x * 95 + i * 4) * Math.sin(z * 88 + i);
      col.set(0xc99a5c); if (y > 0) col.set(d > 0.85 ? 0xb07a40 : 0xd8ad6c);
      if (spot > 0.55) col.set(0x7d4c24);
      return col;
    });
    return place(wobble(g, 0.0035, 30, i), R.range(-0.008, 0.008), -h / 2 + 0.013 + i * 0.026, R.range(-0.008, 0.008), 0, R() * 6);
  }));
  return { parts: [{ mat: 'goods', hi: make(n > 2 ? 4 : 5), lo: make(2) }], half: { x: 0.125, y: h / 2, z: 0.125 }, shape: cylinder(0.118, h), tag: n > 1 ? 'stack' : 'loaf' };
}
function dates(): Model {
  const make = (n: number, seg: number) => {
    const R = rng(31), g: Geo[] = [strut([-0.15, 0.01, 0], [0.02, 0.02, 0.0], 0.007, 5, 0xc49a4a)];
    for (let i = 0; i < n; i++) {
      const t = i / n, a = i * 2.4, r = 0.055 * Math.sin(0.35 + t * 2.5), x = -0.06 + t * 0.2;
      g.push(place(ball(n > 20 ? 0.0125 : 0.02, seg, R.pick([0x6b3214, 0x8a4a1e, 0x4c2210, 0xa3622a]), 1, 1.7), x, Math.sin(a) * r * 0.7, Math.cos(a) * r, 0, a, Math.sin(a) * 0.7));
    }
    return merge(g);
  };
  return { parts: [{ mat: 'goods', hi: make(46, 5), lo: make(9, 4) }], half: { x: 0.15, y: 0.045, z: 0.065 }, shape: boxShape(0.13, 0.04, 0.06) };
}
function onions(): Model {
  const make = (lo: boolean) => {
    const g: Geo[] = [], R = rng(8);
    for (let i = 0; i < 7; i++) {
      const z = (i - 3) * 0.033, y = (i % 2) * 0.026 - 0.012, x = 0.09 + (i % 3) * 0.012;
      g.push(ball(0.027, lo ? 5 : 8, R.pick([0xe9dcc0, 0xd9b98a, 0xc98f6a]), 0.92).translate(x, y, z));
      if (!lo || i % 2) g.push(strut([x - 0.02, y, z], [-0.17 + R.range(-0.03, 0.03), y * 0.3, z * 1.3], 0.006, 4, R.pick([0x6f8a3e, 0x84994a, 0x9aa35a]), 0.003));
    }
    g.push(place(cyl(0.032, 0.032, 0.018, 6, 0xb79c5a), -0.02, 0, 0, 0, 0, Math.PI / 2, 0.7, 1, 2.4));
    return merge(g);
  };
  return { parts: [{ mat: 'goods', hi: make(false), lo: make(true) }], half: { x: 0.18, y: 0.036, z: 0.12 }, shape: boxShape(0.16, 0.034, 0.1) };
}

/** A clay tablet: pillow-shaped, ruled, its lines pressed with small wedges. */
function tablet(w: number, d: number): Model {
  const h = 0.026, R = rng(hash32('tablet', w * 1000)), hi: Geo[] = [pillow(w, h, d, 5, 2.6, (x, y, z) => (y > 0 && Math.abs(Math.sin((z / d) * Math.PI * 7)) < 0.1 && Math.abs(x) < w * 0.42 ? 0xa98660 : 0xd1ae88))];
  const lines = 7, wedge = new THREE.ConeGeometry(0.0024, 0.0075, 3);
  for (let l = 0; l < lines; l++) for (let x = -w * 0.39; x < w * 0.39; x += R.range(0.0045, 0.0085)) {
    const z = ((l + 0.5) / lines - 0.5) * d * 0.86, edge = Math.max(Math.abs(x) / (w / 2), Math.abs(z) / (d / 2));
    const y = (h / 2) * Math.pow(1 - Math.pow(edge, 5), 1 / 5) - 0.0009;
    hi.push(place(paint(wedge.clone(), 0x5a3f2a), x, y, z + R.range(-0.0015, 0.0015), Math.PI / 2, 0, R.pick([0, 0, 1.57, 0.7])));
  }
  return {
    parts: [{ mat: 'goods', hi: merge(hi), lo: pillow(w, h, d, 2, 2.6, 0xc3a07a) }], half: { x: w / 2, y: h / 2, z: d / 2 }, shape: boxShape(w / 2, h / 2, d / 2),
    shards: [[-1, -1], [1, -1], [-0.7, 1], [0.9, 1], [0, 0.1]].map(([a, b], i) => ({ geo: wobble(pillow(w * 0.45, h * 0.9, d * 0.45, 2, 2, 0xb98f66), 0.004, 60, i), at: new THREE.Vector3(a! * w * 0.24, 0, b! * d * 0.24), radius: h / 2, outerArea: 0 })),
  };
}

export function reedBundleGeo(h: number, r: number, lo: boolean, seed: number): Geo[] {
  const R = rng(seed), out: Geo[] = [];
  const n = lo ? 6 : 22;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, q = Math.sqrt(i / n) * r * 0.86, k = R.range(0.92, 1.06);
    out.push(strut([Math.cos(a) * q, -h / 2, Math.sin(a) * q], [Math.cos(a) * q * 1.5, -h / 2 + h * k, Math.sin(a) * q * 1.5], lo ? r * 0.45 : 0.017, lo ? 4 : 5, R.pick([0xffffff, 0xeedfb8, 0xd8c89a, 0xb9c088]), lo ? r * 0.4 : 0.009));
  }
  if (!lo) for (const y of [-0.28, 0.12]) out.push(paint(new THREE.TorusGeometry(r * (y > 0 ? 1.13 : 0.98), 0.015, 4, 12).rotateX(Math.PI / 2).translate(0, y * h, 0), 0x9a7c48));
  return out;
}
function reeds(): Model {
  const h = 1.9;
  return { parts: [{ mat: 'reed', hi: merge(reedBundleGeo(h, 0.13, false, 4)), lo: merge(reedBundleGeo(h, 0.13, true, 4)) }], half: { x: 0.17, y: h / 2, z: 0.17 }, shape: cylinder(0.14, h * 0.98), tag: 'reeds' };
}
/** Rolled reed mats, lying along x. */
function matRoll(): Model {
  const L = 1.1, make = (seg: number) => {
    const g: Geo[] = [];
    for (const [y, z] of [[-0.045, -0.055], [-0.045, 0.055], [0.045, 0]]) {
      g.push(place(cyl(0.056, 0.056, L, seg), 0, y!, z!, 0, 0, Math.PI / 2));
      if (seg > 6) for (const s of [-1, 1]) g.push(place(cyl(0.03, 0.03, 0.004, seg, 0x5a4a2c), s * (L / 2 + 0.001), y!, z!, 0, 0, Math.PI / 2));
    }
    if (seg > 6) for (const x of [-0.3, 0.3]) g.push(place(cyl(0.115, 0.115, 0.02, 10, 0x8a6c3c, true), x, -0.005, 0, 0, 0, Math.PI / 2, 0.95, 1, 1.02));
    return merge(g);
  };
  return { parts: [{ mat: 'reed_mat', hi: make(10), lo: make(5) }], half: { x: L / 2, y: 0.1, z: 0.11 }, shape: boxShape(L / 2, 0.1, 0.108), tag: 'mats' };
}
function wool(): Model {
  const make = (n: number) => {
    const g = [wobble(pillow(0.56, 0.36, 0.4, n, 2, 0xf1e6cf), 0.014, 24, 5)];
    if (n > 3) for (const x of [-0.14, 0.14]) g.push(place(box(0.02, 0.375, 0.412, 0x7a5e3a), x, 0, 0));
    return merge(g);
  };
  return { parts: [{ mat: 'cloth', hi: make(5), lo: make(2) }], half: { x: 0.28, y: 0.18, z: 0.2 }, shape: boxShape(0.265, 0.18, 0.19) };
}
function ingot(): Model {
  const make = (s: number) => {
    const g = new THREE.SphereGeometry(0.085, s, 6, 0, Math.PI * 2, 0, Math.PI / 2); g.scale(1, 0.5, 1); g.rotateX(Math.PI);
    const top = new THREE.CircleGeometry(0.085, s).rotateX(-Math.PI / 2);
    return wobble(merge([paint(g, 0xd8b8a0), paint(top, (x, _y, z) => (Math.sin(x * 120) * Math.sin(z * 100) > 0.3 ? 0xb8a890 : 0xffe8d8))]), 0.003, 50, 3).translate(0, 0.021, 0);
  };
  return { parts: [{ mat: 'copper', hi: make(16), lo: make(8) }], half: { x: 0.085, y: 0.0215, z: 0.085 }, shape: cylinder(0.08, 0.043) };
}
function brick(tone: number): Model {
  const g = () => wobble(box(0.26, 0.09, 0.17, tone), 0.0025, 40, tone & 7);
  return { parts: [{ mat: 'mudbrick', hi: g(), lo: box(0.26, 0.09, 0.17, tone) }], half: { x: 0.13, y: 0.045, z: 0.085 }, shape: boxShape(0.13, 0.045, 0.085) };
}
function stick(L: number, r: number, oar: boolean): Model {
  const make = (seg: number) => {
    const g = [wobble(place(cyl(r * 0.8, r, L, seg, 0xf0dcc0), 0, 0, 0, 0, 0, Math.PI / 2), oar ? 0.002 : 0.008, 5, 9)];
    if (oar) g.push(box(0.5, 0.022, 0.13, 0xe0c8a8).translate(L / 2 - 0.2, 0, 0));
    else if (seg > 5) g.push(ball(r * 1.5, 7, 0xd8bc98).translate(L / 2, 0, 0));
    return merge(g);
  };
  return { parts: [{ mat: 'wood', hi: make(7), lo: make(4), lying: true }], half: { x: L / 2, y: r, z: oar ? 0.065 : r }, shape: boxShape(L / 2, r, oar ? 0.05 : r), tag: oar ? 'oar' : 'stick' };
}
function cloth(): Model {
  const make = (n: number) => merge([0, 1, 2].map((i) => place(wobble(pillow(0.4 - i * 0.012, 0.038, 0.3 - i * 0.01, n, 3, (x, y) => (Math.abs(Math.abs(x) - 0.15) < 0.012 && y > -0.1 ? 0x9a8468 : 0xffffff)), 0.003, 22, i), 0, (i - 1) * 0.034, 0, 0, (i - 1) * 0.03)));
  return { parts: [{ mat: 'cloth', hi: make(4), lo: make(2) }], half: { x: 0.2, y: 0.053, z: 0.15 }, shape: boxShape(0.19, 0.052, 0.145) };
}
/** A reed cage with a duck in it (no chickens in this Ur: bible §5). */
function cage(): Model {
  const w = 0.56, h = 0.42, d = 0.42, g: Geo[] = [], bird: Geo[] = [];
  for (const y of [-h / 2 + 0.012, h / 2 - 0.012]) {
    for (const z of [-1, 1]) g.push(strut([-w / 2, y, z * d / 2], [w / 2, y, z * d / 2], 0.012, 4, 0xd8c08a));
    for (const x of [-1, 1]) g.push(strut([x * w / 2, y, -d / 2], [x * w / 2, y, d / 2], 0.012, 4, 0xd8c08a));
  }
  const lo = [...g.map((x) => x.clone())];
  for (let i = 0; i <= 8; i++) { const x = -w / 2 + (w * i) / 8; for (const z of [-1, 1]) g.push(strut([x, -h / 2, z * d / 2], [x, h / 2, z * d / 2], 0.006, 4)); g.push(strut([x, h / 2 - 0.01, -d / 2], [x, h / 2 - 0.01, d / 2], 0.006, 4)); }
  for (let i = 1; i < 6; i++) { const z = -d / 2 + (d * i) / 6; for (const x of [-1, 1]) g.push(strut([x * w / 2, -h / 2, z], [x * w / 2, h / 2, z], 0.006, 4)); }
  g.push(box(w, 0.01, d, 0xb8a070).translate(0, -h / 2 + 0.01, 0));
  const y = -0.09;
  bird.push(ball(0.1, 9, (_x, yy) => (yy > 0.02 ? 0x8b7355 : 0xcabb9c), 0.8, 1.45, 0.9).translate(-0.02, y, 0),
    strut([0.09, y + 0.03, 0], [0.13, y + 0.16, 0.01], 0.032, 6, 0xa08a68, 0.026), ball(0.04, 7, 0x44543a, 0.95, 1.15).translate(0.14, y + 0.18, 0.01),
    place(box(0.055, 0.012, 0.026, 0xc99a3a), 0.2, y + 0.17, 0.012), ball(0.007, 4, 0x080604).translate(0.158, y + 0.192, 0.042), ball(0.007, 4, 0x080604).translate(0.158, y + 0.192, -0.022),
    place(ball(0.05, 6, 0x6f5a42, 0.4, 1.6), -0.17, y + 0.045, 0, 0, 0, -0.5));
  return { parts: [{ mat: 'reed', hi: merge(g), lo: merge(lo) }, { mat: 'goods', hi: merge(bird), lo: ball(0.1, 6, 0x9c8866, 0.8, 1.45, 0.9).translate(-0.02, y, 0) }], half: { x: w / 2, y: h / 2, z: d / 2 }, shape: boxShape(w / 2, h / 2, d / 2) };
}
function quern(): Model {
  const make = (n: number) => {
    const base = pillow(0.48, 0.13, 0.24, n, 2, 0xe8e0d4), p = base.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, p.getY(i) * (0.35 + 1.1 * (p.getX(i) / 0.24) ** 2)); // the saddle
    base.computeVertexNormals();
    return merge([base.translate(0, -0.03, 0), place(ball(0.045, n + 3, 0xb8b0a4, 0.75, 1, 2.3), 0.02, 0.028, 0)]);
  };
  return { parts: [{ mat: 'stone', hi: make(4), lo: make(2) }], half: { x: 0.24, y: 0.095, z: 0.12 }, shape: boxShape(0.23, 0.09, 0.115) };
}
function stone(seed: number): Model {
  const make = (n: number) => wobble(ball(0.06, n, 0xd8d0c4, 0.72, 1.15, 0.95), 0.006, 28, seed);
  return { parts: [{ mat: 'stone', hi: make(8), lo: make(5) }], half: { x: 0.069, y: 0.043, z: 0.057 }, shape: { kind: 'ball', radius: 0.05 } };
}
function net(): Model {
  const make = (n: number) => {
    const tmp = new THREE.Color();
    const g = [wobble(wobble(pillow(0.74, 0.19, 0.6, n, 1.1, (x, y, z) => { const k = Math.sin(x * 105 + y * 60) * Math.sin(z * 105 - y * 60); return tmp.set(0x8a7a58).multiplyScalar(k > 0.25 ? 1.15 : k < -0.25 ? 0.5 : 0.8); }), 0.03, 11, 2), 0.012, 31, 6)];
    if (n > 3) for (let i = 0; i < 11; i++) { const a = i * 0.62, r = 0.3 - (i % 3) * 0.06; g.push(ball(0.026, 6, i % 2 ? 0xb07a4a : 0x6c5234, 0.7).translate(Math.cos(a) * r, 0.045 + (i % 2) * 0.02, Math.sin(a) * r * 0.8)); }
    return merge(g);
  };
  return { parts: [{ mat: 'goods', hi: make(8), lo: make(3) }], half: { x: 0.36, y: 0.1, z: 0.3 }, shape: boxShape(0.33, 0.09, 0.28) };
}

/** Four bowls one inside another. */
function bowlStack(): Model {
  const m = pot({ ...BOWLS[0]!, tag: 'stack' }, 34), p = m.parts[0]!, up = 0.026;
  p.hi = merge([0, 1, 2, 3].map((i) => p.hi.clone().rotateY(i).translate((i % 2) * 0.004, i * up - 1.5 * up, 0)));
  p.lo = merge([0, 2, 3].map((i) => p.lo.clone().translate(0, i * up - 1.5 * up, 0)));
  m.half = { ...m.half, y: m.half.y + 1.5 * up };
  m.shape = cylinder(m.half.x * 0.94, m.half.y * 2);
  return m;
}
function copperBowl(): Model {
  const m = pot({ paint: 'plain', p: [[0, 0], [0.05, 0.002], [0.085, 0.03], [0.1, 0.065], [0.108, 0.072]], depth: 0.065, wall: 0.004, tag: 'copper' }, 35);
  const plain = (g: Geo) => paint(g, (_x, _y, _z, n) => (n.y > 0.35 ? 0xc89a80 : 0xffeadc));
  m.parts = [{ mat: 'copper', hi: plain(m.parts[0]!.hi), lo: plain(m.parts[0]!.lo) }];
  m.shards = undefined; m.tough = true;
  return m;
}
/** A bowl with a string of carnelian beads coiled in it. */
function beadBowl(): Model {
  const m = pot({ ...BOWLS[2]!, tag: 'beads' }, 36), g = (n: number, s: number) => merge(Array.from({ length: n }, (_, i) => { const a = i * (6.283 / 13), r = 0.068 - i * 0.0013; return ball(0.0105, s, i % 7 === 3 ? 0xd8c890 : i % 2 ? 0xa8321c : 0xc2482a, 1, 1.15).translate(Math.cos(a) * r, 0.012 + (i > 12 ? 0.012 : 0) + (i > 25 ? 0.01 : 0), Math.sin(a) * r); }));
  m.parts.push({ mat: 'goods', hi: g(38, 6), lo: g(12, 4) });
  return m;
}
/** A pair of leather sandals, side by side. */
function sandals(): Model {
  const make = (n: number) => merge([-1, 1].flatMap((s) => [
    pillow(0.09, 0.014, 0.25, n, 1.5, 0x8a5a34).translate(s * 0.055, -0.018, 0),
    ...(n > 2 ? [strut([s * 0.055 - 0.035, -0.012, 0.02], [s * 0.055, 0.022, 0.03], 0.005, 4, 0x5c3a20), strut([s * 0.055 + 0.035, -0.012, 0.02], [s * 0.055, 0.022, 0.03], 0.005, 4, 0x5c3a20), strut([s * 0.055, 0.022, 0.03], [s * 0.055, -0.012, 0.09], 0.005, 4, 0x5c3a20), strut([s * 0.055 - 0.03, -0.01, -0.08], [s * 0.055 + 0.03, 0.02, -0.1], 0.005, 4, 0x5c3a20)] : []),
  ]));
  return { parts: [{ mat: 'goods', hi: make(4), lo: make(2) }], half: { x: 0.105, y: 0.025, z: 0.125 }, shape: boxShape(0.1, 0.025, 0.12), tag: 'sandals', tough: true };
}
/** A haft with a head of copper or stone, lying down. */
function hafted(axe: boolean): Model {
  const L = axe ? 0.62 : 0.6, haft = (n: number) => place(cyl(0.014, 0.017, L, n, 0xf0dcc0), 0, 0, 0, 0, 0, Math.PI / 2);
  const head = (n: number) => axe
    ? merge([box(0.05, 0.03, 0.05, 0xe8c8b0).translate(L / 2 - 0.05, 0, 0), place(box(0.075, 0.012, 0.1, 0xffe0cc), L / 2 - 0.05, 0, 0.065, 0, 0, 0)])
    : ball(0.042, n, 0xe8e0d4, 0.95, 1.2).translate(L / 2 - 0.05, 0, 0);
  return { parts: [{ mat: 'wood', hi: haft(8), lo: haft(4), lying: true }, { mat: axe ? 'copper' : 'stone', hi: head(9), lo: head(5) }], half: { x: L / 2, y: 0.02, z: axe ? 0.06 : 0.045 }, shape: boxShape(L / 2, 0.02, 0.05), tag: axe ? 'axe' : 'club' };
}

export function buildKinds(): Record<PropKind, KindSpec> {
  return {
    jar: { noun: 'jar', models: JARS.map((s, i) => pot(s, 11 + i)), mass: 3, breakAt: 4.4, carry: 'hand', size: 'medium', value: 3, tints: CLAY },
    pot: { noun: 'cooking pot', models: POTS.map((s, i) => pot(s, 21 + i)), mass: 2.5, breakAt: 4.6, carry: 'hand', size: 'small', value: 2, tints: CLAY },
    bowl: { noun: 'bowl', models: [...BOWLS.map((s, i) => pot(s, 31 + i)), bowlStack(), copperBowl(), beadBowl(), sandals()], mass: 0.5, breakAt: 4.2, carry: 'hand', size: 'small', value: 1, tints: CLAY },
    storage_jar: { noun: 'storage jar', models: STORAGE.map((s, i) => pot(s, 41 + i)), mass: 24, breakAt: 4.0, carry: 'arms', size: 'large', value: 15, tints: CLAY },
    beer_jug: { noun: 'beer jug', models: [pot(JUG, 51)], mass: 2.5, breakAt: 4.4, carry: 'hand', size: 'small', value: 5, tints: CLAY },
    lamp: { noun: 'oil lamp', models: [lamp()], mass: 0.2, breakAt: 5.5, bag: true, carry: 'hand', size: 'small', value: 1, tints: CLAY },
    basket: { noun: 'basket', models: [null, 'barley', 'dates', 'onions', 'bread', 'fish'].map((l, i) => basket(i % 2 ? 0.27 : 0.3, 0.15, 0.21, l, 60 + i)), mass: 5, breakAt: 6.5, carry: 'arms', size: 'medium', value: 3, tints: STRAW, spills: 'date' },
    sack: { noun: 'sack', models: [sack(false), sack(true)], mass: 26, carry: 'arms', size: 'medium', value: 24, tints: [[0.62, 0.47, 0.3], [0.52, 0.4, 0.26], [0.7, 0.55, 0.38]], spills: 'grain', friction: 1 },
    crate: { noun: 'chest', models: [chest(false), chest(true)], mass: 11, breakAt: 9, carry: 'arms', size: 'medium', value: 20, tints: PLAIN, spills: 'splinter' },
    stool: { noun: 'stool', models: [stool(false), stool(true)], mass: 3, breakAt: 11, carry: 'hand', size: 'medium', value: 6, tints: PLAIN, spills: 'splinter' },
    table: { noun: 'table', models: [table(TABLE.w), table(1.2)], mass: 20, carry: 'no', size: 'large', value: 20, tints: PLAIN },
    fish: { noun: 'fish', models: [fish('one'), fish('string'), fish('carp')], mass: 0.6, bag: true, carry: 'hand', size: 'small', value: 1, tints: PLAIN, friction: 0.35 },
    bread: { noun: 'bread', models: [bread(1), bread(4)], mass: 0.5, bag: true, carry: 'hand', size: 'small', value: 1, tints: PLAIN },
    dates: { noun: 'dates', models: [dates()], mass: 0.6, bag: true, carry: 'hand', size: 'small', value: 1, tints: PLAIN },
    onions: { noun: 'onions', models: [onions()], mass: 0.6, bag: true, carry: 'hand', size: 'small', value: 1, tints: PLAIN },
    tablet: { noun: 'tablet', models: [tablet(0.09, 0.07), tablet(0.06, 0.09), tablet(0.075, 0.1)], mass: 0.3, breakAt: 6.5, bag: true, carry: 'hand', size: 'small', value: 0, tints: PLAIN },
    bundle_reeds: { noun: 'bundle of reeds', models: [reeds(), matRoll()], mass: 9, carry: 'arms', size: 'large', value: 3, tints: STRAW },
    bundle_wool: { noun: 'bale of wool', models: [wool()], mass: 10, carry: 'arms', size: 'medium', value: 360, tints: [[1, 1, 1], [0.72, 0.6, 0.46], [0.9, 0.84, 0.74]] },
    ingot: { noun: 'copper ingot', models: [ingot()], mass: 2, bag: true, carry: 'hand', size: 'small', value: 45, tints: PLAIN },
    brick: { noun: 'mudbrick', models: [brick(0xffffff), brick(0xe6d8c4)], mass: 6, breakAt: 9, carry: 'hand', size: 'small', value: 0, tints: PLAIN, spills: 'clay' },
    stick: { noun: 'stick', models: [stick(1.25, 0.017, false), stick(1.6, 0.02, false), hafted(true), hafted(false)], mass: 0.9, carry: 'hand', size: 'small', value: 1, tints: PLAIN },
    cloth: { noun: 'folded cloth', models: [cloth()], mass: 2, carry: 'hand', size: 'small', value: 540, tints: [[1, 0.95, 0.84], [0.62, 0.2, 0.14], [0.78, 0.52, 0.2], [0.5, 0.4, 0.3], [0.86, 0.78, 0.62], [0.36, 0.38, 0.42]] },
    chicken_cage: { noun: 'caged duck', models: [cage()], mass: 4, breakAt: 5, carry: 'arms', size: 'medium', value: 6, tints: PLAIN, spills: 'reedbit' },
    quern: { noun: 'quern', models: [quern()], mass: 18, carry: 'arms', size: 'medium', value: 12, tints: [[1.7, 1.65, 1.6]] },
    stone: { noun: 'stone', models: [stone(1), stone(2)], mass: 0.9, carry: 'hand', size: 'small', value: 0, tints: [[1.7, 1.6, 1.45], [1.3, 1.25, 1.2]] },
    net: { noun: 'net', models: [net()], mass: 5, carry: 'arms', size: 'medium', value: 20, tints: PLAIN },
    oar: { noun: 'oar', models: [stick(2.6, 0.024, true)], mass: 4, carry: 'arms', size: 'medium', value: 5, tints: PLAIN },
  };
}

/** Small loose bits: spilled goods and splinters. One shape each, goods-coloured. */
export function scatterGeos(): Record<ScatterName, Geo> {
  return {
    date: ball(0.014, 5, 0x6b3214, 1, 1.7), onion: ball(0.028, 6, 0xe0c69a, 0.92),
    grain: merge([0, 1, 2, 3, 4].map((i) => ball(0.007, 4, 0xd9b861, 0.7, 1.6).translate(Math.cos(i * 2.4) * 0.012 * i ** 0.5, 0, Math.sin(i * 2.4) * 0.012 * i ** 0.5))),
    loaf: ball(0.11, 9, 0xc99a5c, 0.13), fishlet: fishGeo(0.2, true, 1),
    splinter: box(0.16, 0.012, 0.03, 0x8a6440), reedbit: box(0.22, 0.007, 0.009, 0xc8b273), clay: wobble(ball(0.035, 5, 0xb9a07a, 0.8), 0.01, 40, 1),
  };
}

/** A puddle: a thin wet disc with an uneven edge, unit radius. */
export function puddleGeo(tint: number, seed: number): Geo {
  const R = rng(seed), n = 22, pos = [0, 0, 0], idx: number[] = [], ph = [R() * 6, R() * 6];
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832, r = 0.8 + 0.14 * Math.sin(a * 3 + ph[0]!) + 0.08 * Math.sin(a * 7 + ph[1]!); pos.push(Math.cos(a) * r, 0, Math.sin(a) * r); idx.push(0, 1 + ((i + 1) % n), 1 + i); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return paint(g, tint);
}
