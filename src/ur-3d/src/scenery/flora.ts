import type * as THREE from 'three';
import { rng } from '../core/rng';
import { Pen, tone, type Tone, type V } from './geom';

/**
 * Plants as geometry (bible §5 "Plants"): date palm, fig, pomegranate, tamarisk, Euphrates
 * poplar, reeds, and patches of what covers the ground. No textures with holes: every blade is
 * a triangle, and the count falls with distance. `sway` is in units of the wind (render: ~4 cm).
 */
type Geo = THREE.BufferGeometry;
const L = (hex: string, k = 1) => tone('palm_leaf', hex, k), F = (hex: string, k = 1) => tone('foliage', hex, k);
const mix = (a: Tone, b: Tone, t: number): Tone => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const mul = (a: Tone, k: number): Tone => [a[0] * k, a[1] * k, a[2] * k];

// ── date palm ──
/** One metre high; scaled to the tree. Flared foot, slight belly, true at the top. */
export function palmTrunk(seg: number, rings: number): Geo {
  const p = new Pen(), prof: [number, number][] = [];
  for (let i = 0; i <= rings; i++) { const y = i / rings; prof.push([0.165 + 0.13 * Math.exp(-y * 14) + 0.03 * Math.exp(-(1 - y) * 16) - 0.02 * y, y]); }
  p.lathe(prof, seg, 0, 0, (i) => { const y = i / rings, k = y < 0.06 ? 0.72 : 0.95 + 0.12 * ((i * 7) % 3 - 1); return [k * 1.02, k, k * 0.95]; });
  return p.build();
}
interface Frond { az: number; el: number; len: number; bend: number; age: number }
function fronds(n: number, seed: number): Frond[] {
  const r = rng(seed), out: Frond[] = [];
  for (let i = 0; i < n; i++) { const age = i / (n - 1); out.push({ az: i * 2.39996 + r.range(-0.2, 0.2), el: 1.38 - 1.72 * Math.pow(age, 0.85) + r.range(-0.08, 0.08), len: 3.3 + 0.9 * Math.sin(Math.min(1, age * 1.6) * 1.57) + r.range(-0.25, 0.25), bend: 0.75 + 0.55 * (1 - Math.abs(age - 0.45)) + r.range(-0.15, 0.15), age }); }
  return out;
}
/** Points along a frond's rib, in its own vertical plane: [out, up]. */
function rib(f: Frond, steps: number): [number, number, number][] {
  const o: [number, number, number][] = [[0.12, 0, f.el]]; let x = 0.12, y = 0;
  for (let i = 1; i <= steps; i++) { const t = i / steps, a = f.el - f.bend * t * t * 1.5; x += Math.cos(a) * (f.len / steps); y += Math.sin(a) * (f.len / steps); o.push([x, y, a]); }
  return o;
}
const YOUNG = '#6f8a48', FULL = '#54713a', OLD = '#5f6f3c', DEAD = '#9a8250';
function leafTone(age: number, t: number): Tone { const base = age < 0.4 ? mix(L(YOUNG), L(FULL), age / 0.4) : mix(L(FULL), L(OLD), (age - 0.4) / 0.6); return mul(base, 0.72 + 0.42 * t); }

