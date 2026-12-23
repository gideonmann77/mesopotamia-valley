import type { CityPlan } from '../core/api';
import { bench, FACING, heap, torch } from './details';
import { awning, bar, battlement, WALL } from './wall';
import { carve } from './carve';
import { Shape, type P3, type RGB } from './shape';
import { emblem } from './ziggurat';

/**
 * The ways through the wall (docs/v2/city.md §3). Every gate is written in a frame whose +x runs
 * along the wall and +z into the city; the origin is the middle of the passage.
 */
type Gate = CityPlan['wall']['gates'][number];
type Height = (x: number, z: number) => number;
export const GREAT = { half: 2.4, clear: 2, tower: 9, deep: 4.5, head: 4.6, top: 16.4 } as const;
export const POSTERN = { half: 1.25, thick: 1.15, head: 2.7 } as const;
const T: RGB = [1.04, 1, 0.94], Y = WALL.walk;

/** The bank held back on both sides of a passage by walls whose tops slope down with it. */
function linings(s: Shape, half: number, thick: number, z0: number, H: Height, cuts: number[]) {
  for (const e of [-1, 1]) for (const d of [-1, 1]) for (let i = 0; i + 1 < cuts.length; i++) {
    const za = d * (z0 + cuts[i]!), zb = d * (z0 + cuts[i + 1]!), top = (z: number) => Math.max(H(e * (half + thick + 0.7), z) + 0.35, H(e * half, z) + 0.75), low = Math.min(H(e * half, za), H(e * half, zb)), [p, q] = za < zb ? [za, zb] : [zb, za], [x0, x1] = e > 0 ? [half, half + thick] : [-half - thick, -half];
    s.hexa('bakedbrick', [[x0, low - 1, p], [x1, low - 1, p], [x1, low - 1, q], [x0, low - 1, q]], [[x0, top(p), p], [x1, top(p), p], [x1, top(q), q], [x0, top(q), q]], { foot: low, solid: 'wall' });
    if (i + 2 === cuts.length && !s.lite) s.box('bakedbrick', x0 - 0.12, x1 + 0.12, low - 1, top(zb) + 0.45, Math.min(zb, zb + d * 0.8), Math.max(zb, zb + d * 0.8), { foot: low });
  }
}
function leaf(s: Shape, x0: number, x1: number, y0: number, y1: number, z: number, alongX: boolean, solid: string | false) {
  const n = 7; for (let i = 0; i < n; i++) { const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n, d = 0.07 + 0.015 * (i % 2); if (alongX) s.box('wood', a, b, y0, y1, z - d, z + d, { solid: false, tint: 0.7 + 0.25 * s.dice() }); else s.box('wood', z - d, z + d, y0, y1, a, b, { solid: false, tint: 0.7 + 0.25 * s.dice() }); }
  for (const y of [y0 + 0.5, (y0 + y1) / 2, y1 - 0.6]) if (alongX) s.box('copper', x0, x1, y, y + 0.12, z - 0.1, z + 0.1, { solid: false, tint: 0.65 }); else s.box('copper', z - 0.1, z + 0.1, y, y + 0.12, x0, x1, { solid: false, tint: 0.65 });
  if (solid) { if (alongX) s.block(x0, x1, y0, y1, z - 0.12, z + 0.12, solid, 'wood'); else s.block(z - 0.12, z + 0.12, y0, y1, x0, x1, solid, 'wood'); }
}
/** A gate's leaves, open against the jambs or shut across the way. */
export interface Doors { open: Shape; shut: Shape; x: number; z: number }

