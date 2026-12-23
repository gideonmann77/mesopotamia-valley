import type { Vec2, Vec3 } from '../core/api';

/** A line walked, poled or driven along, by the metre. */
export interface Along extends Vec3 { yaw: number }

export class Trail {
  readonly pts: Vec3[];
  private readonly cum: Float32Array;
  readonly length: number;
  constructor(pts: readonly Vec3[]) {
    const out: Vec3[] = [];
    for (const p of pts) { const l = out[out.length - 1]; if (!l || Math.hypot(p.x - l.x, p.z - l.z) > 0.02) out.push({ x: p.x, y: p.y, z: p.z }); }
    if (out.length === 1) out.push({ x: out[0]!.x + 0.05, y: out[0]!.y, z: out[0]!.z });
    this.pts = out; this.cum = new Float32Array(out.length);
    for (let i = 1; i < out.length; i++) this.cum[i] = this.cum[i - 1]! + Math.hypot(out[i]!.x - out[i - 1]!.x, out[i]!.z - out[i - 1]!.z);
    this.length = this.cum[out.length - 1] ?? 0;
  }
  private seg(s: number): number {
    let lo = 0, hi = this.cum.length - 1;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (this.cum[m]! <= s) lo = m; else hi = m; }
    return lo;
  }
  /** The point `s` metres along; beyond the ends the line runs straight on. `side` metres to the right. */
  at(s: number, out: Along = { x: 0, y: 0, z: 0, yaw: 0 }, side = 0): Along {
    const i = this.seg(s), a = this.pts[i]!, b = this.pts[i + 1]!, L = this.cum[i + 1]! - this.cum[i]! || 1, t = (s - this.cum[i]!) / L, k = Math.max(0, Math.min(1, t));
    const ux = (b.x - a.x) / L, uz = (b.z - a.z) / L;
    out.x = a.x + (b.x - a.x) * t - uz * side; out.z = a.z + (b.z - a.z) * t + ux * side; out.y = a.y + (b.y - a.y) * k;
    out.yaw = Math.atan2(-ux, -uz);
    return out;
  }
  /** Direction smoothed over a body's length, so that a beast swings round a corner instead of snapping. */
  yaw(s: number, half: number): number {
    const a = this.at(s - half, TMP), ax = a.x, az = a.z, b = this.at(s + half, TMP);
    return Math.atan2(-(b.x - ax), -(b.z - az));
  }
  /** How far along the nearest point is, and how far off. `from`, `to` bound the search. */
  nearest(p: Vec2, from = 0, to = this.length): { s: number; d: number } {
    let best = { s: from, d: Infinity };
    for (let i = this.seg(from); i < this.pts.length - 1 && this.cum[i]! <= to; i++) {
      const a = this.pts[i]!, b = this.pts[i + 1]!, dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)), d = Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z);
      if (d < best.d) best = { s: this.cum[i]! + Math.sqrt(l2) * t, d };
    }
    return best;
  }
  reversed(): Trail { return new Trail([...this.pts].reverse()); }
}
const TMP: Along = { x: 0, y: 0, z: 0, yaw: 0 };

/**
 * A street path made fit for beasts in line: corners rounded where there is room, and a point
 * at least every 1.5 m with the height of the ground there.
 */
export function smoothWay(points: readonly Vec2[], city: { walkable(x: number, z: number): boolean; heightAt(x: number, z: number): number }, radius = 1.6): Vec3[] {
  const p = points.filter((q, i) => !i || Math.hypot(q.x - points[i - 1]!.x, q.z - points[i - 1]!.z) > 0.05), out: Vec2[] = [];
  p.forEach((b, i) => {
    const a = p[i - 1], c = p[i + 1];
    if (!a || !c) { out.push(b); return; }
    const la = Math.hypot(a.x - b.x, a.z - b.z), lc = Math.hypot(c.x - b.x, c.z - b.z);
    let turn: Vec2[] = [b];
    for (let r = Math.min(radius, la * 0.45, lc * 0.45); r > 0.25; r *= 0.6) {
      const s = { x: b.x + ((a.x - b.x) / la) * r, z: b.z + ((a.z - b.z) / la) * r }, e = { x: b.x + ((c.x - b.x) / lc) * r, z: b.z + ((c.z - b.z) / lc) * r };
      const q = [0, 0.25, 0.5, 0.75, 1].map((t) => ({ x: s.x * (1 - t) ** 2 + 2 * b.x * t * (1 - t) + e.x * t * t, z: s.z * (1 - t) ** 2 + 2 * b.z * t * (1 - t) + e.z * t * t }));
      if (q.every((v) => city.walkable(v.x, v.z))) { turn = q; break; }
    }
    out.push(...turn);
  });
  const fine: Vec3[] = [];
  out.forEach((q, i) => {
    const l = out[i - 1];
    if (l) { const d = Math.hypot(q.x - l.x, q.z - l.z), n = Math.floor(d / 1.5); for (let k = 1; k <= n; k++) { const t = k / (n + 1), x = l.x + (q.x - l.x) * t, z = l.z + (q.z - l.z) * t; fine.push({ x, y: city.heightAt(x, z), z }); } }
    fine.push({ x: q.x, y: city.heightAt(q.x, q.z), z: q.z });
  });
  return fine;
}
