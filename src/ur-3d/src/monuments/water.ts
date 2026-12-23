import type { BridgeInfo, QuayInfo, Vec2, WaterBody } from '../core/api';
import { Shape, type Frame, type P3 } from './shape';

/** Bridges, quays and the canal's brick banks (docs/v2/city.md §2, §3). */
type Height = (x: number, z: number) => number;
export const WATER = -0.8;

/** Local +x runs from a to b; the deck's top is where the plan says it is. */
export function bridge(b: BridgeInfo, heightAt: Height, lite: boolean): Shape {
  const L = Math.hypot(b.b.x - b.a.x, b.b.z - b.a.z), s = new Shape(`bridge ${b.id}`, { x: b.a.x, z: b.a.z, rot: -Math.atan2(b.b.z - b.a.z, b.b.x - b.a.x) }, lite);
  const w = b.width / 2, y = (x: number) => b.a.y + ((b.b.y - b.a.y) * x) / L, big = L > 20, H: Height = (x, z) => { const q = s.world(x, 0, z); return heightAt(q.x, q.z); };
  const slab = (x0: number, x1: number, z0: number, z1: number, top: number, thick: number, o: { solid?: string | false; tint?: number }) => {
    const c = (d: number): P3[] => [[x0, y(x0) + d, z0], [x1, y(x1) + d, z0], [x1, y(x1) + d, z1], [x0, y(x0) + d, z1]]; s.hexa('wood', c(top - thick), c(top), { solid: false, skip: 'B', ...o });
  };
  if (lite) { slab(0, L, -w, w, 0, 0.3, {}); return s; }
  s.hull([[-0.4, y(0) - 0.15, -w], [L + 0.4, y(L) - 0.15, -w], [L + 0.4, y(L) - 0.15, w], [-0.4, y(0) - 0.15, w]], [[-0.4, y(0), -w], [L + 0.4, y(L), -w], [L + 0.4, y(L), w], [-0.4, y(0), w]], 'bridge', 'wood');
  const n = Math.round((L + 0.6) / 0.4); for (let i = 0; i < n; i++) { const x = -0.3 + ((i + 0.5) / n) * (L + 0.6); slab(x - 0.185, x + 0.185, -w - 0.08 * s.dice(), w + 0.08 * s.dice(), 0, 0.09, { tint: 0.82 + 0.34 * s.dice() }); }
  for (const e of [-1, 1]) {
    slab(-0.4, L + 0.4, e * (w - 0.25) - 0.13, e * (w - 0.25) + 0.13, -0.02, 0.14, { tint: 0.72 });
    // Rails: a post every two metres, a pole along the top and one half way.
    const m = Math.max(2, Math.round(L / 2.2)), z = e * (w - 0.08); for (let i = 0; i <= m; i++) { const x = (L * i) / m, h = big ? 1.1 : 0.85; s.box('wood', x - 0.07, x + 0.07, y(x) - 0.3, y(x) + h, z - 0.07, z + 0.07, { solid: false, tint: 0.85, vary: 0.12 }); }
    const h = big ? 1.02 : 0.78; slab(0, L, z - 0.05, z + 0.05, h, 0.1, { solid: 'rail' }); slab(0, L, z - 0.035, z + 0.035, h * 0.55, 0.07, { solid: 'rail' });
    // Abutments of brick in the bank.
    for (const [x0, x1] of [[-1.3, 0.5], [L - 0.5, L + 1.3]] as const) { const g = Math.min(H(x0, z), H(x1, z)); s.box('bakedbrick', x0, x1, Math.min(g, WATER) - 1.2, y(x0) - 0.3, e > 0 ? w - 0.5 : -w - 0.45, e > 0 ? w + 0.45 : -w + 0.5, { foot: g }); }
  }
  // Piles: pairs with a cross-beam, leaving a clear way for boats in the middle.
  const k = Math.max(0, Math.round(L / (big ? 5.2 : 30))); for (let i = 1; i < k; i++) {
    const x = (L * i) / k; for (const z of [-w + 0.45, ...(big ? [0] : []), w - 0.45]) { const g = H2(H, x, z, y(x)); s.post('wood', x, z, g - 0.6, y(x) - 0.12, 0.17, { tint: 0.8, foot: g }); }
    s.box('wood', x - 0.13, x + 0.13, y(x) - 0.29, y(x) - 0.09, -w + 0.1, w - 0.1, { solid: false, tint: 0.7, skip: 'B' });
  }
  if (big) for (const x of [0.6, L - 0.6]) for (const e of [-1, 1]) { s.post('wood', x, e * (w + 0.12), y(x) - 1, y(x) + 2.7, 0.11); s.mark('torch', x, y(x) + 2.85, e * (w + 0.12)); }
  return s;
}
/** The bed under a bridge: heightAt gives the deck itself there. */
const H2 = (_: Height, _x: number, _z: number, deck: number) => Math.min(deck - 2, -2.8);

