/**
 * The dressmaker: Old Babylonian clothes, hair, headgear and loads, cut in code onto the rig.
 *
 * Clothes of the upper body are cut out of the body's own surface (eased outward and smoothed),
 * so they move exactly as it does; a cut is a signed distance to the edge of the cloth. Clothes
 * of the lower body are lofted from the waist down over the two rings of skirt joints (pose.ts).
 * Skin that the clothes hide is left out of the mesh, so nothing can poke through.
 * Coordinates in the cuts are those of the 1.81 m male body.
 */
import type { PeopleData, Sex } from './data';
import { addVert, box, computeNormals, deform, emptyBuf, filterTris, lathe, mainJoint, merge, SLOT, tube, vertCount, weld, type Buf, type V3, type Weights } from './mesh';
import { J, RING } from './pose';
import type { BuildSpec } from './spec';

export interface Tailor { data: PeopleData; sex: Sex }
type Field = (x: number, y: number, z: number, joint: number) => number;
export type Lod = 0 | 1 | 2 | 3;

const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const HEIGHT = { m: 1, f: 0.965, c: 0.89 };

// ── measuring the body ──

/** Joints that belong to the arms: left out when measuring the trunk. */
const isArm = (j: number) => (j >= J.upL && j <= 15) || j >= J.upR && j <= 25;
const isHead = (j: number) => j === J.head;

const hulls = new WeakMap<PeopleData, Map<string, Float32Array>>();
const HA = 32;
/** How far the trunk (and legs) reach from the axis (0, cz) in each direction, at one height. */
function reachAt(t: Tailor, y: number): { r: Float32Array; cz: number } {
  let m = hulls.get(t.data);
  if (!m) hulls.set(t.data, (m = new Map()));
  const key = `${t.sex}${Math.round(y * 100)}`, cz = 0;
  let r = m.get(key);
  if (!r) {
    r = new Float32Array(HA);
    const b = t.data.meshes['body_' + t.sex][1];
    for (let v = 0; v < vertCount(b); v++) {
      if (Math.abs(b.p[v * 3 + 1] - y) > 0.035 || isArm(mainJoint(b, v))) continue;
      for (let i = 0; i < HA; i++) { const a = (i / HA) * Math.PI * 2; r[i] = Math.max(r[i], b.p[v * 3] * Math.sin(a) + (b.p[v * 3 + 2] - cz) * Math.cos(a)); }
    }
    m.set(key, r);
  }
  return { r, cz };
}
function radius(t: Tailor, y: number, az: number) {
  const { r } = reachAt(t, y), f = (((az / (Math.PI * 2)) % 1) + 1) % 1 * HA, i = Math.floor(f), k = f - i;
  return r[i % HA] * (1 - k) + r[(i + 1) % HA] * k;
}

// ── cloth cut from the body's surface ──

interface Shell { cut: Field; limit?: Field; off: number; slot: number; fringe?: number; iters?: number; /** direction the folds run across */ fold?: (x: number, y: number, z: number) => number }

/** Clips polygon-wise so that edges are clean lines whatever the triangles are. */
function shell(t: Tailor, base: Buf, o: Shell): Buf {
  const K = HEIGHT[t.sex], n = vertCount(base), { id, count } = weld(base.p);
  const pos = new Float64Array(count * 3), nor = new Float64Array(count * 3), nb: Set<number>[] = Array.from({ length: count }, () => new Set());
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) { pos[id[i] * 3 + k] = base.p[i * 3 + k]; nor[id[i] * 3 + k] += base.n[i * 3 + k]; }
  for (let q = 0; q < base.i.length; q += 3) for (let k = 0; k < 3; k++) { const a = id[base.i[q + k]], b = id[base.i[q + (k + 1) % 3]]; nb[a].add(b); nb[b].add(a); }
  for (let i = 0; i < count; i++) { const l = Math.hypot(nor[i * 3], nor[i * 3 + 1], nor[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) nor[i * 3 + k] /= l; }
  // Cloth spans hollows and does not follow muscle: smooth, then never go inside the skin.
  const sm = pos.slice(), sn = nor.slice();
  for (let it = 0; it < (o.iters ?? 6); it++) { const a = sm.slice(), c = sn.slice(); for (let i = 0; i < count; i++) if (nb[i].size > 2) for (let k = 0; k < 3; k++) { let s = 0, e = 0; for (const j of nb[i]) { s += a[j * 3 + k]; e += c[j * 3 + k]; } sm[i * 3 + k] = a[i * 3 + k] * 0.4 + (s / nb[i].size) * 0.6; sn[i * 3 + k] = c[i * 3 + k] * 0.4 + (e / nb[i].size) * 0.6; } }
  const V: { p: V3; w: Weights; f: number; g: number; fold: number }[] = [];
  const seen = new Int32Array(count).fill(-1);
  const vert = (i: number) => {
    const c = id[i];
    if (seen[c] >= 0) return seen[c];
    const p = [0, 1, 2].map((k) => pos[c * 3 + k]) as V3, l = Math.hypot(sn[c * 3], sn[c * 3 + 1], sn[c * 3 + 2]) || 1, m = [0, 1, 2].map((k) => sn[c * 3 + k] / l) as V3;
    let d = 0; for (let k = 0; k < 3; k++) d += (sm[c * 3 + k] - p[k]) * m[k];
    d = Math.max(0, Math.min(0.03, d)) + o.off;
    const j = mainJoint(base, i), x = p[0] / K, y = p[1] / K, z = p[2] / K;
    const w: Weights = [0, 1, 2, 3].map((k) => [base.j[i * 4 + k], base.w[i * 4 + k]]);
    V.push({ p: [p[0] + m[0] * d, p[1] + m[1] * d, p[2] + m[2] * d], w, f: o.cut(x, y, z, j), g: o.limit ? o.limit(x, y, z, j) : 1, fold: o.fold ? o.fold(x, y, z) : y });
    return (seen[c] = V.length - 1);
  };
  const cutEdge = new Map<string, number>();
  const split = (a: number, b: number, key: 'f' | 'g') => {
    const k = a < b ? `${a},${b},${key}` : `${b},${a},${key}`;
    const hit = cutEdge.get(k); if (hit !== undefined) return hit;
    const A = V[a], B = V[b], s = A[key] / (A[key] - B[key]), mix = (x: number, y: number) => x + (y - x) * s;
    V.push({ p: A.p.map((x, i) => mix(x, B.p[i])) as V3, w: [...A.w.map(([j, w]) => [j, w * (1 - s)] as [number, number]), ...B.w.map(([j, w]) => [j, w * s] as [number, number])], f: mix(A.f, B.f), g: mix(A.g, B.g), fold: mix(A.fold, B.fold) });
    V[V.length - 1][key] = 0;
    cutEdge.set(k, V.length - 1);
    return V.length - 1;
  };
  const clip = (poly: number[], key: 'f' | 'g') => {
    const r: number[] = [];
    for (let i = 0; i < poly.length; i++) {
      const a = poly[i], b = poly[(i + 1) % poly.length], ia = V[a][key] >= 0, ib = V[b][key] >= 0;
      if (ia) r.push(a);
      if (ia !== ib && V[a][key] !== 0 && V[b][key] !== 0) r.push(split(a, b, key));
    }
    return r;
  };
  const out = emptyBuf(), idx = new Map<number, number>(), edges: [number, number][] = [];
  const emit = (v: number) => { let i = idx.get(v); if (i === undefined) { const q = V[v]; i = addVert(out, q.p, [0, 1, 0], q.fold, Math.max(0, q.f), o.slot, q.w); idx.set(v, i); } return i; };
  for (let q = 0; q < base.i.length; q += 3) {
    let poly = [vert(base.i[q]), vert(base.i[q + 1]), vert(base.i[q + 2])];
    if (new Set(poly).size < 3 || poly.every((v) => V[v].f <= 0) || poly.every((v) => V[v].g <= 0)) continue;
    poly = clip(poly, 'g'); if (poly.length < 3) continue;
    poly = clip(poly, 'f'); if (poly.length < 3) continue;
    for (let i = 1; i < poly.length - 1; i++) out.i.push(emit(poly[0]), emit(poly[i]), emit(poly[i + 1]));
    for (let i = 0; i < poly.length; i++) { const a = poly[i], b = poly[(i + 1) % poly.length]; if (V[a].f === 0 && V[b].f === 0) edges.push([a, b]); }
  }
  computeNormals(out);
  if (o.fringe) fringeAlong(out, edges.map(([a, b]) => [idx.get(a)!, idx.get(b)!]), V, idx, o.fringe);
  return out;
}