/** The crown about the top of the trunk. `pairs` leaflets a side near; else toothed ribbons. */
export function palmCrown(n: number, pairs: number, detail: boolean): Geo {
  const p = new Pen(true), r = rng(77);
  // Boots: the stubs of cut fronds under the crown.
  if (detail) for (let i = 0; i < 26; i++) { const a = i * 2.4, y = -0.95 + (i / 26) * 0.95, R = 0.15 + 0.05 * (i / 26); p.paint(L(i % 3 ? '#7d6442' : '#94794f', 0.95)); const c = Math.cos(a), s = Math.sin(a); p.face([[c * R - s * 0.07, y, s * R + c * 0.07], [c * (R + 0.16), y + 0.24, s * (R + 0.16)], [c * R + s * 0.07, y, s * R - c * 0.07]]); }
  p.paint(L('#8a7148')); if (!detail) p.lathe([[0.2, -0.8], [0.27, 0.05], [0, 0.2]], 5); else p.lathe([[0.17, -0.3], [0.24, 0.02], [0.12, 0.3], [0, 0.42]], 7);
  for (const f of fronds(n, 5)) {
    const steps = detail ? 6 : 4, R = rib(f, steps), c = Math.cos(f.az), s = Math.sin(f.az), W = (o: number, up: number, side: number): V => [c * o - s * side, up, s * o + c * side];
    const at = (t: number) => { const k = Math.min(steps - 1e-4, t * steps), i = Math.floor(k), u = k - i, a = R[i]!, b = R[i + 1]!; return [a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u] as const; };
    const sway = (t: number) => 0.3 + 3.4 * t * t;
    // The rib itself.
    if (detail) for (let i = 0; i < steps; i++) { const a = R[i]!, b = R[i + 1]!, w0 = 0.034 * (1 - i / steps) + 0.006, w1 = 0.034 * (1 - (i + 1) / steps) + 0.006; p.paint(L('#a3a05e', 0.9)); const q = [W(a[0], a[1], -w0), W(a[0], a[1], w0), W(b[0], b[1], w1), W(b[0], b[1], -w1)], v = q.map((k, j) => p.vert(k[0], k[1], k[2], 0, 1, 0, sway((i + (j > 1 ? 1 : 0)) / steps))); p.tri(v[0]!, v[1]!, v[2]!).tri(v[0]!, v[2]!, v[3]!); }
    for (const side of [-1, 1]) for (let i = 0; i < pairs; i++) {
      const t = 0.13 + 0.87 * ((i + (side > 0 ? 0.25 : 0.7) * (detail ? 1 : 0.5)) / pairs), [o, y, a] = at(Math.min(1, t));
      const reach = (detail ? 0.62 : 0.72) * Math.sin(Math.PI * (0.16 + 0.76 * t)) + 0.1, fwd = 0.45 + 0.5 * t, lift = (detail ? 0.3 : 0.12) - 0.35 * f.age, droop = reach * 0.3;
      const w = detail ? 0.034 : (f.len * 0.87) / pairs * 0.56, ca = Math.cos(a), sa = Math.sin(a), wob = detail ? r.range(-0.12, 0.12) : 0;
      const tip = W(o + ca * reach * fwd, y + sa * reach * fwd + reach * lift - droop + wob * reach, side * reach);
      const b0 = W(o - ca * w, y - sa * w, side * 0.015), b1 = W(o + ca * w, y + sa * w, side * 0.015);
      // One soft normal for the blade, leaning out of the crown: the whole reads as a round, lit mass.
      const nx = c * 0.45 * ca - s * side * 0.35, ny = 0.85, nz = s * 0.45 * ca + c * side * 0.35, k0 = leafTone(f.age, t * 0.55), k1 = leafTone(f.age, 0.6 + t * 0.6), sw = sway(t);
      const i0 = p.vert(b0[0], b0[1], b0[2], nx, ny, nz, sw, k0); p.vert(b1[0], b1[1], b1[2], nx, ny, nz, sw, k0); p.vert(tip[0], tip[1], tip[2], nx, ny, nz, sw + 0.8, k1);
      if (side > 0) p.tri(i0, i0 + 1, i0 + 2); else p.tri(i0 + 1, i0, i0 + 2);
    }
  }
  // A skirt of dead fronds, and what the pickers left of the dates.
  const dead = detail ? 7 : 4;
  for (let i = 0; i < dead; i++) {
    const a = i * 2.4 + 0.6, c = Math.cos(a), s = Math.sin(a), len = 1.7 + r() * 0.8, m = detail ? 7 : 3;
    for (let k = 0; k < m; k++) for (const side of [-1, 1]) { const t = (k + 0.5) / m, o = 0.22 + 0.42 * Math.sin(t * 2.2), y = -0.15 - len * t; p.paint(L(DEAD, 0.75 + 0.35 * r())); const w = detail ? 0.05 : 0.16; p.face([[c * o, y + w, s * o], [c * (o + 0.14) - s * side * 0.3, y - 0.36, s * (o + 0.14) + c * side * 0.3], [c * o, y - w, s * o]], [0.5, 1.4, 0.6]); }
  }
  if (detail) for (let i = 0; i < 5; i++) {
    const a = i * 1.257 + 0.3, c = Math.cos(a), s = Math.sin(a); p.paint(L('#c08a3e')); p.tube([[c * 0.15, 0.05, s * 0.15], [c * 0.5, 0.12, s * 0.5], [c * 0.72, -0.3, s * 0.72]], 0.016, 3);
    for (let k = 0; k < 16; k++) { const b = r() * 6.28, h = r(), o = 0.72 + Math.cos(b) * 0.13 * (1 - h * 0.6), z = Math.sin(b) * 0.13; p.paint(L(i % 2 ? '#8a4a22' : '#b5702c', 0.8 + r() * 0.4)); const y = -0.3 - h * 0.55, X = c * o - s * z, Z = s * o + c * z; p.face([[X - 0.03, y, Z], [X, y - 0.09, Z + 0.03], [X + 0.03, y, Z - 0.02], [X, y + 0.06, Z]]); }
  }
  return p.build();
}
/** Trunk and crown in one, for beyond a stone's throw: 1 unit = the tree's height to the crown. */
export function palmFar(): Geo {
  const p = new Pen(true); p.paint(L('#7a5e3e', 0.85));
  p.lathe([[0.2, 0], [0.16, 1]], 3);
  const h = 1 / 10, n = 11; // drawn for a ten-metre palm, squashed or drawn out a little by the rest
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, c = Math.cos(a), s = Math.sin(a), age = i / (n - 1), el = 1.25 - 1.55 * age, x1 = Math.cos(el) * 2, y1 = Math.sin(el) * 2, x2 = x1 + Math.cos(el - 0.85) * 1.7, y2 = y1 + Math.sin(el - 0.85) * 1.7, w = 0.52;
    const k0 = leafTone(age, 0.2), k1 = leafTone(age, 0.95), nx = c * 0.5, nz = s * 0.5;
    const b = p.vert(0, 1, 0, nx, 0.8, nz, 0, k0), l = p.vert(c * x1 - s * w, 1 + (y1 - 0.14) * h, s * x1 + c * w, nx, 0.8, nz, 1.2, k0), m = p.vert(c * x1 + s * w, 1 + (y1 - 0.14) * h, s * x1 - c * w, nx, 0.8, nz, 1.2, k1), t = p.vert(c * x2, 1 + y2 * h, s * x2, nx, 0.8, nz, 3, k1);
    p.tri(b, l, m).tri(m, l, t);
  }
  return p.build();
}