export function greatGate(g: Gate, heightAt: Height, lite: boolean): { shape: Shape; doors: Doors | null } {
  const s = new Shape('great gate', g, lite), H: Height = (x, z) => { const w = s.world(x, 0, z); return heightAt(w.x, w.z); };
  const { half, clear, tower, deep, head, top } = GREAT, y = H(0, 0), roof = y + head, x1 = half + tower;
  for (const e of [-1, 1]) {
    const X = (a: number, b: number): [number, number] => (e > 0 ? [a, b] : [-b, -a]), [a, b] = X(half, x1), i = 0.35, q = -0.5;
    // Baked brick at the foot, mudbrick above, plastered; the body leans in a little.
    s.box('bakedbrick', a, b, q, 4.4, -deep - i, deep + 0.1, { foot: 1.4 });
    s.hexa('plaster', [[a, 4.4, -deep - i], [b, 4.4, -deep - i], [b, 4.4, deep + 0.1], [a, 4.4, deep + 0.1]], [[a, Y, -deep], [b, Y, -deep], [b, Y, deep], [a, Y, deep]], { tint: T, top: 'roof' });
    // The guardroom on top, the wall-walk running through it.
    carve(s, { x0: a, x1: b, z0: -deep, z1: deep, bottom: Y - 0.1, base: Y, roof: top, tint: T, parapet: 0, buttress: { pitch: 2.9, w: 1.1, d: 0.22 }, rooms: [{ x0: a + 0.9, x1: b - 0.9, z0: -deep + 0.9, z1: deep - 0.9, floor: Y + 0.02, ground: 'roof' }],
      doors: [{ x0: a, x1: a + 0.9, z0: -0.8, z1: 0.8, top: Y + 2.4, floor: Y + 0.02 }, { x0: b - 0.9, x1: b, z0: -0.8, z1: 0.8, top: Y + 2.4, floor: Y + 0.02 }, { x0: (a + b) / 2 - 0.35, x1: (a + b) / 2 + 0.35, z0: -deep, z1: -deep + 0.9, top: Y + 2.2, floor: Y + 1.1 }] });
    battlement(s, a, b, -deep, deep, top, '', lite);
    if (lite) continue;
    for (const f of [0.18, 0.5, 0.82]) { const x = a + (b - a) * f; s.hexa('plaster', [[x - 0.75, 4.4, -deep - i - 0.28], [x + 0.75, 4.4, -deep - i - 0.28], [x + 0.75, 4.4, -deep], [x - 0.75, 4.4, -deep]], [[x - 0.75, Y - 0.4, -deep - 0.28], [x + 0.75, Y - 0.4, -deep - 0.28], [x + 0.75, Y - 0.4, -deep], [x - 0.75, Y - 0.4, -deep]], { tint: T, skip: 's' }); s.box('plaster', x - 0.75, x + 0.75, 4.4, Y - 0.4, deep + 0.1, deep + 0.32, { tint: T, skip: 'n' }); }
    // Jambs that narrow the way to four metres, where the leaves hang.
    for (const z of [-3.4, 3.4]) { const [p, r] = X(clear, half); s.box('bakedbrick', p, r, q, roof, z - 0.45, z + 0.45, { foot: y }); }
    torch(s, e * (half + 0.9), y + 2.6, -deep - i - 0.6); torch(s, e * (half + 0.9), y + 2.8, deep + 0.75); s.mark('lamp', e * (half - 0.15), y + 2.4, 0);
    // The watch sits in the shade of the passage.
    const [p, r] = X(half - 0.42, half); bench(s, p, r, -2.7, 0.7, y); s.mark('seat', e * (half - 0.25), y, -1.6, { rot: e > 0 ? Math.PI : 0, what: 'watch' });
    s.mark('gate_post', e * 1.75, H(e * 1.75, -deep - 1.4), -deep - 1.4, { rot: FACING.n, what: 'watch' }); s.mark('gate_post', e * 1.75, H(e * 1.75, deep + 1.5), deep + 1.5, { rot: FACING.s, what: 'watch' });
    s.mark('fire', e * (half + 6.5), top, 0, { what: 'watch' }); s.mark('stand', e * (half + 4.5), Y, 0, { what: 'guard' });
    // Up through the roof by a ladder.
    ladder(s, e * (half + tower - 2.4), deep, top); s.post('wood', e * (half + 1), -deep + 1, top, top + 3.6, 0.06); s.box('cloth', e * (half + 1) + 0.05, e * (half + 1) + 1.3, top + 2.4, top + 3.5, -deep + 0.98, -deep + 1.02, { solid: false, tint: [0.72, 0.26, 0.2], skip: 'B' });
  }
  // The chamber over the way.
  s.box('plaster', -half, half, roof, Y, -deep + 0.8, deep - 0.8, { tint: T, skip: 'ewB', top: 'roof' });
  if (!lite) {
    s.box('wood', -half, half, roof - 0.28, roof, -deep + 0.7, deep - 0.7, { solid: false, tint: 0.65, skip: 'ewB' });
    for (const z of [-1, 1]) { const f = z > 0 ? deep - 0.8 : -deep + 0.8 - 0.25; s.box('plaster', -half, -half + 0.7, roof, Y - 0.5, f, f + 0.25, { tint: T, solid: false }); s.box('plaster', half - 0.7, half, roof, Y - 0.5, f, f + 0.25, { tint: T, solid: false }); s.box('plaster', -half, half, Y - 1.1, Y - 0.5, f, f + 0.25, { tint: T, solid: false }); }
    crescent(s, 0, (roof + Y) / 2 - 0.1, -deep + 0.72, 0.95);
  }
  battlement(s, -half, half, -deep + 0.8, deep - 0.8, Y, 'ew', lite);
  linings(s, half, 1.1, deep + 0.1, H, [0, 3.2, 6.4, 9.8]);
  if (lite) return { shape: s, doors: null };
  const open = new Shape('great gate open', g), shut = new Shape('great gate shut', g);
  for (const e of [-1, 1]) leaf(open, 1.05, 2.95, y - 0.05, roof - 0.35, e * (half - 0.12), false, 'door');
  leaf(shut, -clear, -0.02, y - 0.1, roof - 0.3, 3.1, true, false); leaf(shut, 0.02, clear, y - 0.1, roof - 0.3, 3.1, true, false); shut.box('wood', -clear, clear, y + 1.3, y + 1.55, 3.2, 3.42, { solid: false, tint: 0.55 }); shut.block(-half, half, y - 0.5, roof, 2.95, 3.25, 'gate', 'wood');
  const c = s.world(0, 0, 0); return { shape: s, doors: { open, shut, x: c.x, z: c.z } };
}
/** The moon's crescent in copper on a wall that faces -z. */
function crescent(s: Shape, x: number, y: number, z: number, r: number) {
  const n = 14, P = (k: number, o: number): P3 => { const a = Math.PI + (k / n) * Math.PI; return [x + Math.cos(a) * (r + o), y + Math.sin(a) * (r + o), z]; };
  for (let k = 0; k < n; k++) { const w0 = 0.3 * Math.sin((k / n) * Math.PI), w1 = 0.3 * Math.sin(((k + 1) / n) * Math.PI); s.quad('copper', P(k + 1, 0), P(k, 0), P(k, -w0 - 0.02), P(k + 1, -w1 - 0.02), [1.05, 1, 0.95]); }
}
/** A ladder on the outside of the guardroom, from the walk to its roof. */
function ladder(s: Shape, x: number, deep: number, top: number) {
  const z = deep + 0.32, y0 = Y - 0.02;
  // It stands on a bracketed ledge behind the tower.
  s.box('wood', x - 1.2, x + 1.2, y0 - 0.25, y0, deep - 0.05, deep + 1.5, { skip: 'B', solid: 'ledge' });
  for (const e of [-0.27, 0.27]) s.box('wood', x + e - 0.04, x + e + 0.04, y0, top + 1.3, z - 0.05, z + 0.05, { solid: false }); for (let k = 0; k < 14; k++) s.box('wood', x - 0.27, x + 0.27, y0 + 0.3 + k * 0.3, y0 + 0.35 + k * 0.3, z - 0.025, z + 0.025, { solid: false });
}

