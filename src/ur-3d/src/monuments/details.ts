import type { Building, MaterialName } from '../core/api';
import type { Frame, Opt, P3, RGB, Shape } from './shape';

/** Things that several monuments share: doorways, benches, ovens, figures, posts. */
export type Side = 'n' | 'e' | 's' | 'w'; // local -z, +x, +z, -x

/** Points on a wall face: `along` the wall and `out` from it. */
export function onFace(side: Side, face: number): (along0: number, along1: number, out0: number, out1: number) => [number, number, number, number] {
  return (a0, a1, o0, o1) => side === 'n' ? [a0, a1, face - o1, face - o0] : side === 's' ? [a0, a1, face + o0, face + o1] : side === 'e' ? [face + o0, face + o1, a0, a1] : [face - o1, face - o0, a0, a1];
}
export const FACING: Record<Side, number> = { n: Math.PI / 2, e: 0, s: -Math.PI / 2, w: Math.PI };
const BACK: Record<Side, string> = { n: 's', e: 'w', s: 'n', w: 'e' };

const at = (s: Shape, m: MaterialName, r: [number, number, number, number], y0: number, y1: number, o: Opt) => s.box(m, r[0], r[1], y0, y1, r[2], r[3], o);

/** The towers and stepped jambs that mark a temple's gate, with torches. */
export function portal(s: Shape, side: Side, face: number, along: number, w: number, base: number, top: number, roof: number, o: { tint?: number | RGB; tower?: number; deep?: number; footing?: number; torch?: boolean; bottom?: number } = {}) {
  const f = onFace(side, face), tw = o.tower ?? 2.2, deep = o.deep ?? 0.9, skip = BACK[side], bottom = o.bottom ?? base - 1.4, ft = o.footing ?? 1.1, h = w / 2;
  for (const e of [-1, 1]) {
    const R = (a: number, b: number, d: number) => f(along + (e > 0 ? a : -b), along + (e > 0 ? b : -a), 0, d);
    at(s, 'bakedbrick', R(h + 0.75, h + 0.75 + tw, deep), bottom, base + ft, { foot: base, skip, solid: false });
    at(s, 'plaster', R(h + 0.75, h + 0.75 + tw, deep), base + ft, roof + 1.5, { tint: o.tint, skip, solid: false });
    { const r = R(h + 0.75, h + 0.75 + tw, deep); s.block(r[0], r[1], bottom, roof + 1.5, r[2], r[3], 'wall', 'plaster'); }
    if (!s.lite) {
      at(s, 'plaster', R(h + 0.75 + tw * 0.32, h + 0.75 + tw * 0.68, deep + 0.14), base + ft, roof + 1.1, { tint: o.tint, skip, solid: false });
      at(s, 'plaster', R(h + 0.4, h + 0.75, deep * 0.62), bottom, top + 0.75, { tint: o.tint, skip, foot: base });
      at(s, 'plaster', R(h + 0.05, h + 0.4, deep * 0.3), bottom, top + 0.45, { tint: o.tint, skip, foot: base });
      const p = R(h + 0.75 + tw / 2, h + 0.75 + tw / 2, deep + 0.32);
      if (o.torch !== false) torch(s, side === 'e' ? p[1] : side === 'w' ? p[0] : p[0], base + 2.15, side === 's' ? p[3] : p[2]);
    }
  }
  if (!s.lite) at(s, 'wood', f(along - h - 0.4, along + h + 0.4, -0.05, deep * 0.3 + 0.06), top, top + 0.26, { tint: 0.7, solid: false, skip });
}
export function torch(s: Shape, x: number, y: number, z: number) {
  s.box('copper', x - 0.05, x + 0.05, y - 0.35, y - 0.05, z - 0.05, z + 0.05, { solid: false, tint: 0.7 }); s.mark('torch', x, y + 0.08, z);
}
/** A doorway that is shut: dark reveal and a plank leaf. */
export function shutDoor(s: Shape, side: Side, face: number, along: number, w: number, h: number, base: number, o: { leaf?: boolean; frame?: boolean } = {}) {
  if (s.lite) return;
  const f = onFace(side, face), skip = BACK[side];
  if (o.frame !== false) { at(s, 'plaster', f(along - w / 2 - 0.35, along - w / 2, 0, 0.16), base, base + h + 0.3, { skip, foot: base, solid: false }); at(s, 'plaster', f(along + w / 2, along + w / 2 + 0.35, 0, 0.16), base, base + h + 0.3, { skip, foot: base, solid: false }); }
  at(s, 'wood', f(along - w / 2 - 0.3, along + w / 2 + 0.3, 0, 0.18), base + h, base + h + 0.2, { skip, tint: 0.65, solid: false });
  if (o.leaf === false) { at(s, 'shadow_door', f(along - w / 2, along + w / 2, 0, 0.015), base + 0.02, base + h, { skip, solid: false, vary: 0 }); return; }
  const n = Math.max(3, Math.round(w / 0.24));
  for (let i = 0; i < n; i++) at(s, 'wood', f(along - w / 2 + (w * i) / n + 0.008, along - w / 2 + (w * (i + 1)) / n - 0.008, 0, 0.05 + 0.012 * (i % 2)), base + 0.03, base + h, { skip, tint: 0.75 + 0.2 * s.dice(), solid: false });
  for (const y of [0.45, h - 0.5]) at(s, 'wood', f(along - w / 2, along + w / 2, 0.05, 0.1), base + y, base + y + 0.14, { skip, tint: 0.6, solid: false });
}
/** Benches of brick with a worn mud seat. */
export function bench(s: Shape, x0: number, x1: number, z0: number, z1: number, y: number, h = 0.45, m: MaterialName = 'bakedbrick') { s.box(m, x0, x1, y - 0.1, y + h, z0, z1, { foot: y, solid: 'bench', top: 'plaster' }); }

