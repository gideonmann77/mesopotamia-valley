import type { Vec2 } from '../../core/api';

/** Plane geometry for the plan generator. Pure; x east, z south. */

export type P = Vec2;
export const TAU = Math.PI * 2;
export const p = (x: number, z: number): P => ({ x, z });
export const pts = (a: readonly (readonly number[])[]): P[] => a.map(([x, z]) => ({ x: x!, z: z! }));
export const dist = (a: P, b: P) => len(a.x - b.x, a.z - b.z);
/** Math.hypot is many times slower. */
export const len = (x: number, z: number) => Math.sqrt(x * x + z * z);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);
export const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/** Signed area; positive when the ring runs clockwise as seen on the map (z down). */
export function area(poly: readonly P[]): number {
  let s = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) s += poly[j]!.x * poly[i]!.z - poly[i]!.x * poly[j]!.z;
  return s / 2;
}
export function centroid(poly: readonly P[]): P {
  let a = 0, x = 0, z = 0;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const c = poly[j]!.x * poly[i]!.z - poly[i]!.x * poly[j]!.z;
    a += c; x += (poly[j]!.x + poly[i]!.x) * c; z += (poly[j]!.z + poly[i]!.z) * c;
  }
  return Math.abs(a) < 1e-9 ? { ...poly[0]! } : { x: x / (3 * a), z: z / (3 * a) };
}
export function inside(poly: readonly P[], x: number, z: number): boolean {
  let c = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const a = poly[i]!, b = poly[j]!;
    if ((a.z > z) !== (b.z > z) && x < ((b.x - a.x) * (z - a.z)) / (b.z - a.z) + a.x) c = !c;
  }
  return c;
}
/** Parameter of the closest point of segment ab to (x, z), in [0, 1]. */
export function projT(a: P, b: P, x: number, z: number): number {
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
  return l2 < 1e-12 ? 0 : clamp(((x - a.x) * dx + (z - a.z) * dz) / l2, 0, 1);
}
export function segDist(a: P, b: P, x: number, z: number): number {
  const t = projT(a, b, x, z);
  return len(a.x + (b.x - a.x) * t - x, a.z + (b.z - a.z) * t - z);
}
export function lineDist(line: readonly P[], x: number, z: number, closed = false): number {
  let d = Infinity;
  for (let i = 0; i + 1 < line.length; i++) d = Math.min(d, segDist(line[i]!, line[i + 1]!, x, z));
  if (closed) d = Math.min(d, segDist(line[line.length - 1]!, line[0]!, x, z));
  return d;
}
/** Proper intersection parameters of ab and cd, or null. */
export function cross(a: P, b: P, c: P, d: P): { t: number; s: number } | null {
  const rx = b.x - a.x, rz = b.z - a.z, qx = d.x - c.x, qz = d.z - c.z;
  const den = rx * qz - rz * qx;
  if (Math.abs(den) < 1e-9) return null;
  const t = ((c.x - a.x) * qz - (c.z - a.z) * qx) / den;
  const s = ((c.x - a.x) * rz - (c.z - a.z) * rx) / den;
  return t >= 0 && t <= 1 && s >= 0 && s <= 1 ? { t, s } : null;
}