/** A harbour's mouth: two towers in the water and a timber walk high over the boats between them. */
export function waterGate(g: Gate, towers: { hx: number; hz: number }, heightAt: Height, lite: boolean): Shape {
  const s = new Shape(g.id, g, lite), H: Height = (x, z) => { const w = s.world(x, 0, z); return heightAt(w.x, w.z); }, half = g.width / 2, { hx, hz } = towers, low = -3.8;
  for (const e of [-1, 1]) {
    const [a, b] = e > 0 ? [half, half + 2 * hx] : [-half - 2 * hx, -half], i = 0.3;
    s.box('bakedbrick', a, b, low, 3.2, -hz - i, hz + i, { foot: -0.8 });
    s.hexa('plaster', [[a, 3.2, -hz - i], [b, 3.2, -hz - i], [b, 3.2, hz + i], [a, 3.2, hz + i]], [[a, Y, -hz], [b, Y, -hz], [b, Y, hz], [a, Y, hz]], { tint: T, top: 'roof' });
    battlement(s, a, b, -hz, hz, Y, '', lite, { gapE: [-1.15, 1.15], gapW: [-1.15, 1.15] });
    linings2(s, e * half, e, hz + i, H);
    if (lite) continue;
    for (const f of [0.28, 0.72]) { const x = a + (b - a) * f; for (const d of [-1, 1]) s.box('plaster', x - 0.6, x + 0.6, 3.2, Y - 0.6, d > 0 ? hz : -hz - i - 0.2, d > 0 ? hz + i + 0.2 : -hz, { tint: T }); }
    awning(s, (a + b) / 2, Y, -hz + 1.7, 1.6, 0.9); torch(s, e * (half + 0.4), 3, -hz - i - 0.35); torch(s, e * (half + 0.4), 3, hz + i + 0.35); emblem(s, (a + b) / 2, Y, hz - 1, 4); s.mark('stand', (a + b) / 2, Y, 0, { what: 'guard' });
    // Mooring rings' posts and a ledge at the water for a line.
    for (const z of [-2, 2]) s.post('wood', e * (half - 0.35), z, low, 0.4, 0.16);
  }
  highWalk(s, half, lite);
  return s;
}
/** Quay walls that run in from a water gate's towers and hold the cut bank. */
function linings2(s: Shape, x: number, e: number, z0: number, H: Height) {
  for (const d of [-1, 1]) for (const [a, b] of [[0, 3.4], [3.4, 6.8], [6.8, 10.2]] as const) {
    const top = (z: number) => Math.max(0.7, Math.min(7.6, H(x + e * 2.2, z) + 0.3)), [p, q] = d > 0 ? [z0 + a, z0 + b] : [-z0 - b, -z0 - a], [x0, x1] = e > 0 ? [x, x + 1.5] : [x - 1.5, x];
    s.hexa('bakedbrick', [[x0, -3.8, p], [x1, -3.8, p], [x1, -3.8, q], [x0, -3.8, q]], [[x0, top(p), p], [x1, top(p), p], [x1, top(q), q], [x0, top(q), q]], { foot: -0.8, solid: 'wall' });
  }
}
/** The timber bridge that carries the wall-walk over an opening, high enough for any mast. */
function highWalk(s: Shape, half: number, lite: boolean) {
  const w = 0.95, y = Y; s.block(-half - 0.3, half + 0.3, y - 0.25, y, -w, w, 'bridge', 'wood');
  if (lite) { s.box('wood', -half, half, y - 0.3, y, -w, w, { solid: false }); return; }
  const n = Math.round((half * 2) / 0.36); for (let i = 0; i < n; i++) { const x = -half + ((i + 0.5) / n) * half * 2; s.box('wood', x - 0.16, x + 0.16, y - 0.07, y, -w - 0.06 * s.dice(), w + 0.06 * s.dice(), { solid: false, vary: 0.16, skip: 'B' }); }
  for (const e of [-1, 1]) {
    s.box('wood', -half - 0.4, half + 0.4, y - 0.42, y - 0.07, e * (w - 0.2) - 0.13, e * (w - 0.2) + 0.13, { solid: false, tint: 0.75, skip: 'B' }); s.box('wood', -half, half, y + 0.95, y + 1.05, e * w - 0.05, e * w + 0.05, { solid: 'rail' });
    const m = Math.max(2, Math.round(half / 1.1)); for (let i = 0; i <= m; i++) { const x = -half + 0.1 + ((half * 2 - 0.2) * i) / m; s.box('wood', x - 0.05, x + 0.05, y - 0.3, y + 1, e * w - 0.05, e * w + 0.05, { solid: false }); }
    // Struts from the towers.
    for (const d of [-1, 1]) bar(s, 'x', d * half, d * half * 0.45, y - 3.2, y - 0.42, e * (w - 0.2) - 0.11, e * (w - 0.2) + 0.11, 0.22, { solid: false, tint: 0.7 });
  }
}
/** The canal's way out: brick piers in the bank and the walk over the water. */
export function canalMouth(g: Gate, heightAt: Height, lite: boolean): Shape {
  const s = new Shape(g.id, g, lite), H: Height = (x, z) => { const w = s.world(x, 0, z); return heightAt(w.x, w.z); }, half = 5.4;
  for (const e of [-1, 1]) { const [a, b] = e > 0 ? [half, 8.4] : [-8.4, -half]; s.box('bakedbrick', a, b, -3.6, 4, -2.5, 2.5, { foot: -0.8 }); s.box('plaster', a, b, 4, Y, -2.2, 2.2, { tint: T, top: 'roof' }); battlement(s, a, b, -2.2, 2.2, Y, 'ew', lite); linings2(s, e * (half + 0.4), e, 2.5, H); if (!lite) torch(s, e * (half + 0.5), 2.6, 2.9); }
  highWalk(s, half, lite);
  return s;
}

