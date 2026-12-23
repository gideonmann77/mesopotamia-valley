/** Plain skinned-mesh buffers and the few operations the dressmaker needs. No three.js here. */

/** What a vertex is made of. The shader looks up the person's own colour by this number. */
export const SLOT = {
  skin: 0, cloth: 1, trim: 2, hair: 3,
  /** Colour straight from the atlas (eyes). */
  raw: 4,
  /** Colour straight from the vertex: wood, clay, reed, copper, leather. */
  fixed: 5,
  /** Hanging threads: cloth colour, cut into strands. */
  fringe: 6,
  /** Second cloth (shawl over a wrap, veil, cloak). */
  cloth2: 7,
  /** Metal: as fixed, but it shines. */
  metal: 8,
  /** Plaited reed: as fixed, with the plait drawn in. */
  reed: 9,
} as const;
export type Slot = (typeof SLOT)[keyof typeof SLOT];

export interface Buf {
  p: number[]; n: number[];
  /** Atlas coordinates for skin, hair and raw; (across the folds, distance from the edge) in metres for cloth. */
  uv: number[];
  c: number[];
  s: number[];
  j: number[]; w: number[];
  i: number[];
}

export const emptyBuf = (): Buf => ({ p: [], n: [], uv: [], c: [], s: [], j: [], w: [], i: [] });
export const vertCount = (b: Buf) => b.p.length / 3;

export function merge(...bs: Buf[]): Buf {
  const o = emptyBuf();
  for (const b of bs) {
    const at = vertCount(o);
    for (const k of ['p', 'n', 'uv', 'c', 's', 'j', 'w'] as const) { const d = o[k], s = b[k]; for (let i = 0; i < s.length; i++) d.push(s[i]); }
    for (let i = 0; i < b.i.length; i++) o.i.push(b.i[i] + at);
  }
  return o;
}

export type V3 = [number, number, number];
export type Weights = [number, number][];

export function addVert(b: Buf, p: V3, n: V3, u: number, v: number, slot: number, w: Weights, c: V3 = [1, 1, 1]): number {
  b.p.push(...p); b.n.push(...n); b.uv.push(u, v); b.c.push(...c); b.s.push(slot);
  // At most four joints, weights adding to one.
  const m = new Map<number, number>();
  for (const [j, x] of w) if (x > 1e-4) m.set(j, (m.get(j) ?? 0) + x);
  const e = [...m].sort((a, d) => d[1] - a[1]).slice(0, 4);
  if (!e.length) e.push([w[0]?.[0] ?? 0, 1]);
  const s = e.reduce((a, x) => a + x[1], 0);
  for (let k = 0; k < 4; k++) { b.j.push(e[k]?.[0] ?? 0); b.w.push((e[k]?.[1] ?? 0) / s); }
  return vertCount(b) - 1;
}

/** Vertices at the same place share a number (the source splits them along texture seams). */
export function weld(p: number[]): { id: Uint32Array; count: number } {
  const m = new Map<string, number>(), id = new Uint32Array(p.length / 3);
  for (let i = 0; i < id.length; i++) {
    const k = `${Math.round(p[i * 3] * 5e3)},${Math.round(p[i * 3 + 1] * 5e3)},${Math.round(p[i * 3 + 2] * 5e3)}`;
    let v = m.get(k);
    if (v === undefined) m.set(k, (v = m.size));
    id[i] = v;
  }
  return { id, count: m.size };
}

/** Area-weighted normals for the vertices from `from` on, smooth across coincident vertices. */
export function computeNormals(b: Buf, from = 0) {
  const { id, count } = weld(b.p), n = new Float64Array(count * 3), P = b.p;
  for (let t = 0; t < b.i.length; t += 3) {
    const x = b.i[t], y = b.i[t + 1], z = b.i[t + 2];
    if (x < from) continue;
    const ax = P[y * 3] - P[x * 3], ay = P[y * 3 + 1] - P[x * 3 + 1], az = P[y * 3 + 2] - P[x * 3 + 2];
    const bx = P[z * 3] - P[x * 3], by = P[z * 3 + 1] - P[x * 3 + 1], bz = P[z * 3 + 2] - P[x * 3 + 2];
    const nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    for (const v of [x, y, z]) { const k = id[v] * 3; n[k] += nx; n[k + 1] += ny; n[k + 2] += nz; }
  }
  for (let v = from; v < id.length; v++) {
    const k = id[v] * 3, l = Math.hypot(n[k], n[k + 1], n[k + 2]) || 1;
    b.n[v * 3] = n[k] / l; b.n[v * 3 + 1] = n[k + 1] / l; b.n[v * 3 + 2] = n[k + 2] / l;
  }
}

