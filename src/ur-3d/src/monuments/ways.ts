import type { CityPlan, StreetEdge, Vec2 } from '../core/api';
import { torch } from './details';
import { Shape, type Frame, type RGB } from './shape';
import { emblem } from './ziggurat';

/** The terrace's retaining walls and the baked-brick processional ways. */
type Height = (x: number, z: number) => number;

/** The edge of the ziggurat's terrace in its own frame (x south-east, -z north-east), as the ground is shaped. */
export const TERRACE = { x0: -63.5, x1: 86.5, z0: -72.4, z1: 39.6, y: 10, out: 1.7, stairs: { nanna: { x: 4, half: 3.3, from: -74.6, to: -62.2 }, east: { z: -60, half: 3.5, from: 88.4, to: 75.9 } } } as const;

export function terrace(frame: Frame, lite: boolean): Shape {
  const s = new Shape('terrace', frame, lite), { x0, x1, z0, z1, y, out: o, stairs: q } = TERRACE, low = 6.4, foot = 8, t = 2, T: RGB = [0.98, 0.96, 0.94];
  const wall = (a0: number, a1: number, face: number, side: 'n' | 's' | 'e' | 'w') => {
    const L = a1 - a0, n = lite ? 1 : Math.max(1, Math.round(L / 9)), alongX = side === 'n' || side === 's', out = side === 'n' || side === 'w' ? -1 : 1;
    const put = (m: 'bakedbrick' | 'plaster', a: number, b: number, d0: number, d1: number, ya: number, yb: number, op: object, lean = 0) => {
      const p = face + out * d0, r = face + out * d1, [u, v] = p < r ? [p, r] : [r, p], hi = out > 0 ? [0, -lean] : [lean, 0];
      const c = (yy: number, k: number): [number, number, number][] => { const u1 = u + hi[0]! * k, v1 = v + hi[1]! * k; return alongX ? [[a, yy, u1], [b, yy, u1], [b, yy, v1], [a, yy, v1]] : [[u1, yy, a], [v1, yy, a], [v1, yy, b], [u1, yy, b]]; };
      s.hexa(m, c(ya, 0), c(yb, 1), op);
    };
    for (let i = 0; i < n; i++) {
      const a = a0 + (L * i) / n, b = a0 + (L * (i + 1)) / n; put('bakedbrick', a, b, -t, 0, low, y + 0.03, { tint: T, foot, vary: 0.05, solid: 'terrace' }, 0.25);
      const worn = !lite && s.dice() > 0.88; put('bakedbrick', a, b, -0.8, -0.25, y, y + (worn ? 0.35 : 0.95), { tint: 0.95, solid: 'parapet', vary: 0.05 });
      if (!lite) { const m = (a + b) / 2; put('bakedbrick', m - 1.2, m + 1.2, -0.2, 0.35, low, y - 0.15, { tint: T, foot, solid: 'wall' }, 0.25); if (s.dice() > 0.5) { const w = alongX ? [m + 2.6, y + 0.02, face + out * 0.1] : [face + out * 0.1, y + 0.02, m + 2.6]; s.tuft(w[0]!, foot + 0.05, w[2]!, 0.4); } }
    }
  };
  const X0 = x0 - o, X1 = x1 + o, Z0 = z0 - o, Z1 = z1 + o, a = q.nanna, e = q.east;
  wall(X0, a.x - a.half, Z0, 'n'); wall(a.x + a.half, X1, Z0, 'n'); wall(X0, X1, Z1, 's'); wall(Z0 + t, Z1 - t, X0, 'w'); wall(Z0 + t, e.z - e.half, X1, 'e'); wall(e.z + e.half, Z1 - t, X1, 'e');
  // The two ways up, broad and easy, between cheek walls and piers.
  s.stairs('bakedbrick', 'z', a.from, a.to, foot - 0.1, y + 0.02, a.x - a.half, a.x + a.half, { steps: 13, bottom: low, skip: '01end' }); s.stairs('bakedbrick', 'x', e.from, e.to, foot - 0.1, y + 0.02, e.z - e.half, e.z + e.half, { steps: 13, bottom: low, skip: '01end' });
  for (const k of [-1, 1]) {
    const x = a.x + k * (a.half + 0.65), z = e.z + k * (e.half + 1); s.box('bakedbrick', x - 0.66, x + 0.66, low, y + 0.95, Z0 - 0.6, -70, { foot, solid: 'wall' }); s.box('bakedbrick', X1 - 2.6, X1 + 0.7, low, y + 3.4, z - 1, z + 1, { foot, tint: T }); s.box('plaster', X1 - 2.4, X1 + 0.5, y + 3.4, y + 3.9, z - 0.8, z + 0.8, { solid: false }); s.box('bakedbrick', X1 - 12.6, X1 - 2.6, low, y + 0.8, z - (k > 0 ? 1 : -0.4), z + (k > 0 ? -0.4 : 1), { solid: 'parapet' });
    if (!lite) { torch(s, X1 + 1, foot + 2.4, z - k * 0.6); emblem(s, X1 - 4.4, y, z + k * 1.9, 3.8); s.mark('gate_post', X1 + 2, foot, z - k * 1.5, { rot: 0, what: 'doorkeeper' }); }
  }
  return s;
}