/** The same some way off, where it is ten pixels high: a stalk and an umbrella. */
export function palmSpeck(): Geo {
  const p = new Pen(true), h = 1 / 10, n = 7; p.paint(L('#7a5e3e', 0.85));
  for (const [x, z] of [[0.2, 0], [0, 0.2]] as const) { const at = (k: number, y: number) => p.vert(k * x, y, k * z, z * 3, 0.5, x * 3, 0), v = at(-1, 0); at(1, 0); at(0.8, 1.02); at(-0.8, 1.02); p.tri(v, v + 1, v + 2).tri(v, v + 2, v + 3); }
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, c = Math.cos(a), s = Math.sin(a), age = i / (n - 1), up = 2.1 - 3 * age, o = 2.2 + 0.9 * Math.sin(age * 3.1), w = 0.95, k = leafTone(age, 0.62), nx = c * 0.5, nz = s * 0.5;
    const v = p.vert(-c * 0.3, 1 + 0.02 * (1 - age), -s * 0.3, nx, 0.8, nz, 0, leafTone(age, 0.2)); p.vert(c * o - s * w, 1 + up * h, s * o + c * w, nx, 0.8, nz, 2, k); p.vert(c * o + s * w, 1 + (up - 0.5) * h, s * o - c * w, nx, 0.8, nz, 2, k); p.tri(v, v + 1, v + 2);
  }
  return p.build();
}

// ── broad-leaved trees ──
export type Species = 'fig' | 'pomegranate' | 'tamarisk' | 'poplar';
interface Habit { h: number; blobs: [number, number, number, number, number][]; stems: number; trunk: number; leaf: number; long: number; tones: string[]; bark: string; droop: number }
/** Blobs: centre x, y, z, radius, squash. Sizes in metres for a tree of scale 1. */
const HABIT: Record<Species, Habit> = {
  fig: { h: 4, stems: 3, trunk: 0.11, leaf: 0.098, long: 1.15, droop: 0.25, bark: '#8f8574', tones: ['#5c7a34', '#6d8a3c', '#4b682e'], blobs: [[0, 2.9, 0, 1.25, 0.8], [1.05, 2.4, 0.3, 0.95, 0.75], [-0.8, 2.5, 0.75, 1, 0.75], [-0.35, 2.35, -1.0, 0.95, 0.75], [0.6, 3.3, -0.5, 0.75, 0.8]] },
  pomegranate: { h: 3, stems: 5, trunk: 0.05, leaf: 0.058, long: 1.9, droop: 0.05, bark: '#7b6a54', tones: ['#5f7a36', '#76863a', '#4d6a30', '#8a8a3c'], blobs: [[0, 2.1, 0, 0.85, 1], [0.6, 1.6, 0.2, 0.65, 0.95], [-0.5, 1.65, 0.4, 0.65, 0.95], [-0.05, 1.5, -0.6, 0.7, 0.9]] },
  tamarisk: { h: 4.5, stems: 4, trunk: 0.09, leaf: 0.05, long: 4.6, droop: 0.9, bark: '#6d5844', tones: ['#7d8c66', '#8b9570', '#6d7f5c', '#a08f78'], blobs: [[0, 3.1, 0, 1.15, 1.05], [1.2, 2.6, 0.4, 0.9, 1], [-1.0, 2.7, 0.7, 0.95, 1], [-0.4, 2.4, -1.1, 0.95, 1], [0.8, 3.4, -0.6, 0.7, 1]] },
  poplar: { h: 11, stems: 1, trunk: 0.2, leaf: 0.12, long: 1.15, droop: 0.2, bark: '#a68a5e', tones: ['#7d8a45', '#8f9448', '#6a7c3c', '#a9973f'], blobs: [[0, 9.3, 0, 1.2, 1.35], [0.5, 7.2, 0.3, 1.5, 1.1], [-0.6, 5.7, -0.2, 1.6, 0.95], [0.55, 4.3, -0.6, 1.25, 0.85], [-0.2, 7.9, 0.7, 1.1, 1]] },
};
/** `leaves` blades spread over the outsides of the crown's masses, darker within and below. Trunk is a separate mesh near (wood), part of this one far. */
export function crown(sp: Species, leaves: number, size: number, trunkIn: boolean): Geo {
  const H = HABIT[sp], p = new Pen(true), r = rng(31 + sp.length), T = H.tones.map((t) => F(t)), total = H.blobs.reduce((s, b) => s + b[3] * b[3], 0);
  const speck = leaves < 12, long = speck ? Math.min(H.long, 1.7) : H.long, leaf = speck ? Math.max(H.leaf, 0.075) : H.leaf; // a few great blades for a tree a dozen pixels high
  if (speck) { p.paint(F(H.bark, 0.8)); for (const [a, b] of [[1.5, 0], [0, 1.5]] as const) { const v = p.vert(-a * H.trunk, 0, -b * H.trunk, b, 0.5, a, 0); p.vert(a * H.trunk, 0, b * H.trunk, b, 0.5, a, 0); p.vert(0, H.h * 0.7, 0, b, 0.5, a, 0); p.tri(v, v + 1, v + 2); } }
  else if (trunkIn) { p.paint(F(H.bark, 0.8)); p.lathe([[H.trunk * 1.6, 0], [H.trunk * 1.1, H.h * 0.6]], 3); }
  H.blobs.forEach(([x, y, z, R, sq], bi) => {
    const n = Math.max(1, Math.round((leaves * R * R) / total));
    for (let i = 0; i < n; i++) {
      const u = 1 - (2 * (i + 0.5)) / n, a = i * 2.39996 + bi, s = Math.sqrt(1 - u * u), dx = Math.cos(a) * s, dz = Math.sin(a) * s, k = R * (r() < 0.3 ? 0.62 : 0.86 + r() * 0.24);
      const px = x + dx * k, py = y + u * k * sq, pz = z + dz * k, w = leaf * size * (0.75 + r() * 0.5), l = w * long, th = r() * 6.28;
      // The blade hangs roughly in the skin of the mass.
      const ax = -dz * Math.cos(th) + r.range(-0.4, 0.4), ay = Math.sin(th) * 0.7 - H.droop, az = dx * Math.cos(th) + r.range(-0.4, 0.4), al = Math.hypot(ax, ay, az) || 1, X = ax / al, Y = ay / al, Z = az / al;
      let bx = dy(Y, dz, Z, u), by = Z * dx - X * dz, bz = X * u - Y * dx; const bl = Math.hypot(bx, by, bz) || 1; bx /= bl; by /= bl; bz /= bl;
      const c = mul(T[(i * 7 + bi) % T.length]!, (0.55 + 0.45 * ((u + 1) / 2)) * (k < R * 0.7 ? 0.62 : 1) * (0.9 + r() * 0.2)), ny = u * 0.8 + 0.35, sw = 0.5 + 0.22 * py;
      const v = p.vert(px - X * l, py - Y * l, pz - Z * l, dx, ny, dz, sw, c); p.vert(px + bx * w, py + by * w, pz + bz * w, dx, ny, dz, sw, c); p.vert(px + X * l, py + Y * l, pz + Z * l, dx, ny, dz, sw, mul(c, 1.12)); p.vert(px - bx * w, py - by * w, pz - bz * w, dx, ny, dz, sw, c);
      p.tri(v, v + 1, v + 2).tri(v, v + 2, v + 3);
    }
  });
  if (sp === 'pomegranate' && leaves > 300) for (let i = 0; i < 16; i++) { const b = H.blobs[i % 4]!, a = r() * 6.28, u = r.range(-0.5, 0.4), s = Math.sqrt(1 - u * u), X = b[0] + Math.cos(a) * s * b[3], Y = b[1] + u * b[3], Z = b[2] + Math.sin(a) * s * b[3]; p.paint(F(i % 3 ? '#a63a26' : '#c26a34')); p.group(X, Y, Z, 0, 0, 0, () => p.lathe([[0, -0.05], [0.045, -0.02], [0.045, 0.02], [0.012, 0.05], [0.02, 0.07]], 5)); }
  return p.build();
}
const dy = (Y: number, dz: number, Z: number, u: number) => Y * dz - Z * u;
/** Stems and boughs in wood, reaching into each mass. */
export function boughs(sp: Species): Geo {
  const H = HABIT[sp], p = new Pen(), r = rng(9 + sp.length); p.paint(tone('wood', H.bark));
  if (H.stems === 1) { p.tube([[0, -0.2, 0], [0.05, 2.4, 0.04], [-0.05, 5.4, 0.02], [0, 8.6, 0]], H.trunk, 7, 0.06); H.blobs.forEach(([x, y, z, R]) => p.strut([0, y - R * 1.3, 0], [x + r.range(-0.4, 0.4), y, z], 0.055, 4, 0.02)); }
  else H.blobs.slice(0, H.stems).forEach(([x, y, z], i) => { const a = i * 2.2, k = H.trunk; p.tube([[Math.cos(a) * k * 0.7, -0.15, Math.sin(a) * k * 0.7], [x * 0.25 + r.range(-0.12, 0.12), y * 0.4, z * 0.25 + r.range(-0.12, 0.12)], [x * 0.75, y * 0.78, z * 0.75], [x, y, z]], k, 5, k * 0.3); p.strut([x * 0.5, y * 0.6, z * 0.5], [x * 1.5 + 0.2, y * 1.02, z * 1.5], k * 0.45, 4, 0.012); });
  return p.build();
}