/** A door in the foot of the wall for people without carts. */
export function postern(g: Gate, heightAt: Height, lite: boolean): { shape: Shape; doors: Doors | null } {
  const s = new Shape(g.id, g, lite), H: Height = (x, z) => { const w = s.world(x, 0, z); return heightAt(w.x, w.z); }, { half, thick, head } = POSTERN, y = H(0, 0), roof = y + head, deep = 2.6;
  for (const e of [-1, 1]) { const [a, b] = e > 0 ? [half, half + thick + 0.5] : [-half - thick - 0.5, -half]; s.box('bakedbrick', a, b, -0.6, 7.8, -deep, deep, { foot: y }); if (!lite) torch(s, e * (half + 0.5), y + 2.2, deep + 0.35); }
  s.box('bakedbrick', -half, half, roof, 7.8, -deep, deep, { skip: 'ewB' }); s.box('plaster', -half - thick - 0.5, half + thick + 0.5, 7.8, Y, -1.95, 1.8, { tint: T, top: 'roof', skip: 'ew' }); battlement(s, -half - thick - 0.5, half + thick + 0.5, -1.95, 1.8, Y, 'ews', lite); s.box('wood', -half - 0.1, half + 0.1, roof - 0.2, roof, -deep - 0.04, deep + 0.04, { solid: false, tint: 0.6, skip: 'B' });
  linings(s, half, 0.9, deep, H, [0, 3.4, 6.8, 10.6]);
  if (lite) return { shape: s, doors: null };
  s.mark('gate_post', 0.8, H(0.8, deep + 1.6), deep + 1.6, { rot: FACING.s, what: 'watch' });
  const open = new Shape(g.id + ' open', g), shut = new Shape(g.id + ' shut', g); leaf(open, 0.2, 1.7, y - 0.05, roof - 0.22, half - 0.09, false, 'door'); leaf(shut, -half, half, y - 0.1, roof - 0.2, 1.8, true, 'gate');
  const c = s.world(0, 0, 0); return { shape: s, doors: { open, shut, x: c.x, z: c.z } };
}