/** Threads hanging off the cut edges, pointing away from the cloth. */
function fringeAlong(out: Buf, edges: [number, number][], V: { p: V3; w: Weights; f: number; g: number }[], idx: Map<number, number>, len: number) {
  if (!edges.length) return;
  const back = new Map([...idx].map(([v, i]) => [i, v]));
  // Which way is outward: average slope of the distance over the triangles at the edge.
  const dir = new Map<number, V3>();
  for (let q = 0; q < out.i.length; q += 3) {
    const t = [out.i[q], out.i[q + 1], out.i[q + 2]];
    for (const a of t) { if (V[back.get(a)!].f !== 0) continue; const d = dir.get(a) ?? [0, 0, 0]; for (const b of t) if (V[back.get(b)!].f > 0) for (let k = 0; k < 3; k++) d[k] += out.p[a * 3 + k] - out.p[b * 3 + k]; dir.set(a, d); }
  }
  const pos = (i: number) => out.p.slice(i * 3, i * 3 + 3) as V3, nor = (i: number) => out.n.slice(i * 3, i * 3 + 3) as V3, made = new Map<number, number>();
  // Threads are counted along the edge.
  const next = new Map(edges.map(([a, b]) => [a, b])), starts = new Set(edges.map((e) => e[0])); for (const [, b] of edges) starts.delete(b);
  const along = new Map<number, number>();
  for (const s of starts.size ? starts : [edges[0][0]]) { let a: number | undefined = s, u = 0; while (a !== undefined && !along.has(a)) { along.set(a, u); const b = next.get(a); if (b !== undefined) u += Math.hypot(...pos(a).map((x, k) => x - pos(b)[k])); a = b; } }
  const strip = (i: number) => {
    let m = made.get(i); if (m !== undefined) return m;
    const p = pos(i), n = nor(i), d = dir.get(i) ?? [0, -1, 0], dn = d[0] * n[0] + d[1] * n[1] + d[2] * n[2];
    for (let k = 0; k < 3; k++) d[k] -= n[k] * dn;
    const l = Math.hypot(...d) || 1, w = V[back.get(i)!].w, u = along.get(i) ?? p[0] + p[1] + p[2];
    m = addVert(out, [p[0] + n[0] * 0.004, p[1] + n[1] * 0.004, p[2] + n[2] * 0.004], n, u, 0, SLOT.fringe, w);
    addVert(out, [p[0] + (d[0] / l) * len + n[0] * 0.007, p[1] + (d[1] / l) * len - 0.006 + n[1] * 0.007, p[2] + (d[2] / l) * len + n[2] * 0.007], n, u, 1, SLOT.fringe, w);
    made.set(i, m); return m;
  };
  for (const [a, b] of edges) {
    // only what hangs down has threads, and none at the ends of a cut
    const d = dir.get(a), e = dir.get(b), slope = (q?: V3) => (q ? q[1] / (Math.hypot(...q) || 1) : 1);
    if (slope(d) > -0.05 || slope(e) > -0.05 || V[back.get(a)!].g < 0.01 || V[back.get(b)!].g < 0.01) continue;
    const x = strip(a), y = strip(b); out.i.push(x, y, x + 1, y, y + 1, x + 1); }
}

// ── cloth lofted from the waist down ──

const kneeY = 0.5, ankleY = 0.09;
/** Joints for a point of a skirt: pelvis at the waist, the knee ring lower down, the ankle ring at the hem. */
function skirtWeights(y: number, az: number, waist: number): Weights {
  const f = (((az / (Math.PI * 2)) % 1) + 1) % 1 * RING, i = Math.floor(f) % RING, k = f - Math.floor(f), n = (i + 1) % RING;
  if (y >= kneeY) {
    const t = smooth(waist - 0.04, kneeY, y) , h = 1 - Math.min(1, Math.max(0, (y - kneeY) / (waist - 0.05 - kneeY)));
    const a = h * 0.75 + (1 - t) * 0 + h * h * 0.25;
    return [[J.pelvis, 1 - a], [J.knee + i, a * (1 - k)], [J.knee + n, a * k]];
  }
  const a = Math.min(1, (kneeY - y) / (kneeY - ankleY));
  return [[J.knee + i, (1 - a) * (1 - k)], [J.knee + n, (1 - a) * k], [J.hem + i, a * (1 - k)], [J.hem + n, a * k]];
}
interface Skirt { waist: number; hem: number; ease: number; flare: number; slot?: number; folds?: number; fringe?: number; wrap?: boolean }
const SEG = [40, 20, 12, 8], ROWS = [13, 7, 4, 2];