// ── reeds ──
const DRY = '#c2ab6c', GREEN = '#7f8d49', PLUME = '#cdb793';
/** A clump about a metre across, 1 unit = its full height with plumes. */
export function reedClump(stems: number, leaves: number): Geo {
  const p = new Pen(true), r = rng(3);
  // Old growth between the stems: broad, dim blades that close the view and the ground.
  for (let i = 0; i < 9; i++) { const a = i * 2.4 + 1, o = 0.25 + 0.6 * r(), x = Math.cos(a) * o, z = Math.sin(a) * o, d = r() * 3.14, w = 0.035 + 0.03 * r(), h = 0.3 + 0.45 * r(), c = L(r() < 0.6 ? '#97875a' : '#6f7a48', 0.8 + 0.25 * r()), v = p.vert(x - Math.cos(d) * w, 0, z - Math.sin(d) * w, 0.3, 0.8, 0.2, 0, mul(c, 0.5)); p.vert(x + Math.cos(d) * w, 0, z + Math.sin(d) * w, 0.3, 0.8, 0.2, 0, mul(c, 0.5)); p.vert(x + r.range(-0.3, 0.3), h, z + r.range(-0.3, 0.3), 0.3, 0.8, 0.2, 3 * h, c); p.tri(v, v + 1, v + 2); }
  for (let i = 0; i < stems; i++) {
    const a = i * 2.39996, o = 0.74 * Math.sqrt((i + 0.4) / stems), x = Math.cos(a) * o, z = Math.sin(a) * o, h = 0.68 + r() * 0.25, la = a + r() * 2, lx = Math.cos(la) * 0.26 * r(), lz = Math.sin(la) * 0.26 * r(), d = r() * 3.14, wx = Math.cos(d) * 0.011, wz = Math.sin(d) * 0.011;
    const dry = r() < 0.5, c0 = mul(L(dry ? '#98855a' : '#6c7546'), 0.55), c1 = L(dry ? DRY : GREEN), nx = Math.cos(a) * 0.6, nz = Math.sin(a) * 0.6, X = (t: number) => x + lx * t * t, Z = (t: number) => z + lz * t * t, sw = (t: number) => 5 * t * t;
    const v = p.vert(x - wx, 0, z - wz, nx, 0.6, nz, 0, c0); p.vert(x + wx, 0, z + wz, nx, 0.6, nz, 0, c0); p.vert(X(1) + wx * 0.6, h, Z(1) + wz * 0.6, nx, 0.6, nz, sw(1), c1); p.vert(X(1) - wx * 0.6, h, Z(1) - wz * 0.6, nx, 0.6, nz, sw(1), c1);
    p.tri(v, v + 1, v + 2).tri(v, v + 2, v + 3);
    for (let k = 0; k < leaves; k++) {
      const t = 0.12 + (0.78 * (k + r() * 0.8)) / leaves, b = a + k * 2.6 + r(), rise = 0.05 + 0.1 * r(), reach = 0.38 + 0.4 * r(), ex = Math.cos(b), ez = Math.sin(b), y = h * t, bx = X(t), bz = Z(t), c = mul(L(r() < 0.42 ? DRY : r() < 0.4 ? '#95a05c' : GREEN), 0.5 + 0.62 * t), w = 0.018, fall = 0.1 * r();
      const q = p.vert(bx, y, bz, ex * 0.4, 0.8, ez * 0.4, sw(t), mul(c, 0.8)); p.vert(bx + ex * reach * 0.45 - ez * w, y + rise, bz + ez * reach * 0.45 + ex * w, ex * 0.4, 0.8, ez * 0.4, sw(t) + 0.6, c); p.vert(bx + ex * reach * 0.45 + ez * w, y + rise, bz + ez * reach * 0.45 - ex * w, ex * 0.4, 0.8, ez * 0.4, sw(t) + 0.6, c); p.vert(bx + ex * reach, y + rise - fall, bz + ez * reach, ex * 0.4, 0.8, ez * 0.4, sw(t) + 1.5, mul(c, 1.12));
      p.tri(q, q + 1, q + 2).tri(q + 1, q + 3, q + 2);
    }
    if (i % 6 !== 5) { // the plume: a drooping brush, all to the lee
      const c = L(r() < 0.6 ? PLUME : '#a98f6c', 0.8 + r() * 0.3), tx = X(1), tz = Z(1);
      for (let k = 0; k < 4; k++) { const e = la + (k - 1.5) * 0.6, l = 0.07 + 0.06 * r(), y0 = h - 0.05 + k * 0.012, w = 0.017, v = p.vert(tx - Math.sin(e) * w, y0, tz + Math.cos(e) * w, nx, 0.7, nz, 5, mul(c, 0.78)); p.vert(tx + Math.sin(e) * w, y0 + 0.01, tz - Math.cos(e) * w, nx, 0.7, nz, 5, mul(c, 0.9)); p.vert(tx + Math.cos(e) * l * (0.4 + k * 0.12), y0 + 0.075 - k * 0.006, tz + Math.sin(e) * l * (0.4 + k * 0.12), nx, 0.7, nz, 6, c); p.tri(v, v + 1, v + 2); }
    }
  }
  return p.build();
}
/** A stand four metres square, for the middle distance: combs of blades, dark and close below, separate at the top. */
export function reedStand(combs: number, teeth: number): Geo {
  const p = new Pen(true), r = rng(8);
  for (let i = 0; i < combs; i++) {
    const d = i * 1.05 + r() * 0.5, cx = r.range(-1.5, 1.5), cz = r.range(-1.5, 1.5), dx = Math.cos(d), dz = Math.sin(d), W = 1.35, nx = -dz * 0.4, nz = dx * 0.4, lo = L('#6f6b40', 0.5), md = L('#94884f', 0.75);
    for (let k = 0; k < 3; k++) { const m = (k - 1) * 0.75 + r.range(-0.2, 0.2), w = 0.62, v = p.vert(cx + dx * (m - w), 0, cz + dz * (m - w), nx, 0.8, nz, 0, lo); p.vert(cx + dx * (m + w), 0, cz + dz * (m + w), nx, 0.8, nz, 0, lo); p.vert(cx + dx * m, 0.5 + r() * 0.2, cz + dz * m, nx, 0.8, nz, 1.5, md); p.tri(v, v + 1, v + 2); }
    for (let k = 0; k < teeth; k++) {
      const u = ((k + 0.5 + r.range(-0.4, 0.4)) / teeth) * 2 - 1, x = cx + dx * u * W, z = cz + dz * u * W, h = 0.72 + r() * 0.26, w = 0.09 + 0.05 * r(), ox = r.range(-0.2, 0.2), oz = r.range(-0.2, 0.2), c = L(r() < 0.45 ? DRY : r() < 0.35 ? '#95a05c' : GREEN, 0.82 + r() * 0.3), q = p.vert(x - dx * w, 0, z - dz * w, nx, 0.8, nz, 0, mul(c, 0.5)); p.vert(x + dx * w, 0, z + dz * w, nx, 0.8, nz, 0, mul(c, 0.5));
      if (k % 2) { p.vert(x + ox, h, z + oz, nx, 0.8, nz, 5, c); p.tri(q, q + 1, q + 2); }
      else { const t = L(PLUME, 0.8 + r() * 0.25); p.vert(x + dx * 0.05 + ox * 0.8, h - 0.1, z + dz * 0.05 + oz * 0.8, nx, 0.8, nz, 4, t); p.vert(x - dx * 0.05 + ox * 0.8, h - 0.1, z - dz * 0.05 + oz * 0.8, nx, 0.8, nz, 4, c); p.vert(x + ox * 1.4, h + 0.02, z + oz * 1.4, nx, 0.8, nz, 5, t); p.tri(q, q + 1, q + 2).tri(q, q + 2, q + 3).tri(q + 3, q + 2, q + 4); }
    }
  }
  return p.build();
}
/** Twelve metres of reed bed seen from far off or above: rough, spiked, its hollows dark, its edges running down. */
export function reedBed(): Geo {
  const p = new Pen(true), r = rng(4), n = 4, S = 20, i0: number[] = [];
  for (let j = 0; j <= n; j++) for (let i = 0; i <= n; i++) { const rim = i === 0 || j === 0 || i === n || j === n, h = rim ? 0.02 : 0.7 + r() * 0.1, a = r() * 6.28, k = rim ? 0.4 : 0.5 + r() * 0.36; i0.push(p.vert((i / n - 0.5) * S + r.range(-1, 1) * (rim ? 1.4 : 1), h, (j / n - 0.5) * S + r.range(-1, 1) * (rim ? 1.4 : 1), Math.cos(a) * 0.14, 1, Math.sin(a) * 0.14, 2, mul(L((i + j) % 2 ? '#80784a' : '#9a8a58'), k))); }
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const a = i0[j * (n + 1) + i]!, b = i0[j * (n + 1) + i + 1]!, c = i0[(j + 1) * (n + 1) + i]!, d = i0[(j + 1) * (n + 1) + i + 1]!; p.tri(a, c, b).tri(b, c, d); }
  for (let i = 0; i < 16; i++) { const x = r.range(-6.6, 6.6), z = r.range(-6.6, 6.6), a = r() * 3.14, w = 0.7 + r() * 0.5, h = 0.74 + r() * 0.24, c = L(r() < 0.5 ? DRY : r() < 0.5 ? GREEN : PLUME, 0.8 + r() * 0.25), v = p.vert(x - Math.cos(a) * w, 0.25, z - Math.sin(a) * w, 0, 0.9, 0.3, 1, mul(c, 0.55)); p.vert(x + Math.cos(a) * w, 0.25, z + Math.sin(a) * w, 0, 0.9, 0.3, 1, mul(c, 0.55)); p.vert(x + r.range(-0.4, 0.4), h, z + r.range(-0.4, 0.4), 0, 0.9, 0.3, 4, c); p.tri(v, v + 1, v + 2); }
  return p.build();
}

