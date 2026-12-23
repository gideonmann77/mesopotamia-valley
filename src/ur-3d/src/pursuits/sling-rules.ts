import type { Vec3 } from '../core/api';

/** The shepherd's sling: a clay bullet the size of a small egg, thrown on a slight arc. Pure. */
export const SLING = {
  /** Seconds of whirling to full force, and the least that throws at all. */
  full: 0.8, least: 0.18,
  slow: 15, fast: 40, better: 50,
  gravity: 9.81, drag: 0.004,
  /** How wide of the mark a hurried cast goes, radians. */
  wild: 0.05, steady: 0.004,
  life: 4, pouch: 20,
  headBand: 0.34, stun: 3,
} as const;

export interface Bullet { p: Vec3; v: Vec3; t: number }

export function castSpeed(whirl: number, better = false): number {
  const k = Math.min(1, Math.max(0, whirl / SLING.full));
  return SLING.slow + ((better ? SLING.better : SLING.fast) - SLING.slow) * k;
}
/** Error of the cast: less with a full whirl, more on the run. */
export function castError(whirl: number, speed: number, better = false): number {
  const k = Math.min(1, whirl / SLING.full);
  return (SLING.wild + (SLING.steady - SLING.wild) * k + Math.min(0.03, speed * 0.004)) * (better ? 0.5 : 1);
}
export function loose(from: Vec3, look: Vec3, whirl: number, moving: number, better: boolean, rand: () => number): Bullet {
  const v = castSpeed(whirl, better), e = castError(whirl, moving, better), a = rand() * Math.PI * 2, r = Math.sqrt(rand()) * e;
  const h = Math.hypot(look.x, look.z) || 1e-6, rx = -look.z / h, rz = look.x / h; // to his right
  const up = { x: -look.x * look.y / h, y: h, z: -look.z * look.y / h };
  const s = Math.cos(a) * r, u = Math.sin(a) * r + 0.03; // a hair upward: the arc
  const d = { x: look.x + rx * s + up.x * u, y: look.y + up.y * u, z: look.z + rz * s + up.z * u }, l = Math.hypot(d.x, d.y, d.z) || 1;
  return { p: { ...from }, v: { x: d.x / l * v, y: d.y / l * v, z: d.z / l * v }, t: 0 };
}
/** One step of flight. Returns where it was; the bullet moves on. */
export function fly(b: Bullet, dt: number): Vec3 {
  const was = { ...b.p }, s = Math.hypot(b.v.x, b.v.y, b.v.z), k = Math.max(0, 1 - SLING.drag * s * dt);
  b.v.x *= k; b.v.z *= k; b.v.y = b.v.y * k - SLING.gravity * dt;
  b.p.x += b.v.x * dt; b.p.y += b.v.y * dt; b.p.z += b.v.z * dt; b.t += dt;
  return was;
}
/** Nearest approach of a segment to a point: how near, and how far along (0..1). */
export function pass(a: Vec3, b: Vec3, c: Vec3): { d: number; t: number } {
  const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, l2 = x * x + y * y + z * z;
  const t = l2 < 1e-9 ? 0 : Math.min(1, Math.max(0, ((c.x - a.x) * x + (c.y - a.y) * y + (c.z - a.z) * z) / l2));
  return { d: Math.hypot(a.x + x * t - c.x, a.y + y * t - c.y, a.z + z * t - c.z), t };
}
/** Does a segment strike a person standing at `feet`, and is it the head? */
export function strikes(a: Vec3, b: Vec3, feet: Vec3, height = 1.7): { t: number; head: boolean } | null {
  // Nearest approach to the upright line of the body, looked for at a few heights.
  let best: { t: number; head: boolean } | null = null, bd = Infinity;
  for (let h = 0.2; h <= height; h += 0.15) {
    const q = pass(a, b, { x: feet.x, y: feet.y + h, z: feet.z }), head = h > height - SLING.headBand;
    if (q.d < (head ? 0.2 : 0.3) && q.d < bd) { bd = q.d; best = { t: q.t, head }; }
  }
  return best;
}