function skirtRadius(t: Tailor, o: Skirt, y: number, az: number) {
  const K = HEIGHT[t.sex], d = (o.waist - y) / Math.max(0.1, o.waist - o.hem);
  // Once past the hips the cloth falls straight or wider, never back in to the leg.
  let r = 0;
  for (const yy of [y, Math.max(y, 0.84), Math.max(y, 0.93), Math.min(o.waist, y + 0.04)]) r = Math.max(r, radius(t, yy * K, az) * (yy > y + 0.03 && y < 0.8 ? 0.93 : 1));
  const side = Math.abs(Math.sin(az));
  r += o.ease * (0.35 + 0.65 * smooth(0, 0.18, o.waist - y)) + o.flare * d * d * (0.75 + 0.25 * side);
  // Below the knees each leg needs room of its own in front and behind.
  return r + 0.035 * smooth(0.75, 0.3, y);
}
function skirtPoint(t: Tailor, o: Skirt, y: number, az: number, lift = 0): V3 {
  const K = HEIGHT[t.sex], d = Math.max(0, (o.waist - 0.08 - y) / (o.waist - o.hem)), fold = (o.folds ?? 0.007) * smooth(0, 0.5, d);
  const r = skirtRadius(t, o, y, az) + lift + fold * (Math.sin(az * 9 + Math.sin(az * 2) * 1.5) + 0.6 * Math.sin(az * 17 + 1.3));
  return [Math.sin(az) * r, y * K, Math.cos(az) * r + 0.004];
}
function skirt(t: Tailor, l: Lod, o: Skirt): Buf {
  const b = emptyBuf(), S = SEG[l], N = ROWS[l] + (l === 3 && o.hem < 0.4 ? 1 : 0), slot = o.slot ?? SLOT.cloth;
  for (let r = 0; r <= N; r++) for (let q = 0; q <= S; q++) {
    const y = o.waist + (o.hem - o.waist) * (r / N), az = (q / S) * Math.PI * 2;
    addVert(b, skirtPoint(t, o, y, az), [0, 0, 1], az * 0.17, y - o.hem, slot, skirtWeights(y, az, o.waist));
  }
  const W = S + 1;
  for (let r = 0; r < N; r++) for (let q = 0; q < S; q++) { const a = r * W + q, d = a + W; b.i.push(a, d, a + 1, a + 1, d, d + 1); }
  computeNormals(b);
  const at = (y: number, az: number, lift: number, n: V3, u: number, v: number, s: number) => addVert(b, skirtPoint(t, o, y, az, lift), n, u, v, s, skirtWeights(y, az, o.waist));
  if (o.fringe && l < 3) {
    const from = vertCount(b);
    for (let q = 0; q <= S; q++) { const az = (q / S) * Math.PI * 2, n: V3 = [Math.sin(az), 0, Math.cos(az)]; at(o.hem, az, 0.002, n, az * 0.2, 0, SLOT.fringe); at(o.hem - o.fringe, az, 0.008, n, az * 0.2, 1, SLOT.fringe); }
    for (let q = 0; q < S; q++) { const a = from + q * 2; b.i.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  }
  if (o.wrap && l < 2) { // the free edge of the cloth comes round to the front and falls slantwise
    const from = vertCount(b), M = l ? 6 : 12, w = 0.06;
    for (let r = 0; r <= M; r++) {
      const k = r / M, y = o.waist - 0.01 + (o.hem + 0.004 - o.waist + 0.01) * k, az = -0.75 + 0.55 * k + 0.12 * k * k, n: V3 = [Math.sin(az), 0, Math.cos(az)], len = (o.waist - o.hem) * k;
      at(y, az, 0.011, n, len, 0, SLOT.trim); at(y, az + 0.1, 0.012, n, len, 0, SLOT.trim); at(y, az + 0.1, 0.012, n, len, 0, SLOT.fringe); at(y, az + 0.1 + w * 4, 0.009, n, len, 1, SLOT.fringe);
    }
    for (let r = 0; r < M; r++) for (const e of [0, 2]) { const a = from + r * 4 + e, d = a + 4; b.i.push(a, d, a + 1, a + 1, d, d + 1); }
  }
  return b;
}
function belt(t: Tailor, l: Lod, y: number, h: number, slot: number, c: V3 = [1, 1, 1], out = 0.016): Buf {
  if (l === 3) return emptyBuf();
  const b = emptyBuf(), S = SEG[l], K = HEIGHT[t.sex], prof: [number, number][] = l === 2 ? [[out, h / 2], [out, -h / 2]] : [[out - 0.012, h / 2 + 0.004], [out, h / 2 - 0.006], [out + 0.004, 0], [out, -h / 2 + 0.006], [out - 0.012, -h / 2 - 0.004]];
  for (const [d, dy] of prof) for (let q = 0; q <= S; q++) {
    const az = (q / S) * Math.PI * 2, r = Math.max(radius(t, y * K, az), radius(t, (y - 0.02) * K, az)) + d;
    addVert(b, [Math.sin(az) * r, (y + dy) * K, Math.cos(az) * r + 0.004], [0, 0, 1], az * 0.17, 0.5, slot, [[J.pelvis, 0.65], [J.spine1, 0.35]], c);
  }
  const W = S + 1;
  for (let r = 0; r < prof.length - 1; r++) for (let q = 0; q < S; q++) { const a = r * W + q, d = a + W; b.i.push(a, d, a + 1, a + 1, d, d + 1); }
  computeNormals(b);
  return b;
}

// ── the cuts ──

/** From under the right arm up over the left shoulder: the drape of the statues and seals. */
const diagonal: Field = (x, y, z) => (x + 0.2) * 0.547 - (y - 1.375 - (z < 0 ? 0.02 : 0)) * 0.837;
const vNeck: Field = (x, y, z) => { const a = Math.abs(x), t = smooth(-0.05, 0.05, z); return ((a * 1.15 - (y - 1.36)) * 0.66) * t + (1.515 - y + a * 0.25) * (1 - t); };
const roundNeck: Field = (x, y, z) => Math.hypot(x, (y - 1.56) * 0.9, (z - 0.03) * 1.1) - 0.115;
const WAIST = 1.06;
const above = (y0: number, sleeveL: number, sleeveR = sleeveL): Field => (x, y) => Math.min(y - y0, sleeveL - x, sleeveR + x);
const noHead = (f: Field): Field => (x, y, z, j) => (isHead(j) ? -0.05 : f(x, y, z, j));

/** What the clothes cover, for leaving the skin out: positive well inside. */
type Cover = Field;

function dressParts(t: Tailor, l: Lod, s: Pick<BuildSpec, 'dress' | 'shawl' | 'cloak' | 'shield' | 'sandals' | 'jewels'>): { cloth: Buf[]; cover: Cover } {
  const base = t.data.meshes['body_' + t.sex][l], fr = l < 2 ? 1 : 0;
  const diagFold = (x: number, y: number, z: number) => diagonal(x, y, z, 0);
  const skirtCover = (waist: number, hem: number): Cover => (_x, y, _z, j) => (isArm(j) ? -1 : Math.min(waist - 0.03 - y, y - hem - (hem > 0.45 ? 0.03 : 0.07)));
  const both = (...f: Cover[]): Cover => (x, y, z, j) => Math.max(...f.map((g) => g(x, y, z, j)));
  const inside = (f: Field, g: Field): Cover => (x, y, z, j) => Math.min(noHead(f)(x, y, z, j), g(x, y, z, j)) - 0.03;
  const out: Buf[] = [];
  let cover: Cover = () => -1;
  switch (s.dress) {
    case 'kilt':
      out.push(skirt(t, l, { waist: WAIST, hem: 0.5, ease: 0.02, flare: 0.05, fringe: 0.03, wrap: true }), belt(t, l, WAIST - 0.015, 0.05, SLOT.trim));
      cover = skirtCover(WAIST, 0.5); break;
    case 'loincloth':
      out.push(skirt(t, l, { waist: 1.03, hem: 0.7, ease: 0.026, flare: 0.045, folds: 0.005, wrap: true }), belt(t, l, 1.02, 0.045, SLOT.cloth, undefined, 0.022));
      cover = skirtCover(1.03, 0.7); break;
    case 'wrap':
      out.push(skirt(t, l, { waist: WAIST, hem: 0.27, ease: 0.022, flare: 0.05, fringe: 0.045, wrap: true }), belt(t, l, WAIST - 0.01, 0.055, SLOT.trim));
      cover = skirtCover(WAIST, 0.27); break;
    case 'priest':
      out.push(skirt(t, l, { waist: 1.1, hem: 0.1, ease: 0.022, flare: 0.045, folds: 0.011 }), belt(t, l, 1.09, 0.08, SLOT.cloth));
      cover = skirtCover(1.1, 0.1); break;
    case 'soldier':
      out.push(skirt(t, l, { waist: WAIST, hem: 0.53, ease: 0.02, flare: 0.055, fringe: 0.05, wrap: true }), belt(t, l, WAIST - 0.01, 0.1, SLOT.fixed, LEATHER));
      cover = skirtCover(WAIST, 0.53); break;
    case 'tunic': {
      const lim = above(WAIST - 0.05, 0.33);
      out.push(shell(t, base, { cut: noHead(roundNeck), limit: lim, off: 0.013, slot: SLOT.cloth, fold: (x) => x }), skirt(t, l, { waist: WAIST, hem: 0.47, ease: 0.026, flare: 0.06, fringe: 0.02 }), belt(t, l, WAIST - 0.01, 0.045, SLOT.trim, undefined, 0.022));
      cover = both(skirtCover(WAIST, 0.47), inside(roundNeck, lim)); break;
    }
    case 'robe': case 'fringed_robe': {
      const rich = s.dress === 'fringed_robe', lim = above(WAIST - 0.06, rich ? 0.38 : 0.34, 9);
      out.push(shell(t, base, { cut: noHead(diagonal), limit: lim, off: 0.014, slot: SLOT.cloth, fringe: rich ? 0.04 * fr : 0, fold: diagFold }));
      out.push(skirt(t, l, { waist: WAIST, hem: rich ? 0.13 : 0.17, ease: 0.026, flare: 0.045, fringe: rich ? 0.055 : 0.03, wrap: true, folds: 0.009 }));
      if (rich) { // the end of the cloth is brought round again and over the shoulder: a second tier
        out.push(skirt(t, l, { waist: WAIST + 0.005, hem: 0.62, ease: 0.04, flare: 0.045, fringe: 0.055, folds: 0.006 }));
        out.push(shell(t, base, { cut: (x, y, z, j) => { const d = noHead(diagonal)(x, y, z, j) - 0.05; return Math.min(d, 0.21 - d); }, limit: lim, off: 0.026, slot: SLOT.cloth2, fringe: 0.045 * fr, fold: diagFold }));
      }
      out.push(belt(t, l, WAIST - 0.012, rich ? 0.06 : 0.045, SLOT.trim, undefined, rich ? 0.04 : 0.024));
      cover = both(skirtCover(WAIST, 0.17), inside(diagonal, lim)); break;
    }
    case 'shawl_dress': {
      const lim = above(WAIST - 0.06, 0.37);
      out.push(shell(t, base, { cut: noHead(vNeck), limit: lim, off: 0.013, slot: SLOT.cloth, fold: (x, y) => Math.abs(x) * 0.8 + y * 0.5, iters: 9 }));
      out.push(skirt(t, l, { waist: WAIST, hem: 0.11, ease: 0.024, flare: 0.045, fringe: 0.04, folds: 0.01, wrap: !s.shawl }), belt(t, l, WAIST, 0.04, SLOT.trim, undefined, 0.023));
      cover = both(skirtCover(WAIST, 0.11), inside(vNeck, lim)); break;
    }
  }
  if (s.shawl) { // a fringed length over the left shoulder
    const w = s.dress === 'wrap' ? 0.27 : 0.33, cut: Field = (x, y, z, j) => { const d = noHead(diagonal)(x, y, z, j); return Math.min(d, w - d); }, lim = above(WAIST - 0.03, 0.36, 9);
    out.push(shell(t, base, { cut, limit: lim, off: s.dress === 'wrap' ? 0.015 : 0.025, slot: SLOT.cloth2, fringe: 0.045 * fr, fold: diagFold }));
    const c0 = cover; cover = both(c0, inside(cut, lim));
  }
  if (s.cloak) out.push(cloak(t, l));
  if (s.sandals && l < 2) {
    const foot: Field = (_x, y, z, j) => (j >= 28 ? Math.max(0.014 - y, Math.min(0.012 - Math.abs(z - 0.075 + (y - 0.03) * 0.3), 0.075 - y), Math.min(0.01 - Math.abs(y - 0.095), 0.03 - z)) : -1);
    out.push(tint(shell(t, t.data.meshes['body_' + t.sex][0], { cut: foot, off: 0.005, slot: SLOT.fixed, iters: 1 }), LEATHER));
  }
  if (s.dress === 'soldier' && l < 3) { // socketed axe in the belt
    const w: Weights = [[J.pelvis, 1]];
    out.push(tube([[0.21, 1.1, 0.03], [0.225, 0.72, 0.0]], 0.012, l ? 4 : 6, SLOT.fixed, () => w, { c: WOOD }), box([0.02, 0.045, 0.13], [0.212, 1.09, 0.07], SLOT.metal, w, BRONZE, 0.004));
  }
  if (s.shield && l < 3) { // leather over wicker, on the left arm
    const x = t.data.rigs[t.sex].rest[J.handL * 3] - 0.1, y = t.data.rigs[t.sex].rest[J.handL * 3 + 1], w: Weights = [[J.loL, 1]];
    const sh = box([0.86, 0.02, 0.5], [x, y + 0.075, 0.03], SLOT.fixed, w, [0.4, 0.3, 0.21], 0.05);
    out.push(sh, tube(ringPath([x, y + 0.078, 0.03], [0.43, 0, 0], [0, 0, 0.25], 20, 6), 0.014, 5, SLOT.fixed, () => w, { c: [0.3, 0.2, 0.13], closed: true }));
  }
  if (s.jewels !== 'none' && l < 2) out.push(...jewels(t, s.jewels, s.dress === 'fringed_robe'));
  return { cloth: out, cover };
}

const LEATHER: V3 = [0.34, 0.23, 0.15], WOOD: V3 = [0.45, 0.31, 0.19], BRONZE: V3 = [0.6, 0.42, 0.25], GOLD: V3 = [0.93, 0.7, 0.28], CLAY: V3 = [0.7, 0.52, 0.36], REED: V3 = [0.62, 0.52, 0.34], CORD: V3 = [0.55, 0.45, 0.31];
const tint = (b: Buf, c: V3) => { for (let i = 0; i < b.c.length; i += 3) { b.c[i] = c[0]; b.c[i + 1] = c[1]; b.c[i + 2] = c[2]; } return b; };
/** Closed loop, an ellipse sharpened toward a rectangle as `pow` grows. */
function ringPath(c: V3, a: V3, b: V3, n: number, pow = 2): V3[] {
  return Array.from({ length: n }, (_, i) => { const t = (i / n) * Math.PI * 2, x = Math.cos(t), y = Math.sin(t), e = 2 / pow, u = Math.sign(x) * Math.abs(x) ** e, v = Math.sign(y) * Math.abs(y) ** e; return [0, 1, 2].map((k) => c[k] + a[k] * u + b[k] * v) as V3; });
}

function cloak(t: Tailor, l: Lod): Buf {
  const b = emptyBuf(), K = HEIGHT[t.sex], S = [18, 10, 6, 4][l], rows: [number, number, number][] = [[1.545, 0.09, 0.08], [1.53, 0.15, 0.11], [1.47, 0.235, 0.15], [1.36, 0.275, 0.18], [1.1, 0.29, 0.2], [0.8, 0.31, 0.24], [0.45, 0.33, 0.28]];
  const use = l === 3 ? [rows[1], rows[3], rows[6]] : l === 2 ? [rows[0], rows[2], rows[4], rows[6]] : rows;
  for (const [r, [y, rx, rz]] of use.entries()) for (let q = 0; q <= S; q++) {
    const a = Math.PI + ((q / S) * 2 - 1) * (1.85 - 0.25 * smooth(1.3, 0.6, y)), f = 1 + 0.045 * Math.sin(q * 1.9 + 0.7) * smooth(1.4, 0.7, y);
    const p: V3 = [Math.sin(a) * rx * f, y * K, Math.cos(a) * rz * f - 0.015];
    const top = smooth(0.95, 1.35, y), w: Weights = [[J.spine3, top], ...skirtWeights(Math.min(y, 1), a, 1.06).map(([j, x]) => [j, x * (1 - top)] as [number, number])];
    addVert(b, p, [0, 0, 1], a * 0.25, Math.min(q, S - q) * (0.6 / S) + (r === use.length - 1 ? 0 : 0.02), SLOT.cloth2, w);
  }
  const W = S + 1;
  for (let r = 0; r < use.length - 1; r++) for (let q = 0; q < S; q++) { const a = r * W + q, d = a + W; b.i.push(a, d, a + 1, a + 1, d, d + 1); }
  computeNormals(b);
  // tied across the breast
  return l < 2 ? merge(b, tube([[-0.2, 1.5, 0.0], [-0.16, 1.47, 0.075], [-0.07, 1.42, 0.125], [0.0, 1.405, 0.135], [0.07, 1.42, 0.125], [0.16, 1.47, 0.075], [0.2, 1.5, 0.0]].map(([x, y, z]) => [x, y * K, z] as V3), 0.007, 5, SLOT.cloth2, () => [[J.spine3, 1]], { cap: false })) : b;
}

function jewels(t: Tailor, kind: 'beads' | 'earring', seal: boolean): Buf[] {
  const K = HEIGHT[t.sex], R = t.data.rigs[t.sex].rest, hy = R[J.head * 3 + 1], hz = R[J.head * 3 + 2], o: Buf[] = [];
  for (const s of [-1, 1]) o.push(tube(ringPath([s * (t.sex === 'm' ? 0.083 : 0.078), hy + (t.sex === 'm' ? -0.028 : -0.022), hz - 0.005], [0, 0.013, 0], [0, 0, 0.011], 8), (k) => 0.0025 + 0.0035 * Math.sin(k * Math.PI), 4, SLOT.metal, () => [[J.head, 1]], { c: GOLD, closed: true }));
  const w: Weights = [[J.spine3, 0.8], [J.neck, 0.2]];
  if (kind === 'beads') {
    const cols: V3[] = [[0.62, 0.2, 0.12], [0.18, 0.27, 0.5], [0.62, 0.2, 0.12], [0.9, 0.72, 0.35]];
    for (let r = 0; r < 2; r++) for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2, rx = 0.068 + r * 0.016, p: V3 = [Math.sin(a) * rx, (1.5 - r * 0.014 - Math.cos(a) * 0.022) * K, 0.012 + Math.cos(a) * (0.062 + r * 0.016)]; o.push(tube([[p[0], p[1] - 0.005, p[2]], [p[0], p[1], p[2]], [p[0], p[1] + 0.005, p[2]]], (k) => 0.0035 + 0.003 * Math.sin(k * Math.PI), 4, SLOT.fixed, () => w, { c: cols[(i + r) % 4], cap: false })); }
  } else if (seal) { // cylinder seal on its cord
    o.push(tube([[-0.055, 1.52 * K, 0.03], [-0.03, 1.42 * K, 0.118], [0.0, 1.36 * K, 0.142], [0.035, 1.42 * K, 0.12], [0.06, 1.52 * K, 0.04]], 0.003, 4, SLOT.fixed, () => w, { c: LEATHER, cap: false }), tube([[0, 1.36 * K, 0.146], [0, 1.325 * K, 0.148]], 0.008, 6, SLOT.fixed, () => w, { c: [0.25, 0.33, 0.55] }));
  }
  return o;
}