/** Offset every vertex along its mitre; +d is to the left of travel on the map (z down): outward for a clockwise ring. */
export function offsetLine(line: readonly P[], d: number | ((i: number) => number), closed = false): P[] {
  const n = line.length, out: P[] = [];
  for (let i = 0; i < n; i++) {
    const cur = line[i]!;
    const prev = i > 0 ? line[i - 1]! : closed ? line[n - 1]! : null;
    const next = i < n - 1 ? line[i + 1]! : closed ? line[0]! : null;
    const nrm = (a: P, b: P) => { const l = dist(a, b) || 1; return { x: (b.z - a.z) / l, z: -(b.x - a.x) / l }; };
    const n1 = prev ? nrm(prev, cur) : nrm(cur, next!);
    const n2 = next ? nrm(cur, next) : n1;
    let mx = n1.x + n2.x, mz = n1.z + n2.z;
    const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l;
    const k = 1 / Math.max(0.5, mx * n1.x + mz * n1.z);
    const dd = typeof d === 'number' ? d : d(i);
    out.push({ x: cur.x + mx * dd * k, z: cur.z + mz * dd * k });
  }
  return out;
}
/** A closed ribbon round an open line. */
export function ribbon(line: readonly P[], half: number | ((i: number) => number)): P[] {
  const h = typeof half === 'number' ? () => half : half;
  return [...offsetLine(line, h), ...offsetLine(line, (i) => -h(i)).reverse()];
}
/** Catmull-Rom through the points, `step` metres apart. */
export function curve(line: readonly P[], step: number): P[] {
  const out: P[] = [];
  for (let i = 0; i + 1 < line.length; i++) {
    const b = line[i]!, c = line[i + 1]!, a = line[i - 1] ?? b, d = line[i + 2] ?? c;
    const n = Math.max(1, Math.round(dist(b, c) / step));
    for (let k = 0; k < n; k++) {
      const t = k / n, t2 = t * t, t3 = t2 * t;
      const f = (p0: number, p1: number, p2: number, p3: number) =>
        0.5 * (2 * p1 + (p2 - p0) * t + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 + (3 * p1 - p0 - 3 * p2 + p3) * t3);
      out.push({ x: f(a.x, b.x, c.x, d.x), z: f(a.z, b.z, c.z, d.z) });
    }
  }
  out.push({ ...line[line.length - 1]! });
  return out;
}

// ── oriented rectangles ──

/** Matches Building: local +x runs along (cos rot, -sin rot), local +z along (sin rot, cos rot). */
export interface Rect { x: number; z: number; hx: number; hz: number; rot: number }
export const toWorld = (r: Rect, ox: number, oz: number): P => {
  const c = Math.cos(r.rot), s = Math.sin(r.rot);
  return { x: r.x + ox * c + oz * s, z: r.z - ox * s + oz * c };
};
export const toLocal = (r: Rect, x: number, z: number): P => {
  const c = Math.cos(r.rot), s = Math.sin(r.rot), dx = x - r.x, dz = z - r.z;
  return { x: dx * c - dz * s, z: dx * s + dz * c };
};
export const corners = (r: Rect): P[] => [
  toWorld(r, -r.hx, -r.hz), toWorld(r, r.hx, -r.hz), toWorld(r, r.hx, r.hz), toWorld(r, -r.hx, r.hz)];
/** Depth of overlap of two oriented rectangles (separating axes); ≤ 0 when apart. */
export function rectOverlap(a: Rect, b: Rect): number {
  const dx = b.x - a.x, dz = b.z - a.z;
  const ra = len(a.hx, a.hz) + len(b.hx, b.hz);
  if (dx * dx + dz * dz >= ra * ra) return -1;
  let min = Infinity;
  const ax = [[Math.cos(a.rot), -Math.sin(a.rot)], [Math.sin(a.rot), Math.cos(a.rot)]] as const;
  const bx = [[Math.cos(b.rot), -Math.sin(b.rot)], [Math.sin(b.rot), Math.cos(b.rot)]] as const;
  for (const [ux, uz] of [...ax, ...bx]) {
    const pa = a.hx * Math.abs(ax[0][0] * ux! + ax[0][1] * uz!) + a.hz * Math.abs(ax[1][0] * ux! + ax[1][1] * uz!);
    const pb = b.hx * Math.abs(bx[0][0] * ux! + bx[0][1] * uz!) + b.hz * Math.abs(bx[1][0] * ux! + bx[1][1] * uz!);
    min = Math.min(min, pa + pb - Math.abs(dx * ux! + dz * uz!));
    if (min <= 0) return min;
  }
  return min;
}
/** Distance from a rectangle to a segment (0 when they touch). */
export function rectSegDist(r: Rect, a: P, b: P): number {
  const la = toLocal(r, a.x, a.z), lb = toLocal(r, b.x, b.z);
  // Slab clip: does the segment enter the box?
  let t0 = 0, t1 = 1;
  const clip = (o: number, d: number, h: number) => {
    if (Math.abs(d) < 1e-12) return Math.abs(o) <= h;
    let u = (-h - o) / d, v = (h - o) / d; if (u > v) [u, v] = [v, u];
    t0 = Math.max(t0, u); t1 = Math.min(t1, v); return t0 <= t1;
  };
  if (clip(la.x, lb.x - la.x, r.hx) && clip(la.z, lb.z - la.z, r.hz)) return 0;
  const box = (q: P) => len(Math.max(0, Math.abs(q.x) - r.hx), Math.max(0, Math.abs(q.z) - r.hz));
  let d = Math.min(box(la), box(lb));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) d = Math.min(d, segDist(la, lb, sx * r.hx, sz * r.hz));
  return d;
}