/** A beehive oven of clay on a brick ring; the mouth on side `dir` (radians, local). */
export function oven(s: Shape, x: number, y: number, z: number, r: number, h: number, dir = 0) {
  const n = 12, m = 6, P = (i: number, j: number): P3 => { const a = (i / n) * Math.PI * 2, k = j / m, q = r * Math.cos((k * Math.PI) / 2 * 0.86); return [x + Math.cos(a) * q, y + 0.4 + (h - 0.4) * Math.sin((k * Math.PI) / 2 * 0.86), z + Math.sin(a) * q]; };
  s.post('bakedbrick', x, z, y - 0.2, y + 0.42, r + 0.18, { sides: n, foot: y, solid: 'oven' });
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) { const a = ((i + 0.5) / n) * Math.PI * 2, soot = Math.max(0, Math.cos(a - dir)) ** 4, t = (k: number): RGB => { const v = 1.02 - 0.72 * soot * (0.5 + 0.5 * k) - (k > 0.85 ? 0.5 : 0); return [v * 1.05, v * 0.92, v * 0.82]; }, lo = t(j / m), hi = t((j + 1) / m); s.quad('plaster', P(i + 1, j), P(i, j), P(i, j + 1), P(i + 1, j + 1), lo, lo, hi, hi); }
  if (s.lite) return;
  s.solids.push({ kind: 'cylinder', c: s.world(x, y + h / 2, z), half: h / 2, r: r * 0.86, part: 'oven', surface: 'mudbrick' });
  // The mouth, with the fire in it.
  const c = Math.cos(dir), k = Math.sin(dir), mw = Math.min(0.55, r * 0.36), mh = Math.min(1.1, h * 0.5), o = r * 0.99, q = (a: number, yy: number, d: number): P3 => [x + c * d + k * a, y + yy, z + k * d - c * a], dark: RGB = [1, 1, 1];
  s.quad('shadow_door', q(-mw, 0.42, o + 0.06), q(mw, 0.42, o + 0.06), q(mw * 0.7, 0.42 + mh, o * 0.93 + 0.06), q(-mw * 0.7, 0.42 + mh, o * 0.93 + 0.06), dark);
  s.quad('shadow_door', q(mw, 0.42, o + 0.06), q(-mw, 0.42, o + 0.06), q(-mw * 0.7, 0.42 + mh, o * 0.93 + 0.06), q(mw * 0.7, 0.42 + mh, o * 0.93 + 0.06), dark);
  s.mark('torch', x + c * (o + 0.15), y + 0.6, z + k * (o + 0.15));
}
/** A seated figure in a long robe, as cult statues sat: block throne, tiers of the robe, head. */
export function seated(s: Shape, x: number, y: number, z: number, h: number, side: Side, m: MaterialName, tint: number | RGB) {
  const f = (a0: number, a1: number, o0: number, o1: number): [number, number, number, number] => { const g = onFace(side, side === 'e' || side === 's' ? 0 : 0)(a0, a1, o0, o1); return [g[0] + x, g[1] + x, g[2] + z, g[3] + z]; }, u = h / 3.2, o = { tint, vary: 0.04 };
  at(s, m, f(-0.62 * u, 0.62 * u, -0.7 * u, 0.35 * u), y, y + 1.1 * u, { ...o, solid: 'statue' }); at(s, m, f(-0.62 * u, 0.62 * u, -0.7 * u, -0.45 * u), y + 1.1 * u, y + 1.8 * u, o);
  for (let i = 0; i < 4; i++) at(s, m, f((-0.5 + i * 0.015) * u, (0.5 - i * 0.015) * u, 0, (0.72 - i * 0.045) * u), y + i * 0.3 * u, y + (i + 1) * 0.3 * u, { ...o, solid: false });
  const c = f(0, 0, -0.08 * u, -0.08 * u); s.post(m, c[0], c[2], y + 1.1 * u, y + 2.25 * u, 0.44 * u, { ...o, r1: 0.36 * u, sides: 9, solid: false }); s.post(m, c[0], c[2], y + 2.25 * u, y + 2.4 * u, 0.17 * u, { ...o, solid: false });
  s.post(m, c[0], c[2], y + 2.4 * u, y + 2.85 * u, 0.24 * u, { ...o, r1: 0.27 * u, sides: 9, solid: false }); s.post(m, c[0], c[2], y + 2.85 * u, y + 3.15 * u, 0.33 * u, { ...o, r1: 0.16 * u, sides: 9, solid: false });
  for (const e of [-1, 1]) at(s, m, f(e > 0 ? 0.25 * u : -0.42 * u, e > 0 ? 0.42 * u : -0.25 * u, 0, 0.5 * u), y + 1.35 * u, y + 1.5 * u, { ...o, solid: false });
}
/** Big storage jars, rim to the shoulder set in a bench or standing. */
export function pithos(s: Shape, x: number, y: number, z: number, h: number) {
  if (s.lite) return; const t = 0.85 + 0.3 * s.dice(), r = h * 0.36, p = (a: number, b: number, r0: number, r1: number) => s.post('pottery', x, z, y + h * a, y + h * b, r0, { r1, sides: 9, solid: false, tint: t });
  p(0, 0.35, r * 0.5, r); p(0.35, 0.72, r, r * 0.92); p(0.72, 0.9, r * 0.92, r * 0.5); p(0.9, 1, r * 0.5, r * 0.6);
  s.quad('shadow_door', [x - r * 0.35, y + h + 0.005, z + r * 0.35], [x + r * 0.35, y + h + 0.005, z + r * 0.35], [x + r * 0.35, y + h + 0.005, z - r * 0.35], [x - r * 0.35, y + h + 0.005, z - r * 0.35], [1, 1, 1]);
  s.solids.push({ kind: 'cylinder', c: s.world(x, y + h / 2, z), half: h / 2, r: r * 0.9, part: 'jar', surface: 'stone' });
}
/** A heap of loose brick: a low cone of rubble with whole bricks on it. */
export function heap(s: Shape, x: number, y: number, z: number, r: number, h: number, m: MaterialName = 'mudbrick') {
  const n = 9, R = Array.from({ length: n }, () => r * (0.75 + 0.45 * s.dice())), H = Array.from({ length: n }, () => h * (0.35 + 0.3 * s.dice())), a = (i: number) => (i / n) * Math.PI * 2, b: P3[] = [], t: P3[] = [], top: P3 = [x + (s.dice() - 0.5) * r * 0.3, y + h, z + (s.dice() - 0.5) * r * 0.3], v: number[] = [], ix: number[] = [], k: RGB = [1, 1, 1], d: RGB = [0.78, 0.78, 0.78];
  for (let i = 0; i < n; i++) { b.push([x + Math.cos(a(i)) * R[i]!, y - 0.5, z + Math.sin(a(i)) * R[i]!]); t.push([x + Math.cos(a(i)) * R[i]! * 0.55, y + H[i]!, z + Math.sin(a(i)) * R[i]! * 0.55]); }
  for (let i = 0; i < n; i++) { const j = (i + 1) % n; s.quad('rubble', b[j]!, b[i]!, t[i]!, t[j]!, d, d, k, k); s.tri('rubble', top, t[j]!, t[i]!, k); ix.push(i, i + n, j, j, i + n, j + n, i + n, 2 * n, j + n); }
  if (s.lite) return;
  for (const q of [...b, ...t, top]) { const w = s.world(q[0], q[1], q[2]); v.push(w.x, w.y, w.z); }
  s.solids.push({ kind: 'mesh', v, i: ix, part: 'rubble', surface: 'mudbrick' });
  for (let i = 0; i < r * 9; i++) { const q = s.dice() * 6.28, e = Math.sqrt(s.dice()), px = x + Math.cos(q) * r * e * 1.15, pz = z + Math.sin(q) * r * e * 1.15, py = y + h * Math.max(0, 1 - e) * 0.85, w = 0.17, c = Math.cos(q * 3) * w, u = Math.sin(q * 3) * w, l = (s.dice() - 0.5) * 0.12; s.hexa(m, [[px - c - u * 0.6, py, pz - u + c * 0.6], [px + c - u * 0.6, py + l, pz + u + c * 0.6], [px + c + u * 0.6, py + l, pz + u - c * 0.6], [px - c + u * 0.6, py, pz - u - c * 0.6]].reverse() as unknown as P3[], [[px - c - u * 0.6, py + 0.1, pz - u + c * 0.6], [px + c - u * 0.6, py + 0.1 + l, pz + u + c * 0.6], [px + c + u * 0.6, py + 0.1 + l, pz + u - c * 0.6], [px - c + u * 0.6, py + 0.1, pz - u - c * 0.6]].reverse() as unknown as P3[], { solid: false, tint: 0.8 + 0.4 * s.dice() }); }
}
/** Bricks in a square stack, ready for a job that never went on. */
export function brickStack(s: Shape, x: number, z: number, y: number, hx: number, hz: number, h: number) {
  s.box('bakedbrick', x - hx, x + hx, y - 0.2, y + h, z - hz, z + hz, { foot: y, solid: 'bricks' });
  if (!s.lite) s.box('bakedbrick', x - hx, x + hx * 0.2, y + h, y + h + 0.32, z - hz, z + hz * 0.6, { solid: 'bricks', tint: 1.1 });
}