/** The old bridge on the south: two gutted blocks in the wall and a broken pier out in the water, a landing for those who would rather not be counted. */
export function southBridge(g: Gate, tower: { hx: number; hz: number }, heightAt: Height, lite: boolean): Shape {
  const s = new Shape('south bridge', g, lite), H: Height = (x, z) => { const w = s.world(x, 0, z); return heightAt(w.x, w.z); }, half = 2.4, W = 2 * tower.hx, D = tower.hz;
  const block = (x0: number, x1: number, z0: number, z1: number, tops: number[][], low: number, foot: number) => tops.forEach((row, j) => row.forEach((h, i) => { const a = x0 + ((x1 - x0) * i) / row.length, b = x0 + ((x1 - x0) * (i + 1)) / row.length, c = z0 + ((z1 - z0) * j) / tops.length, d = z0 + ((z1 - z0) * (j + 1)) / tops.length; s.box((i + j) % 3 ? 'mudbrick' : 'bakedbrick', a, b, low, h, c, d, { foot, vary: 0.08, solid: 'ruin' }); if (!lite && h > 3) for (let k = 0; k < 3; k++) { const x = a + s.dice() * (b - a - 0.7), z = c + s.dice() * (d - c - 0.7); s.box('mudbrick', x, x + 0.6, h, h + 0.12 + 0.3 * s.dice(), z, z + 0.6, { solid: false, vary: 0.14 }); } if (!lite && s.dice() > 0.5) s.tuft((a + b) / 2, h, (c + d) / 2, 0.45); }));
  block(half, half + W, -D, D, [[5.2, 6.4, 7.4], [7, 9.4, 11.2], [8.6, 10.6, 12.4], [6.6, 8.6, 10.2]], -0.6, 1.6); block(-half - W, -half, -D, D, [[6.6, 5, 3.6], [10.4, 8.4, 6], [12.6, 11, 8.8], [9.6, 7.4, 5.4]], -0.6, 1.6);
  heap(s, 5, H(5, -D - 1.6), -D - 1.6, 2.6, 1.3, 'bakedbrick'); heap(s, -5.4, H(-5.4, D + 1.4), D + 1.4, 2.2, 1.1); linings(s, half, 1, D, H, [0, 3, 6]);
  // The pier in the moat (its far half gone, so that boats go by) and planks to it.
  const wz = -33.5, low = -3.8; block(-8, 8, wz - 8.5, wz, [[0.2, 0.5, 1.5, 0.4], [0.9, 1.4, 1.5, 3.4], [1.4, 1.4, 1.4, 4.6]], low, -0.8);
  s.stairs('bakedbrick', 'x', -8, -11.4, 0.9, -1.5, wz - 5.6, wz - 3.8, { steps: 16, bottom: low });
  { const z1 = -26, y1 = Math.max(0.55, H(0, z1) + 0.05); bar(s, 'z', wz + 0.05, z1, 1.42, y1, -0.8, 0.8, 0.12, { solid: 'bridge' }); }
  if (lite) return s;
  for (const x of [-7, 0, 6]) s.post('wood', x, wz - 8.9, low, 1.3, 0.17); s.mark('mooring', -2, -0.8, wz - 11, { what: 'reed_boat', rot: 0 }); s.mark('stand', -3, 1.45, wz - 2, { what: 'smuggler' }); s.mark('prop_cluster', 3, 1.45, wz - 1.6, { what: 'jars' });
  return s;
}