/** Cut a convex polygon by the half-plane where f >= 0. */
function clip(poly: Vec2[], f: (p: Vec2) => number): Vec2[] {
  const out: Vec2[] = []; poly.forEach((a, i) => { const b = poly[(i + 1) % poly.length]!, p = f(a), q = f(b); if (p >= 0) out.push(a); if (p >= 0 !== q >= 0) { const t = p / (p - q); out.push({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t }); } }); return out;
}
/**
 * Brick laid on the ground as it lies: the ground's own triangles (2 m squares split from (0,1)
 * to (1,0)) cut to the way and raised a hand's breadth, so it neither floats nor sinks.
 */
export function paving(plan: CityPlan, heightAt: Height, ok: (e: StreetEdge, m: Vec2) => boolean): Shape {
  const s = new Shape('paving'), k: RGB = [0.92, 0.9, 0.88];
  for (const e of plan.edges) {
    const a = plan.nodes[e.a]!, b = plan.nodes[e.b]!; if (!ok(e, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 })) continue;
    const L = Math.hypot(b.x - a.x, b.z - a.z), ux = (b.x - a.x) / L, uz = (b.z - a.z) / L, w = e.width / 2 - 0.3, along = (p: Vec2) => (p.x - a.x) * ux + (p.z - a.z) * uz, off = (p: Vec2) => (p.x - a.x) * uz - (p.z - a.z) * ux;
    const R = w + 0.5, x0 = Math.floor((Math.min(a.x, b.x) - R) / 2) * 2, x1 = Math.max(a.x, b.x) + R, z0 = Math.floor((Math.min(a.z, b.z) - R) / 2) * 2, z1 = Math.max(a.z, b.z) + R;
    for (let z = z0; z < z1; z += 2) for (let x = x0; x < x1; x += 2) {
      const c = { x: x + 1, z: z + 1 }; if (Math.abs(off(c)) > w + 1.5 || along(c) < -2 || along(c) > L + 2) continue;
      for (const t of [[{ x, z }, { x, z: z + 2 }, { x: x + 2, z }], [{ x: x + 2, z }, { x, z: z + 2 }, { x: x + 2, z: z + 2 }]]) {
        let p: Vec2[] = t; for (const f of [(q: Vec2) => w - off(q), (q: Vec2) => w + off(q), (q: Vec2) => along(q) + w * 0.4, (q: Vec2) => L + w * 0.4 - along(q)]) p = clip(p, f);
        for (let i = 1; i + 1 < p.length; i++) s.tri('bakedbrick', ...([p[0]!, p[i]!, p[i + 1]!].map((q) => [q.x, heightAt(q.x, q.z) + 0.045, q.z] as [number, number, number]) as [[number, number, number], [number, number, number], [number, number, number]]), k);
      }
    }
  }
  return s;
}