/** Triangles for which `keep` holds, with unused vertices dropped. */
export function filterTris(b: Buf, keep: (a: number, c: number, d: number) => boolean): Buf {
  const o = emptyBuf(), map = new Map<number, number>();
  for (let t = 0; t < b.i.length; t += 3) {
    if (!keep(b.i[t], b.i[t + 1], b.i[t + 2])) continue;
    for (let k = 0; k < 3; k++) {
      const v = b.i[t + k];
      let d = map.get(v);
      if (d === undefined) {
        d = map.size; map.set(v, d);
        for (let q = 0; q < 3; q++) { o.p.push(b.p[v * 3 + q]); o.n.push(b.n[v * 3 + q]); o.c.push(b.c[v * 3 + q]); }
        o.uv.push(b.uv[v * 2], b.uv[v * 2 + 1]); o.s.push(b.s[v]);
        for (let q = 0; q < 4; q++) { o.j.push(b.j[v * 4 + q]); o.w.push(b.w[v * 4 + q]); }
      }
      o.i.push(d);
    }
  }
  return o;
}

/** The joint a vertex follows most. */
export function mainJoint(b: Buf, v: number): number {
  let best = 0;
  for (let k = 1; k < 4; k++) if (b.w[v * 4 + k] > b.w[v * 4 + best]) best = k;
  return b.j[v * 4 + best];
}

const sub = (a: V3, b: V3): V3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a: V3, b: V3): V3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const norm = (a: V3): V3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/**
 * A tube along a path with a radius per point; the workhorse for poles, tresses, straps, jars.
 * `ell` squashes the section along the second axis. Ends are closed when `cap` is set.
 */
export function tube(path: V3[], radius: number | ((t: number) => number), sides: number, slot: number, w: (t: number, p: V3) => Weights,
  opts: { c?: V3; cap?: boolean; ell?: number; closed?: boolean; up?: V3 } = {}): Buf {
  const b = emptyBuf(), N = path.length, r = typeof radius === 'number' ? () => radius : radius;
  let up: V3 = opts.up ?? [0, 0, 1];
  let len = 0;
  for (let i = 0; i < N; i++) {
    const a = opts.closed ? path[(i + N - 1) % N] : path[Math.max(0, i - 1)], d = opts.closed ? path[(i + 1) % N] : path[Math.min(N - 1, i + 1)];
    const t = norm(sub(d, a));
    let s = cross(t, up);
    if (Math.hypot(...s) < 0.05) s = cross(t, [1, 0, 0.1]);
    s = norm(s); up = cross(s, t);
    if (i) len += Math.hypot(...sub(path[i], path[i - 1]));
    const k = N > 1 ? i / (N - 1) : 0, R = r(k);
    for (let q = 0; q <= sides; q++) {
      const an = (q / sides) * Math.PI * 2, c = Math.cos(an), e = Math.sin(an);
      const n: V3 = norm([s[0] * c + up[0] * e, s[1] * c + up[1] * e, s[2] * c + up[2] * e]), f = opts.ell ?? 1;
      const p: V3 = [0, 1, 2].map((x) => path[i][x] + (s[x] * c + up[x] * e * f) * R) as V3;
      addVert(b, p, n, (q / sides) * 0.1, len, slot, w(k, path[i]), opts.c);
    }
  }
  const S = sides + 1, L = opts.closed ? N : N - 1;
  for (let i = 0; i < L; i++) for (let q = 0; q < sides; q++) {
    const a = i * S + q, c = ((i + 1) % N) * S + q;
    b.i.push(a, a + 1, c, a + 1, c + 1, c);
  }
  if (opts.cap !== false && !opts.closed) for (const e of [0, N - 1]) {
    const t = norm(sub(path[e ? N - 1 : 1], path[e ? N - 2 : 0])), n = (e ? t : t.map((x) => -x)) as V3;
    const m = addVert(b, path[e], n, 0, 0, slot, w(e ? 1 : 0, path[e]), opts.c);
    const ring: number[] = [];
    for (let q = 0; q < sides; q++) { const v = e * S + q; ring.push(addVert(b, b.p.slice(v * 3, v * 3 + 3) as V3, n, 0, 0, slot, w(e ? 1 : 0, path[e]), opts.c)); }
    for (let q = 0; q < sides; q++) { const x = ring[q], y = ring[(q + 1) % sides]; if (e) b.i.push(m, x, y); else b.i.push(m, y, x); }
  }
  return b;
}