/** The same from further still. */
export function reedSpeck(): Geo {
  const p = new Pen(true), r = rng(4), S = 19, ids: number[] = [];
  for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { const mid = i === 1 && j === 1, rim = !mid; ids.push(p.vert((i / 2 - 0.5) * S + r.range(-1, 1), mid ? 0.86 : i === 1 || j === 1 ? 0.3 : 0.02, (j / 2 - 0.5) * S + r.range(-1, 1), 0, 1, 0, 2, mul(L((i + j) % 2 ? '#80784a' : '#9a8a58'), rim ? 0.52 : 0.8))); }
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) { const a = ids[j * 3 + i]!, b = a + 1, c = ids[(j + 1) * 3 + i]!, d = c + 1; if (i === j) p.tri(a, c, d).tri(a, d, b); else p.tri(a, c, b).tri(b, c, d); }
  for (let i = 0; i < 6; i++) { const x = r.range(-6, 6), z = r.range(-6, 6), a = i * 0.55, w = 1.5, c = L(i % 3 ? DRY : GREEN, 0.85), v = p.vert(x - Math.cos(a) * w, 0.3, z - Math.sin(a) * w, 0, 0.9, 0.3, 1, mul(c, 0.6)); p.vert(x + Math.cos(a) * w, 0.3, z + Math.sin(a) * w, 0, 0.9, 0.3, 1, mul(c, 0.6)); p.vert(x, r.range(0.8, 0.97), z, 0, 0.9, 0.3, 4, c); p.tri(v, v + 1, v + 2); }
  return p.build();
}