/** Body and clothes as one mesh. */
export function dressedBody(t: Tailor, l: Lod, s: Pick<BuildSpec, 'dress' | 'shawl' | 'cloak' | 'shield' | 'sandals' | 'jewels'>): Buf {
  const { cloth, cover } = dressParts(t, l, s), K = HEIGHT[t.sex], b = t.data.meshes['body_' + t.sex][l];
  const hid = new Float32Array(vertCount(b));
  for (let v = 0; v < hid.length; v++) hid[v] = b.s[v] === SLOT.skin ? cover(b.p[v * 3] / K, b.p[v * 3 + 1] / K, b.p[v * 3 + 2] / K, mainJoint(b, v)) : -1;
  return merge(filterTris(b, (x, y, z) => hid[x] <= 0 || hid[y] <= 0 || hid[z] <= 0), wound(merge(...cloth)));
}

/** Makes every triangle face the way its normals do, so both-sided shading is right. */
export function wound(b: Buf): Buf {
  for (let t = 0; t < b.i.length; t += 3) {
    const [x, y, z] = [b.i[t] * 3, b.i[t + 1] * 3, b.i[t + 2] * 3], P = b.p, N = b.n;
    const ax = P[y] - P[x], ay = P[y + 1] - P[x + 1], az = P[y + 2] - P[x + 2], bx = P[z] - P[x], by = P[z + 1] - P[x + 1], bz = P[z + 2] - P[x + 2];
    const d = (ay * bz - az * by) * (N[x] + N[y] + N[z]) + (az * bx - ax * bz) * (N[x + 1] + N[y + 1] + N[z + 1]) + (ax * by - ay * bx) * (N[x + 2] + N[y + 2] + N[z + 2]);
    if (d < 0) { const k = b.i[t + 1]; b.i[t + 1] = b.i[t + 2]; b.i[t + 2] = k; }
  }
  return b;
}