/** A turned shape (jar, basket, cap): profile of [radius, height] from bottom to top. */
export function lathe(profile: [number, number][], sides: number, slot: number, at: V3, w: Weights, c: V3 = [1, 1, 1], squash = 1): Buf {
  const b = emptyBuf();
  for (const [i, [r, y]] of profile.entries()) for (let q = 0; q <= sides; q++) {
    const a = (q / sides) * Math.PI * 2;
    addVert(b, [at[0] + Math.sin(a) * r, at[1] + y, at[2] + Math.cos(a) * r * squash], [0, 1, 0], a * 0.2, i * 0.05, slot, w, c);
  }
  const S = sides + 1;
  for (let i = 0; i < profile.length - 1; i++) for (let q = 0; q < sides; q++) { const a = i * S + q, d = a + S; b.i.push(a, a + 1, d, a + 1, d + 1, d); }
  computeNormals(b);
  return b;
}

export function box(size: V3, at: V3, slot: number, w: Weights, c: V3 = [1, 1, 1], bulge = 0): Buf {
  const b = emptyBuf(), h = size.map((x) => x / 2) as V3;
  for (let ax = 0; ax < 3; ax++) for (const s of [1, -1]) {
    const n: V3 = [0, 0, 0]; n[ax] = s;
    const u = (ax + 1) % 3, v = (ax + 2) % 3, at0 = vertCount(b);
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]]) {
      const p: V3 = [...at];
      p[ax] += s * (h[ax] + (x === 0 ? bulge : 0)); p[u] += x * h[u]; p[v] += y * h[v];
      addVert(b, p, n, x * h[u], y * h[v], slot, w, c);
    }
    for (let k = 0; k < 4; k++) { const e = (k + 1) % 4; if (s > 0) b.i.push(at0 + k, at0 + e, at0 + 4); else b.i.push(at0 + e, at0 + k, at0 + 4); }
  }
  return b;
}

/** Moves every vertex (normals recomputed). */
export function deform(b: Buf, f: (p: V3) => V3): Buf {
  for (let v = 0; v < vertCount(b); v++) { const q = f([b.p[v * 3], b.p[v * 3 + 1], b.p[v * 3 + 2]]); b.p[v * 3] = q[0]; b.p[v * 3 + 1] = q[1]; b.p[v * 3 + 2] = q[2]; }
  computeNormals(b);
  return b;
}

/** Problems that would show on screen: used by the tests. */
export function validate(b: Buf, joints: number): string[] {
  const e: string[] = [], n = vertCount(b);
  if (b.n.length !== n * 3 || b.uv.length !== n * 2 || b.c.length !== n * 3 || b.s.length !== n || b.j.length !== n * 4 || b.w.length !== n * 4) e.push('attribute lengths differ');
  if (b.i.length % 3) e.push('index count is not a multiple of 3');
  for (const i of b.i) if (!(i >= 0 && i < n)) { e.push('index out of range'); break; }
  for (const k of ['p', 'n', 'uv', 'c', 'w'] as const) if (b[k].some((x) => !Number.isFinite(x))) e.push(`${k} not finite`);
  for (let v = 0; v < n; v++) {
    const s = b.w[v * 4] + b.w[v * 4 + 1] + b.w[v * 4 + 2] + b.w[v * 4 + 3];
    if (Math.abs(s - 1) > 0.02) { e.push(`weights of ${v} sum to ${s}`); break; }
    if (b.j.slice(v * 4, v * 4 + 4).some((j) => j < 0 || j >= joints)) { e.push(`joint out of range at ${v}`); break; }
  }
  return e;
}