/** The building's frame turned so that its first door is on the local -z side. */
export interface Turned { frame: Frame; hx: number; hz: number; door: number; width: number; court?: { ox: number; oz: number; hx: number; hz: number } }
export function turned(b: Building): Turned {
  const d = b.doors[0]!, c = Math.cos(b.rot), s = Math.sin(b.rot), dx = d.x - b.x, dz = d.z - b.z, lx = dx * c - dz * s, lz = dx * s + dz * c, k = b.court;
  const onX = Math.abs(Math.abs(lx) - b.hx) < Math.abs(Math.abs(lz) - b.hz), w = d.width;
  if (!onX) return lz < 0 ? { frame: { x: b.x, z: b.z, rot: b.rot }, hx: b.hx, hz: b.hz, door: lx, width: w, ...(k ? { court: k } : {}) }
    : { frame: { x: b.x, z: b.z, rot: b.rot + Math.PI }, hx: b.hx, hz: b.hz, door: -lx, width: w, ...(k ? { court: { ...k, ox: -k.ox, oz: -k.oz } } : {}) };
  return lx < 0 ? { frame: { x: b.x, z: b.z, rot: b.rot + Math.PI / 2 }, hx: b.hz, hz: b.hx, door: -lz, width: w, ...(k ? { court: { ox: -k.oz, oz: k.ox, hx: k.hz, hz: k.hx } } : {}) }
    : { frame: { x: b.x, z: b.z, rot: b.rot - Math.PI / 2 }, hx: b.hz, hz: b.hx, door: lz, width: w, ...(k ? { court: { ox: k.oz, oz: -k.ox, hx: k.hz, hz: k.hx } } : {}) };
}