// ── head ──

export type Hat = BuildSpec['headgear'];
/** Height of a hat's edge over the head joint, by depth. */
const hatLine = (z: number) => 0.098 + 0.22 * z;

export function hair(t: Tailor, l: Lod, style: BuildSpec['hairStyle'], beard: BuildSpec['beard'], hat: Hat): Buf {
  const M = t.data.meshes, R = t.data.rigs[t.sex].rest, hy = R[J.head * 3 + 1], hz = R[J.head * 3 + 2], o: Buf[] = [], H: Weights = [[J.head, 1]];
  const S3: Weights = [[J.spine3, 1]];
  const fall = (y: number): Weights => { const k = smooth(hy + 0.02, hy - 0.16, y); return [[J.head, 1 - k], [J.spine3, k]]; };
  const piece = (n: string) => { const b = M[`${n}_${t.sex}`]?.[l]; if (b) o.push(b); };
  switch (style) {
    case 'short': case 'covered': piece('hair_short'); break;
    case 'long': { // the length of it rests on the shoulders
      const b = M[`hair_long_${t.sex}`][l], c = { ...b, j: [...b.j], w: [...b.w] };
      for (let v = 0; v < vertCount(c); v++) { const w = fall(b.p[v * 3 + 1]); for (let k = 0; k < 4; k++) { c.j[v * 4 + k] = w[k]?.[0] ?? 0; c.w[v * 4 + k] = w[k]?.[1] ?? 0; } }
      o.push(c); break;
    }
    case 'bun':
      if (t.sex !== 'm') piece('hair_bun');
      else { piece('hair_short'); o.push(lathe([[0, -0.035], [0.035, -0.025], [0.048, 0], [0.035, 0.025], [0, 0.035]], [10, 7, 5, 4][l], SLOT.hair, [0, hy + 0.05, hz - 0.13], H)); }
      break;
    case 'braid': {
      piece(t.sex === 'm' ? 'hair_short' : 'hair_drawn');
      const N = [18, 9, 4, 3][l], P: V3[] = Array.from({ length: N + 1 }, (_, i) => { const k = i / N; return [0.01 * Math.sin(k * 3), hy + 0.05 - k * 0.42, hz - 0.115 - 0.035 * Math.sin(k * Math.PI * 0.7) - 0.02 * k]; });
      o.push(tube(P, (k) => (0.024 - 0.011 * k) * (l === 0 ? 1 + 0.22 * Math.abs(Math.sin(k * 26)) : 1), [8, 6, 4, 3][l], SLOT.hair, (_k, p) => (p[1] > hy - 0.02 ? H : p[1] < hy - 0.14 ? S3 : fall(p[1])))); break;
    }
    case 'abbuttu': { // shaven but for one long lock: the form is unknown, the name is not
      const P: V3[] = [[-0.02, hy + 0.195, hz - 0.03], [-0.05, hy + 0.2, hz - 0.06], [-0.085, hy + 0.15, hz - 0.085], [-0.1, hy + 0.06, hz - 0.07], [-0.1, hy - 0.03, hz - 0.05], [-0.095, hy - 0.1, hz - 0.04]];
      o.push(tube(l > 1 ? [P[0], P[2], P[5]] : P, (k) => 0.012 + 0.02 * Math.sin(Math.min(1, k * 1.3 + 0.15) * Math.PI) ** 0.7 * (1 - k * 0.45), [8, 6, 4, 3][l], SLOT.hair, () => H));
      if (l < 2) o.push(tube([[-0.05, hy + 0.206, hz - 0.055], [-0.066, hy + 0.188, hz - 0.075]], 0.034, 8, SLOT.fixed, () => H, { c: CORD }));
      break;
    }
    default: break;
  }
  let h = merge(...o);
  // Nothing stands up under a hat.
  if (hat === 'cap' || hat === 'helmet' || hat === 'turban') h = filterTris(h, (a, b, c) => [a, b, c].some((v) => h.p[v * 3 + 1] - hy < hatLine(h.p[v * 3 + 2] - hz) + 0.012));
  if (beard !== 'none' && t.sex === 'm') h = merge(h, M[`beard_${beard}_m`][l]);
  return wound(h);
}