/** Buckets of numbers by square cell. */
export class Hash {
  private m = new Map<number, number[]>();
  constructor(readonly cell: number) {}
  private key(ix: number, iz: number) { return (ix + 4096) * 8192 + (iz + 4096); }
  add(id: number, x0: number, z0: number, x1: number, z1: number) {
    const c = this.cell;
    for (let ix = Math.floor(x0 / c); ix <= Math.floor(x1 / c); ix++) for (let iz = Math.floor(z0 / c); iz <= Math.floor(z1 / c); iz++) {
      const k = this.key(ix, iz), l = this.m.get(k);
      if (l) l.push(id); else this.m.set(k, [id]);
    }
  }
  at(x: number, z: number): readonly number[] { return this.m.get(this.key(Math.floor(x / this.cell), Math.floor(z / this.cell))) ?? NONE; }
  /** Ids in every cell the box touches; may repeat. */
  query(x0: number, z0: number, x1: number, z1: number, fn: (id: number) => void) {
    const c = this.cell;
    for (let ix = Math.floor(x0 / c); ix <= Math.floor(x1 / c); ix++) for (let iz = Math.floor(z0 / c); iz <= Math.floor(z1 / c); iz++) {
      const l = this.m.get(this.key(ix, iz));
      if (l) for (const id of l) fn(id);
    }
  }
  addRect(id: number, r: Rect) {
    const c = Math.abs(Math.cos(r.rot)), s = Math.abs(Math.sin(r.rot));
    const ex = r.hx * c + r.hz * s, ez = r.hx * s + r.hz * c;
    this.add(id, r.x - ex, r.z - ez, r.x + ex, r.z + ez);
  }
  addSeg(id: number, a: P, b: P, pad = 0) {
    this.add(id, Math.min(a.x, b.x) - pad, Math.min(a.z, b.z) - pad, Math.max(a.x, b.x) + pad, Math.max(a.z, b.z) + pad);
  }
}
const NONE: readonly number[] = [];

/** Fast smooth noise in [0, 1] from a shuffled lattice. */
export function lattice(rand: () => number): (x: number, z: number) => number {
  const N = 128, v = new Float32Array(N * N);
  for (let i = 0; i < v.length; i++) v[i] = rand();
  return (x, z) => {
    const ix = Math.floor(x), iz = Math.floor(z);
    let fx = x - ix, fz = z - iz;
    fx = fx * fx * (3 - 2 * fx); fz = fz * fz * (3 - 2 * fz);
    const x0 = ix & 127, x1 = (ix + 1) & 127, z0 = (iz & 127) * N, z1 = ((iz + 1) & 127) * N;
    const a = v[z0 + x0]!, b = v[z0 + x1]!, c = v[z1 + x0]!, d = v[z1 + x1]!;
    return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
  };
}