export interface QuayLeg { frame: Frame; L: number; tiers: { z0: number; z1: number; y: number }[]; steps: number[] }
/** A quay's straight legs: +x along it, +z inland; each with its tiers and its landing stairs about every thirty metres. */
export function quayLegs(q: QuayInfo, heightAt: Height): QuayLeg[] {
  const out: QuayLeg[] = [];
  for (let i = 0; i + 1 < q.line.length; i++) {
    let a: Vec2 = q.line[i]!, b: Vec2 = q.line[i + 1]!; if (q.landLeft) [a, b] = [b, a];
    const L = Math.hypot(b.x - a.x, b.z - a.z), dx = (b.x - a.x) / L, dz = (b.z - a.z) / L, back: number[] = [];
    for (let k = 1; k < 8; k++) back.push(heightAt(a.x + dx * L * (k / 8) - dz * 3.6, a.z + dz * L * (k / 8) + dx * 3.6)); back.sort((p, r) => p - r);
    const g = back[back.length >> 1]!, high = g > 1.5;
    // Where the bank stands high the quay climbs to it in low steps; where it lies low the quay is a kerb above it.
    const tiers = high ? [{ z0: 0, z1: 1.35, y: q.top }, { z0: 1.35, z1: 2.3, y: q.top + (g - q.top) * 0.5 }, { z0: 2.3, z1: 3.3, y: g + 0.04 }] : [{ z0: 0, z1: 2.5, y: Math.min(q.top, 0.8) }, { z0: 2.5, z1: 3.4, y: (Math.min(q.top, 0.8) + g) / 2 + 0.05 }];
    const steps: number[] = []; if (L > 12) { const n = Math.max(1, Math.round(L / 30)); for (let k = 0; k < n; k++) steps.push(((k + 0.5) / n) * L); }
    out.push({ frame: { x: a.x, z: a.z, rot: -Math.atan2(dz, dx) }, L, tiers, steps });
  }
  return out;
}
export const LANDING = { width: 1.7, foot: -2.8 } as const;
export function quay(name: string, leg: QuayLeg, sharp0: boolean, sharp1: boolean, lite: boolean): Shape {
  const s = new Shape(name, leg.frame, lite), x0 = sharp0 ? -3.2 : -0.5, x1 = leg.L + (sharp1 ? 3.2 : 0.5), n = lite ? 1 : Math.max(1, Math.round((x1 - x0) / 9)), low = -4;
  for (const [k, t] of leg.tiers.entries()) for (let i = 0; i < n; i++) {
    const a = x0 + ((x1 - x0) * i) / n, b = x0 + ((x1 - x0) * (i + 1)) / n, y = t.y - (lite ? 0 : 0.05 * s.dice()); s.box('bakedbrick', a, b, k ? t.y - 1.4 : low, y, t.z0, t.z1 + 0.02, { foot: k ? undefined : WATER, tint: k ? 0.95 : 1, vary: 0.05, solid: 'quay', skip: 'ew' });
    if (!lite && !k) { s.box('bitumen', a, b, y - 0.13, y + 0.012, -0.05, 0.34, { solid: false, skip: 'ew', vary: 0.2 }); s.box('bakedbrick', a, b, WATER - 0.2, WATER + 0.55, -0.025, 0, { tint: [0.5, 0.52, 0.42], solid: false, skip: 'ew' }); }
  }
  for (const e of [x0, x1]) s.box('bakedbrick', e - 0.02, e + 0.02, low, leg.tiers[0]!.y, 0.02, leg.tiers[0]!.z1, { solid: false, foot: WATER });
  const top = leg.tiers[0]!.y; for (const [i, x] of leg.steps.entries()) {
    const d = i % 2 ? -1 : 1, run = (top - LANDING.foot) / Math.tan((32 * Math.PI) / 180), a = x - (d * run) / 2, b = x + (d * run) / 2;
    s.stairs('bakedbrick', 'x', a, b, LANDING.foot, top, -LANDING.width, 0.05, { steps: Math.round((top - LANDING.foot) / 0.17), bottom: low, tint: 0.92 }); const [p, r] = d > 0 ? [b, b + 1.3] : [b - 1.3, b]; s.box('bakedbrick', p, r, low, top, -LANDING.width, 0.05, { solid: 'quay', foot: WATER });
    if (!lite) s.mark('stand', b + d * 0.6, top, 0.8, { what: 'landing', rot: Math.PI / 2 });
  }
  if (lite) return s;
  // Mooring posts, some leaning, ropes round them.
  for (let x = 4; x < leg.L - 2; x += 9 + 3 * s.dice()) { if (leg.steps.some((q) => Math.abs(q - x) < 3.6)) continue; s.post('wood', x, 0.62, top - 0.6, top + 0.85, 0.17, { tint: 0.85 }); s.post('rope', x, 0.62, top + 0.35, top + 0.55, 0.21, { solid: false, sides: 8 }); }
  return s;
}

/** Brick facing along the canal's edge beside the precinct. */
export function canalBank(w: WaterBody, z0: number, z1: number, lite: boolean): Shape {
  const s = new Shape('canal bank', { x: 0, z: 0, rot: 0 }, lite), o = w.outline; let A = 0; o.forEach((p, i) => { const q = o[(i + 1) % o.length]!; A += p.x * q.z - q.x * p.z; });
  o.forEach((p, i) => {
    let a = p, b = o[(i + 1) % o.length]!; const m = (a.z + b.z) / 2; if (m < z0 || m > z1) return;
    if (A > 0) [a, b] = [b, a]; // land on +z of the leg
    const L = Math.hypot(b.x - a.x, b.z - a.z); if (L < 0.5 || L > 60) return;
    s.at({ x: a.x, z: a.z, rot: -Math.atan2(b.z - a.z, b.x - a.x) }); s.box('bakedbrick', -0.15, L + 0.15, -2.8, 0.95, 0, 0.95, { foot: WATER, solid: 'quay', vary: 0.04, skip: 'ew' });
  });
  return s;
}