export function headgear(t: Tailor, l: Lod, hat: Hat): Buf {
  const base = t.data.meshes['body_' + t.sex][Math.min(l, 2)], R = t.data.rigs[t.sex].rest, K = HEIGHT[t.sex], hy = R[J.head * 3 + 1], hz = R[J.head * 3 + 2], H: Weights = [[J.head, 1]];
  const skull: Field = (_x, y, z, j) => (j === J.head ? y * K - hy - hatLine(z * K - hz) : -1);
  // the outline of the head at the hat's edge
  const edge = (n: number, lift: number, out: number): V3[] => Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2; let r = 0;
    for (let v = 0; v < vertCount(base); v++) if (base.j[v * 4] === J.head && base.s[v] === SLOT.skin) { const x = base.p[v * 3], y = base.p[v * 3 + 1] - hy, z = base.p[v * 3 + 2] - hz; if (Math.abs(y - hatLine(z) - lift) < 0.03) r = Math.max(r, x * Math.sin(a) + z * Math.cos(a)); }
    const z = Math.cos(a) * (r + out); return [Math.sin(a) * (r + out), hy + hatLine(z) + lift, hz + z];
  });
  const N = [22, 12, 8, 6][l], sides = [7, 5, 4, 3][l];
  switch (hat) {
    case 'cap': return wound(merge(shell(t, base, { cut: skull, off: 0.02, slot: SLOT.cloth2, iters: 2 }), tube(edge(N, 0.008, 0.018), 0.014, sides, SLOT.trim, () => H, { closed: true, ell: 0.5 })));
    case 'turban': // the round cap with a deep rolled brim
      return wound(merge(shell(t, base, { cut: (x, y, z, j) => skull(x, y, z, j) - 0.03, off: 0.016, slot: SLOT.cloth, iters: 3 }), tube(edge(N, 0.022, 0.017), 0.03, sides, SLOT.cloth, () => H, { closed: true, ell: 0.7 }), ...(l < 2 ? [tube(edge(N, 0.056, 0.012), 0.016, sides, SLOT.trim, () => H, { closed: true })] : [])));
    case 'helmet': {
      const s = shell(t, base, { cut: skull, off: 0.018, slot: SLOT.metal, iters: 3 });
      deform(s, ([x, y, z]) => { const k = Math.max(0, y - hy - 0.15); return [x * (1 - k * 2.2), y + k * 0.9, hz + (z - hz) * (1 - k * 2.2)]; });
      return wound(merge(tint(s, [0.5, 0.34, 0.22]), tube(edge(N, 0.008, 0.018), 0.015, sides, SLOT.fixed, () => H, { closed: true, ell: 0.45, c: LEATHER })));
    }
    case 'headband': return l === 3 ? emptyBuf() : wound(tube(edge(N, 0.024, 0.015), 0.013, sides, SLOT.trim, () => H, { closed: true, ell: 0.4 }));
    case 'veil': {
      const face: Field = (x, y, z, j) => (j === J.head ? (z * K - hz > -0.02 ? (Math.hypot(x * K / 0.077, (y * K - hy - 0.05) / 0.118) - 1) * 0.07 : 0.06) : -1);
      const sh = shell(t, base, { cut: face, limit: (_x, y) => y * K - hy + 0.005, off: 0.03, slot: SLOT.cloth2, iters: 4 });
      for (let v = 0; v < vertCount(sh); v++) sh.uv[v * 2 + 1] += 0.2; // borders only down the free edges
      const b = emptyBuf(), S = [20, 12, 7, 5][l], rows: [number, number, number, number][] = [[0.09, 0.103, 0.125, 1.15], [0.02, 0.108, 0.12, 1.1], [-0.06, 0.12, 0.115, 1.25], [-0.13, 0.17, 0.125, 1.5], [-0.17, 0.225, 0.14, 1.6], [-0.27, 0.25, 0.165, 1.35], [-0.4, 0.235, 0.18, 1.0]];
      const use = l > 1 ? [rows[1], rows[3], rows[6]] : rows;
      for (const [y, rx, rz, half] of use) for (let q = 0; q <= S; q++) {
        const e = (q / S) * 2 - 1, a = Math.PI + e * (half + 0.45), f = 1 + 0.03 * Math.sin(q * 2.1) * smooth(0, -0.2, y), k = smooth(0.0, -0.14, y);
        addVert(b, [Math.sin(a) * rx * f, hy + y, hz + Math.cos(a) * rz * f + 0.008], [0, 0, 1], a * 0.2, (1 - Math.abs(e)) * 0.3, SLOT.cloth2, [[J.head, 1 - k], [J.spine3, k]]);
      }
      const W = S + 1;
      for (let r = 0; r < use.length - 1; r++) for (let q = 0; q < S; q++) { const a = r * W + q, d = a + W; b.i.push(a, d, a + 1, a + 1, d, d + 1); }
      computeNormals(b);
      return wound(merge(sh, b));
    }
    default: return emptyBuf();
  }
}