// ── what covers the ground, in patches ──
/** A tuft: `n` blades leaning out from a point. */
function tuft(p: Pen, x: number, z: number, n: number, h: number, w: number, lean: number, c0: Tone, c1: Tone, r: () => number, sway = 1) {
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + r() * 1.5, k = 0.65 + r() * 0.5, o = lean * k, cx = Math.cos(a), cz = Math.sin(a), v = p.vert(x - cz * w, -0.06, z + cx * w, cx * 0.4, 0.9, cz * 0.4, 0, c0); p.vert(x + cz * w, -0.06, z - cx * w, cx * 0.4, 0.9, cz * 0.4, 0, c0); p.vert(x + cx * o, h * k, z + cz * o, cx * 0.4, 0.9, cz * 0.4, sway, c1); p.tri(v, v + 1, v + 2); }
}
export function stubblePatch(): Geo {
  const p = new Pen(true), r = rng(21), c0 = F('#8f7a48'), c1 = F('#d2b770');
  for (let row = 0; row < 5; row++) for (let i = 0; i < 9; i++) if (r() < 0.86) tuft(p, (i / 8 - 0.5) * 2 + r() * 0.12, (row / 5 - 0.4) * 1.6 + r() * 0.07, 3, 0.15, 0.014, 0.045, mul(c0, 0.9 + r() * 0.2), mul(c1, 0.85 + r() * 0.3), r, 0.1);
  for (let i = 0; i < 7; i++) { const x = r() * 2 - 1, z = r() * 1.6 - 0.8, a = r() * 6.28, l = 0.16 + r() * 0.14; const v = p.vert(x, 0.02, z, 0, 1, 0, 0, c1); p.vert(x + Math.cos(a) * l, 0.03, z + Math.sin(a) * l, 0, 1, 0, 0, c1); p.vert(x + 0.02, 0.02, z + 0.02, 0, 1, 0, 0, c1); p.tri(v, v + 1, v + 2); }
  return p.build();
}
export function barleyPatch(): Geo {
  const p = new Pen(true), r = rng(22), c0 = F('#5d7434'), c1 = F('#92ad58');
  for (let row = 0; row < 6; row++) for (let i = 0; i < 9; i++) tuft(p, (i / 8 - 0.5) * 2 + r() * 0.12, (row / 6 - 0.42) * 1.6 + r() * 0.06, 4, 0.3, 0.012, 0.13, c0, mul(c1, 0.85 + r() * 0.3), r, 1.2);
  return p.build();
}
export function grassPatch(): Geo {
  const p = new Pen(true), r = rng(23);
  for (let i = 0; i < 20; i++) { const a = r() * 6.28, o = Math.sqrt(r()) * 1.05, dry = r() < 0.6; tuft(p, Math.cos(a) * o, Math.sin(a) * o, 5, 0.22 + r() * 0.26, 0.013, 0.13 + r() * 0.08, F(dry ? '#8a7f46' : '#66763a'), F(dry ? '#c5b471' : '#93a052', 0.9 + r() * 0.2), r, 1.4); }
  return p.build();
}
/** Camel-thorn and weeds: a low grey-green wiry bush. */
export function thornBush(n = 250): Geo {
  const p = new Pen(true), r = rng(24);
  for (let i = 0; i < n; i++) {
    const a = i * 2.39996, u = Math.pow(r(), 0.8), s = Math.sqrt(1 - u * u * 0.85), k = (0.24 + r() * 0.2) * (i % 4 ? 1 : 1.15), dx = Math.cos(a) * s, dz = Math.sin(a) * s, X = dx * k * 1.25, Y = 0.03 + u * k * 0.95, Z = dz * k * 1.25, c = F(r() < 0.55 ? '#7a8558' : r() < 0.5 ? '#94905e' : '#5f6d47', 0.62 + 0.55 * u + r() * 0.2), nx = dx, nz = dz;
    if (i % 5 === 0) { const w = 0.006, v = p.vert(X * 0.1 - dz * w, 0, Z * 0.1 + dx * w, nx, 0.8, nz, 0, F('#6d5c44')); p.vert(X * 0.1 + dz * w, 0, Z * 0.1 - dx * w, nx, 0.8, nz, 0, F('#6d5c44')); p.vert(X * 1.25, Y * 1.3, Z * 1.25, nx, 0.8, nz, 0.7, F('#a39a72')); p.tri(v, v + 1, v + 2); continue; }
    const t = r() * 6.28, l = 0.026 + r() * 0.026, w = 0.008, ex = Math.cos(t) * l, ey = (0.3 + r() * 0.7) * l, ez = Math.sin(t) * l; const v = p.vert(X - ez * w / l, Y, Z + ex * w / l, nx, u + 0.4, nz, 0.5, c); p.vert(X + ez * w / l, Y, Z - ex * w / l, nx, u + 0.4, nz, 0.5, c); p.vert(X + ex, Y + ey, Z + ez, nx, u + 0.4, nz, 0.7, mul(c, 1.2)); p.vert(X - ex * 0.8, Y + ey * 0.5, Z - ez * 0.9 + 0.02, nx, u + 0.4, nz, 0.7, mul(c, 1.1)); p.tri(v, v + 1, v + 2).tri(v + 1, v, v + 3);
  }
  return p.build();
}
/** Sesame, cut and stood up to dry in little stooks (month VIII). */
export function stook(): Geo {
  const p = new Pen(true), r = rng(25);
  for (let i = 0; i < 34; i++) { const a = i * 2.4, o = 0.34, c = F(r() < 0.5 ? '#b89a5a' : '#9a8a4c', 0.8 + r() * 0.35), x = Math.cos(a), z = Math.sin(a), w = 0.03; const v = p.vert(x * o - z * w, -0.05, z * o + x * w, x, 0.5, z, 0, mul(c, 0.7)); p.vert(x * o + z * w, -0.05, z * o - x * w, x, 0.5, z, 0, mul(c, 0.7)); p.vert(x * 0.05 + z * 0.09, 0.95, z * 0.05 - x * 0.09, x, 0.5, z, 0.3, c); p.vert(-x * 0.2, 1.1 + r() * 0.2, -z * 0.2, x, 0.5, z, 0.6, mul(c, 1.1)); p.tri(v, v + 1, v + 2).tri(v, v + 2, v + 3); }
  return p.build();
}
/** A garden bed 3 × 1.2 m: rows of onions and leeks on a raised, watered bed. Leaves only; the bed is `gardenBed`. */
export function gardenRows(lo = false): Geo {
  const p = new Pen(true), r = rng(26);
  if (lo) { for (let row = 0; row < 4; row++) for (let i = 0; i < 7; i++) tuft(p, (i / 6 - 0.5) * 2.7, (row - 1.5) * 0.27, 2, 0.36, 0.055, 0.12, F('#5f7c46'), F('#6f9450', 0.9 + r() * 0.25), r, 0.9); return p.build(); }
  for (let row = 0; row < 4; row++) for (let i = 0; i < 13; i++) { const leek = row < 2; if (r() < 0.93) tuft(p, (i / 12 - 0.5) * 2.7 + r() * 0.06, (row - 1.5) * 0.27, leek ? 5 : 4, leek ? 0.4 : 0.32, leek ? 0.02 : 0.011, leek ? 0.16 : 0.08, F('#7d9a5a'), F(leek ? '#5f8450' : '#7fa04e', 0.9 + r() * 0.25), r, 0.9); }
  return p.build();
}
export function gardenBed(): Geo {
  const p = new Pen(), c = tone('field', '#6d5438'), k = tone('field', '#80684a');
  p.paint(c).face([[-1.45, 0.13, 0.52], [1.45, 0.13, 0.52], [1.45, 0.13, -0.52], [-1.45, 0.13, -0.52]]);
  p.paint(k); const q: [number, number][] = [[-1.45, 0.52], [1.45, 0.52], [1.45, -0.52], [-1.45, -0.52]];
  q.forEach(([x, z], i) => { const [X, Z] = q[(i + 1) % 4]!; p.face([[x * 1.13, -0.1, z * 1.35], [X * 1.13, -0.1, Z * 1.35], [X, 0.13, Z], [x, 0.13, z]]); });
  return p.build();
}
/** Four metres of fresh ploughing: eight ridges with clods. */
export function furrows(): Geo {
  const p = new Pen(), r = rng(27), n = 8, W = 4.05, hi = tone('field', '#8a6e4c'), lo = tone('field', '#5c4631');
  for (let k = 0; k < n; k++) { const z0 = (k / n - 0.5) * W, w = W / n; for (let s = 0; s < 3; s++) { const x0 = (s / 3 - 0.5) * W, x1 = ((s + 1) / 3 - 0.5) * W, h = 0.11, zc = z0 + w * 0.5; for (const [za, zb, nz] of [[z0, zc, -0.7], [zc, z0 + w, 0.7]] as const) { const up = nz < 0, ya = up ? -0.035 : h, yb = up ? h : -0.035, v = p.vert(x0, ya, za, 0, 0.75, nz, 0, up ? lo : hi); p.vert(x0, yb, zb, 0, 0.75, nz, 0, up ? hi : lo); p.vert(x1, yb, zb, 0, 0.75, nz, 0, up ? hi : lo); p.vert(x1, ya, za, 0, 0.75, nz, 0, up ? lo : hi); p.tri(v, v + 1, v + 2).tri(v, v + 2, v + 3); } } }
  p.paint(hi); for (let i = 0; i < 22; i++) p.at(r.range(-2, 2), 0.05 + r() * 0.05, r.range(-2, 2), r() * 3, r() * 3, 0, 0.035 + r() * 0.05).face([[-1, 0, -1], [0, 1.2, 0], [1, 0, -0.8]]).face([[1, 0, -0.8], [0, 1.2, 0], [0, 0, 1]]).face([[0, 0, 1], [0, 1.2, 0], [-1, 0, -1]]);
  return p.build();
}
/** Water lilies and duckweed on still water. */
export function lilies(): Geo {
  const p = new Pen(true), r = rng(28);
  for (let i = 0; i < 16; i++) { const a = r() * 6.28, o = Math.sqrt(r()) * 1.5, x = Math.cos(a) * o, z = Math.sin(a) * o, R = 0.12 + r() * 0.12, c = F(r() < 0.8 ? '#5c7a3c' : '#8a8a48', 0.9 + r() * 0.3), g = r() * 6.28, m = p.vert(x, 0.012, z, 0, 1, 0, 0, mul(c, 0.8)); for (let k = 0; k <= 7; k++) { const t = g + (k / 7) * 5.7; p.vert(x + Math.cos(t) * R, 0.016, z + Math.sin(t) * R, 0, 1, 0, 0, c); } for (let k = 0; k < 7; k++) p.tri(m, m + k + 2, m + k + 1); }
  for (let i = 0; i < 3; i++) { const a = r() * 6.28, o = r() * 1.2, x = Math.cos(a) * o, z = Math.sin(a) * o; for (let k = 0; k < 7; k++) { const t = (k / 7) * 6.283, c = F('#f0ead8'); const v = p.vert(x, 0.03, z, 0, 1, 0, 0, mul(c, 0.8)); p.vert(x + Math.cos(t - 0.25) * 0.07, 0.08, z + Math.sin(t - 0.25) * 0.07, 0, 1, 0, 0, c); p.vert(x + Math.cos(t) * 0.1, 0.13, z + Math.sin(t) * 0.1, 0, 1, 0, 0, c); p.tri(v, v + 1, v + 2); } }
  return p.build();
}