// ── loads ──

export type Load = BuildSpec['carries'] | 'pole' | 'stool';
/** Drawn about the socket it hangs on (see Poser.carry); sack and net are placed on the back in rest-pose coordinates. */
export function load(l: Lod, what: Load, seed: number): Buf {
  const S: Weights = [[J.sockR, 1]], w = () => S, n = [10, 7, 5, 4][l], m = [16, 10, 7, 5][l], v = seed % 3;
  switch (what) {
    case 'staff': return wound(merge(tube([[0, -1.14, 0], [0.006, -0.4, 0.004], [0, 0.42, 0]], (k) => 0.013 + 0.003 * k, n, SLOT.fixed, w, { c: WOOD }), lathe([[0, -0.02], [0.021, -0.012], [0.024, 0.004], [0, 0.022]], n, SLOT.fixed, [0, 0.43, 0], S, [0.36, 0.24, 0.15])));
    case 'pole': return wound(tube([[0, -2.1, 0], [0.01, 0, 0], [0, 1.9, 0]], 0.019, n, SLOT.fixed, w, { c: [0.55, 0.42, 0.26] }));
    case 'spear': return wound(merge(tube([[0, -1.14, 0], [0, 0.78, 0]], 0.013, n, SLOT.fixed, w, { c: WOOD }), tube([[0, 0.72, 0], [0, 0.8, 0], [0, 0.86, 0], [0, 1.02, 0]], (k) => [0.016, 0.014, 0.03, 0.002][Math.round(k * 3)], 6, SLOT.metal, w, { c: BRONZE, ell: 0.35 })));
    case 'stick': return wound(tube([[0, -0.1, 0], [0.01, 0.3, 0.005], [0, 0.68, 0]], (k) => 0.013 + 0.007 * k, n, SLOT.fixed, w, { c: WOOD }));
    case 'hoe': return wound(merge(tube([[0, -0.3, 0], [0, 1.0, 0]], 0.015, n, SLOT.fixed, w, { c: WOOD }), box([0.11, 0.025, 0.2], [0, 0.98, 0.09], SLOT.metal, S, [0.55, 0.36, 0.2], 0.004)));
    case 'basket': {
      const p: [number, number][] = [[0, 0], [0.13, 0.002], [0.17, 0.06], [0.2, 0.15], [0.21, 0.2], [0.195, 0.2], [0.18, 0.14]];
      const fill = v === 0 ? merge(...[[-0.06, 0.05], [0.07, 0.02], [-0.01, -0.08], [0.02, 0.1]].map(([x, z], i) => box([0.15, 0.06, 0.1], [x, 0.2 + (i % 2) * 0.03, z], SLOT.fixed, S, [0.62, 0.47, 0.32]))) : lathe([[0.19, 0.16], [0.13, 0.215], [0.06, 0.235], [0, 0.24]], m, SLOT.fixed, [0, 0, 0], S, v === 1 ? [0.75, 0.6, 0.33] : [0.35, 0.17, 0.1]);
      return wound(merge(lathe(p, m, SLOT.reed, [0, 0.02, 0], S, REED), fill, ...(l < 2 ? [tube(ringPath([0, 0.215, 0], [0.203, 0, 0], [0, 0, 0.203], m), 0.011, 5, SLOT.fixed, w, { c: [0.6, 0.47, 0.28], closed: true }), tube(ringPath([0, 0.1, 0], [0.188, 0, 0], [0, 0, 0.188], m), 0.006, 4, SLOT.fixed, w, { c: [0.5, 0.36, 0.2], closed: true }), tube(ringPath([0, 0.006, 0], [0.07, 0, 0], [0, 0, 0.07], 10), 0.022, 5, SLOT.fixed, w, { c: [0.75, 0.68, 0.55], closed: true })] : [])));
    }
    case 'jar': {
      const p: [number, number][] = [[0, 0], [0.045, 0.004], [0.09, 0.06], [0.128, 0.15], [0.132, 0.2], [0.11, 0.26], [0.06, 0.305], [0.048, 0.33], [0.056, 0.37], [0.07, 0.385], [0.058, 0.383], [0.04, 0.33]];
      return wound(merge(lathe(l > 1 ? p.filter((_, i) => i % 2 === 0 || i === 9) : p, m, SLOT.fixed, [0, 0, 0], S, v ? CLAY : [0.62, 0.42, 0.3]), ...(l < 2 ? [tube(ringPath([0, 0.245, 0], [0.1195, 0, 0], [0, 0, 0.1195], m), 0.004, 4, SLOT.fixed, w, { c: [0.35, 0.22, 0.15], closed: true })] : [])));
    }
    case 'tablet': return wound(merge(box([0.075, 0.105, 0.02], [0, 0, 0], SLOT.fixed, S, [0.66, 0.5, 0.36], 0.007), ...(l < 2 ? [tube([[-0.1, 0.02, 0.0], [-0.02, 0.02, 0.05], [0.02, 0.02, 0.075]].map(([x, y, z]) => [x - 0.03, y + 0.02, z + 0.0] as V3), 0.004, 4, SLOT.fixed, w, { c: REED })] : [])));
    case 'sack': {
      const b = lathe([[0, -0.23], [0.12, -0.21], [0.17, -0.1], [0.165, 0.04], [0.12, 0.15], [0.05, 0.21], [0.03, 0.24], [0.055, 0.28], [0, 0.285]], m, SLOT.fixed, [0, 0, 0], S, [0.63, 0.53, 0.38]);
      deform(b, ([x, y, z]) => { const c = Math.cos(0.75), s = Math.sin(0.75), X = x + 0.012 * Math.sin(y * 40 + x * 30), Y = y, Z = z * 0.85; return [-0.12 + X, 1.44 + Y * c + Z * s * 0.6, -0.23 + Y * s + Z * c]; });
      return wound(b);
    }
    case 'net': {
      const o: Buf[] = [], P: V3[] = [[0.1, 1.05, 0.19], [0.13, 1.3, 0.18], [0.14, 1.48, 0.1], [0.14, 1.555, 0.0], [0.13, 1.48, -0.12], [0.11, 1.25, -0.2], [0.1, 0.95, -0.2]];
      o.push(tube(P, (k) => 0.035 + 0.03 * Math.sin(k * Math.PI * 5) ** 2 + (k < 0.1 || k > 0.9 ? 0.02 : 0), n, SLOT.fixed, w, { c: CORD, ell: 0.6 }));
      if (l < 2) for (let i = 0; i < 7; i++) o.push(tube([[0.05 + i * 0.022, 1.08, 0.215], [0.045 + i * 0.024, 0.9 - (i % 3) * 0.05, 0.225]], 0.005, 3, SLOT.fixed, w, { c: [0.5, 0.4, 0.27], cap: false }), lathe([[0, -0.012], [0.011, 0], [0, 0.012]], 5, SLOT.fixed, [0.045 + i * 0.024, 0.9 - (i % 3) * 0.05, 0.225], S, CLAY));
      return wound(merge(...o));
    }
    case 'stool': {
      const G: Weights = [[J.ground, 1]], g = () => G, o: Buf[] = [box([0.36, 0.035, 0.3], [0, 0.4, -0.08], SLOT.reed, G, REED, 0.012)];
      if (l < 3) for (const x of [-0.15, 0.15]) for (const z of [-0.2, 0.04]) o.push(tube([[x * 1.06, 0, z * 1.05 - 0.002], [x, 0.39, z]], 0.014, 5, SLOT.fixed, g, { c: WOOD }));
      return wound(merge(...o));
    }
    default: return emptyBuf();
  }
}
