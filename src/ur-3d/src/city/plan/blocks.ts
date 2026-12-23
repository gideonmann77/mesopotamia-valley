import { sin as msin, cos as mcos, atan2 as matan2, atan as matan } from './maths';
import type { Door } from '../../core/api';
import type { Rng } from '../../core/rng';
import { segDist, len, area, centroid, clamp, corners, cross, dist, Hash, inside, lerp, projT, rectOverlap, rectSegDist, toLocal, toWorld, type P, type Rect } from './geom';
import type { Face, Network, PolyEdge } from './network';

/**
 * Lanes and houses. A face of the main network is cut in two again and again by winding
 * lanes until the pieces are one or two houses deep; each piece is then packed with houses
 * standing wall to wall along its lanes (docs/v2/city.md §5–6).
 */
export type SizeClass = 'linear' | 'court' | 'large' | 'commercial';
export interface Style {
  /** Straight, square streets (the new quarter, the kārum). */
  grid: boolean;
  /** A block is cut while it is deeper than `deep` or longer than `long`. */
  deep: number; long: number;
  /** Lane widths, first cut to last. */
  lanes: [number, number, number];
  /** Weights of linear, court, large plots. */
  mix: [number, number, number];
  /** Chance that a deep block keeps its middle and is reached by a blind alley. */
  blind: number;
}
export const STYLES: Record<string, Style> = {
  dense: { grid: false, deep: 29, long: 76, lanes: [3, 2.8, 2.5], mix: [0.16, 0.62, 0.24], blind: 0.75 },
  poor: { grid: false, deep: 27, long: 74, lanes: [3.2, 2.8, 2.5], mix: [0.22, 0.64, 0.17], blind: 0.7 },
  good: { grid: false, deep: 30, long: 76, lanes: [3.2, 3, 2.6], mix: [0.12, 0.66, 0.26], blind: 0.6 },
  villa: { grid: true, deep: 36, long: 82, lanes: [5.5, 5, 5], mix: [0.08, 0.4, 0.52], blind: 0 },
  quay: { grid: true, deep: 40, long: 70, lanes: [4, 4, 3.5], mix: [0, 0.35, 0.65], blind: 0 },
};

export interface Lot { r: Rect; cls: SizeClass; block: number; door: Door; /** Kept to one storey (houses against the bank). */ low?: true; /** A lean-to in an odd corner. */ shed?: true }
export interface Block { face: Face; id: number; district: string; c: P; area: number }
/** A round open place in the lanes. */
export interface Square { c: P; r: number }

// ── cutting ──

interface Box { ux: number; uz: number; u0: number; u1: number; v0: number; v1: number }
function boxAlong(v: readonly P[], ux: number, uz: number): Box {
  let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
  for (const q of v) {
    const u = q.x * ux + q.z * uz, w = -q.x * uz + q.z * ux;
    if (u < u0) u0 = u; if (u > u1) u1 = u; if (w < v0) v0 = w; if (w > v1) v1 = w;
  }
  return { ux, uz, u0, u1, v0, v1 };
}
/** The tightest box with a side along one of the polygon's edges; its u axis is the long one. */
function tightBox(v: readonly P[]): Box {
  let best: Box | null = null, ba = Infinity;
  for (let i = 0; i < v.length; i++) {
    const a = v[i]!, b = v[(i + 1) % v.length]!, l = dist(a, b);
    if (l < 3) continue;
    const q = boxAlong(v, (b.x - a.x) / l, (b.z - a.z) / l), A = (q.u1 - q.u0) * (q.v1 - q.v0);
    if (A < ba) { ba = A; best = q; }
  }
  const b = best ?? boxAlong(v, 1, 0);
  return b.u1 - b.u0 >= b.v1 - b.v0 ? b : boxAlong(v, -b.uz, b.ux);
}

function hit(f: Face, o: P, dx: number, dz: number): { i: number; q: P; d: number } | null {
  let best: { i: number; q: P; d: number } | null = null;
  const far = { x: o.x + dx * 3000, z: o.z + dz * 3000 };
  for (let i = 0; i < f.v.length; i++) {
    const c = cross(o, far, f.v[i]!, f.v[(i + 1) % f.v.length]!);
    if (c && (!best || c.t * 3000 < best.d)) best = { i, d: c.t * 3000, q: { x: lerp(o.x, far.x, c.t), z: lerp(o.z, far.z, c.t) } };
  }
  return best;
}
/** Distance along the boundary from a hit to the nearer real corner. */
function cornerGap(f: Face, h: { i: number; q: P }): number {
  const n = f.v.length, bend = (k: number) => {
    const a = f.v[(k + n - 1) % n]!, b = f.v[k]!, c = f.v[(k + 1) % n]!;
    return Math.abs(msin(matan2(c.z - b.z, c.x - b.x) - matan2(b.z - a.z, b.x - a.x))) > 0.35;
  };
  const j = (h.i + 1) % n;
  return Math.min(bend(h.i) ? dist(f.v[h.i]!, h.q) : 99, bend(j) ? dist(f.v[j]!, h.q) : 99);
}

function cut(net: Network, f: Face, width: number, dir: P, frac: number, box: Box, st: Style, r: Rng): [Face, Face] | null {
  let best: { h1: { i: number; q: P }; h2: { i: number; q: P }; score: number } | null = null;
  const alongU = Math.abs(dir.x * box.ux + dir.z * box.uz) < 0.7; // the cut runs across the box
  for (let k = 0; k < 7; k++) {
    const fr = clamp(frac + (k ? r.range(-0.1, 0.1) : 0), 0.2, 0.8);
    const u = alongU ? lerp(box.u0, box.u1, fr) : (box.u0 + box.u1) / 2, w = alongU ? (box.v0 + box.v1) / 2 : lerp(box.v0, box.v1, fr);
    let o = { x: u * box.ux - w * box.uz, z: u * box.uz + w * box.ux };
    if (!inside(f.v, o.x, o.z)) {
      // A crooked piece of land: start from wherever along the cut there is land.
      const on = [0.35, 0.65, 0.2, 0.8, 0.1, 0.9].map((q) => { const U = alongU ? u : lerp(box.u0, box.u1, q), W = alongU ? lerp(box.v0, box.v1, q) : w; return { x: U * box.ux - W * box.uz, z: U * box.uz + W * box.ux }; }).find((q) => inside(f.v, q.x, q.z));
      if (!on) continue;
      o = on;
    }
    const turn = st.grid ? 0 : r.range(-0.16, 0.16), c = mcos(turn), s = msin(turn);
    const dx = dir.x * c - dir.z * s, dz = dir.x * s + dir.z * c;
    const h1 = hit(f, o, dx, dz), h2 = hit(f, o, -dx, -dz);
    if (!h1 || !h2 || h1.i === h2.i) continue;
    const score = Math.min(cornerGap(f, h1), 12) + Math.min(cornerGap(f, h2), 12) - Math.abs(fr - frac) * 30 - k * 0.2;
    if (!best || score > best.score) best = { h1, h2, score };
  }
  if (!best || best.score < 4) return null;
  const { h1, h2 } = best;
  // The lane bends on its way.
  const L = dist(h1.q, h2.q), n = st.grid ? 0 : Math.floor(L / 15), mid: P[] = [];
  const nx = -(h2.q.z - h1.q.z) / L, nz = (h2.q.x - h1.q.x) / L;
  for (let tries = 0, amp = Math.min(5, L * 0.07); tries < 3 && n > 0; tries++, amp *= 0.4) {
    mid.length = 0;
    const bow = r.range(-1, 1) * amp;
    for (let k = 1; k <= n; k++) {
      const t = k / (n + 1), off = bow * msin(t * Math.PI) + r.range(-0.42, 0.42) * amp;
      mid.push({ x: lerp(h1.q.x, h2.q.x, t) + nx * off, z: lerp(h1.q.z, h2.q.z, t) + nz * off });
    }
    const line = [h1.q, ...mid, h2.q];
    let ok = mid.every((m) => inside(f.v, m.x, m.z));
    for (let k = 0; ok && k + 1 < line.length; k++) for (let i = 0; ok && i < f.v.length; i++) {
      if ((k === 0 && i === h1.i) || (k + 2 === line.length && i === h2.i)) continue;
      if (cross(line[k]!, line[k + 1]!, f.v[i]!, f.v[(i + 1) % f.v.length]!)) ok = false;
    }
    if (ok) break;
    mid.length = 0;
  }
  const n1 = net.join(f.edges[h1.i]!.e, h1.q), n2 = net.join(f.edges[h2.i]!.e, h2.q);
  if (n1 === n2) return null;
  const chain = [n1, ...mid.map((m) => net.node(m, 0.01)), n2], q1 = h1.q, q2 = h2.q;
  const kind = width >= 3.6 ? 'street' : 'lane';
  const ids: number[] = [];
  for (let k = 0; k + 1 < chain.length; k++) ids.push(net.edge(chain[k]!, chain[k + 1]!, width, kind));
  const lane: PolyEdge[] = ids.map((e) => ({ hw: width / 2, e }));
  const walk = (from: { i: number; q: P }, to: { i: number }, v: P[], e: PolyEdge[]) => {
    v.push(from.q); e.push(f.edges[from.i]!);
    for (let i = (from.i + 1) % f.v.length; ; i = (i + 1) % f.v.length) { v.push(f.v[i]!); e.push(f.edges[i]!); if (i === to.i) break; }
  };
  const A: Face = { v: [], edges: [] }, B: Face = { v: [], edges: [] };
  walk(h1, h2, A.v, A.edges); A.v.push(q2, ...[...mid].reverse()); A.edges.push(...[...lane].reverse());
  walk(h2, h1, B.v, B.edges); B.v.push(q1, ...mid); B.edges.push(...lane);
  return [A, B];
}

/** Cut a face into blocks. */
export function cutFace(net: Network, face: Face, st: Style, r: Rng, out: Face[], level = 0): void {
  const b = tightBox(face.v), long = b.u1 - b.u0, deep = b.v1 - b.v0, A = area(face.v);
  const lane = st.lanes[Math.min(2, level < 2 ? 0 : level < 4 ? 1 : 2)]!;
  if (A < 420 || level > 11) { out.push(face); return; }
  const alley = st.blind > 0 && deep > 36 && deep < 52 && long > 34 && long < 72 && r.chance(st.blind);
  if ((deep <= st.deep + 4 && long <= st.long) || alley) { out.push(face); return; }
  const across = { x: -b.uz, z: b.ux }, along = { x: b.ux, z: b.uz };
  // Aim for pieces two houses deep.
  const lengthwise = deep > st.deep + 4 && (long < deep * 1.35 || (deep < st.deep * 2.3 && long < st.long * 1.15));
  const first = lengthwise ? along : across, second = lengthwise ? across : along;
  for (const dir of [first, second, first]) {
    const parts = cut(net, face, lane, dir, st.grid ? 0.5 : r.range(0.4, 0.6), b, st, r);
    if (parts && Math.min(area(parts[0].v), area(parts[1].v)) > 150) {
      cutFace(net, parts[0], st, r, out, level + 1);
      cutFace(net, parts[1], st, r, out, level + 1);
      return;
    }
  }
  out.push(face);
}

// ── packing ──

/** The face drawn in from its lanes, in the frame (u along `rot`), as edges. */
function inset(f: Face, pad: number): P[] {
  const n = f.v.length, out: P[] = [];
  for (let i = 0; i < n; i++) {
    const a = f.v[(i + n - 1) % n]!, b = f.v[i]!, c = f.v[(i + 1) % n]!;
    const h1 = f.edges[(i + n - 1) % n]!.hw + pad, h2 = f.edges[i]!.hw + pad;
    const l1 = dist(a, b) || 1, l2 = dist(b, c) || 1;
    const d1 = { x: (b.x - a.x) / l1, z: (b.z - a.z) / l1 }, d2 = { x: (c.x - b.x) / l2, z: (c.z - b.z) / l2 };
    // Inward normals of a clockwise ring.
    const n1 = { x: -d1.z, z: d1.x }, n2 = { x: -d2.z, z: d2.x };
    const den = d1.x * d2.z - d1.z * d2.x;
    if (Math.abs(den) < 0.12) { const h = Math.max(h1, h2); out.push({ x: b.x + (n1.x + n2.x) / 2 * h, z: b.z + (n1.z + n2.z) / 2 * h }); continue; }
    const p1 = { x: b.x + n1.x * h1, z: b.z + n1.z * h1 }, p2 = { x: b.x + n2.x * h2, z: b.z + n2.z * h2 };
    const t = ((p2.x - p1.x) * d2.z - (p2.z - p1.z) * d2.x) / den;
    out.push({ x: p1.x + d1.x * t, z: p1.z + d1.z * t });
  }
  return out;
}

export interface Packer { net: Network; squares: Square[]; keep: Rect[]; /** All final street segments, for the last check. */ streets: { a: P; b: P; hw: number }[]; hash: Hash }

/** How far a ray along +v and -v from the spine runs inside the ring over the whole column [u0, u1]. */
function reach(q: readonly P[], u0: number, u1: number, vc: number): [number, number] | null {
  if (!inside(q, (u0 + u1) / 2, vc)) return null;
  let lo = -Infinity, hi = Infinity;
  for (let i = 0; i < q.length; i++) {
    let a = q[i]!, b = q[(i + 1) % q.length]!;
    if (a.x > b.x) [a, b] = [b, a];
    if (b.x <= u0 || a.x >= u1) continue;
    const at = (u: number) => (b.x - a.x < 1e-9 ? a.z : lerp(a.z, b.z, (u - a.x) / (b.x - a.x)));
    const z0 = at(Math.max(u0, a.x)), z1 = b.x - a.x < 1e-9 ? b.z : at(Math.min(u1, b.x));
    if ((z0 - vc) * (z1 - vc) <= 0) return null;
    if (z0 < vc) lo = Math.max(lo, z0, z1); else hi = Math.min(hi, z0, z1);
  }
  return lo === -Infinity || hi === Infinity ? null : [lo, hi];
}

/** Nothing already stands here: no street, open place or reserved building. */
export function isClear(pk: Packer, x: Rect): boolean {
  const R = len(x.hx, x.hz) + 5;
  for (const k of pk.keep) if (rectOverlap(x, k) > 0.01) return false;
  for (const sq of pk.squares) if (Math.abs(sq.c.x - x.x) < R + sq.r && Math.abs(sq.c.z - x.z) < R + sq.r && rectSegDist(x, sq.c, sq.c) < sq.r) return false;
  let ok = true;
  pk.hash.query(x.x - R, x.z - R, x.x + R, x.z + R, (i) => { if (ok) { const g = pk.streets[i]!; if (segDist(g.a, g.b, x.x, x.z) < R - 5 + g.hw && rectSegDist(x, g.a, g.b) < g.hw - 0.05) ok = false; } });
  return ok;
}
export type Side = 'v+' | 'v-' | 'u+' | 'u-';
/** A door on the given face (v = local z, u = local x), if a street lies before it. */
export function doorOn(pk: Packer, x: Rect, side: Side, r: Rng, width = 1, max = 5.6): Door | null {
  const onV = side[0] === 'v', h = onV ? x.hx : x.hz, off = r.range(-1, 1) * Math.max(0, h - 1.3), sg = side[1] === '+' ? 1 : -1;
  for (const o of [off, 0, h - 1, 1 - h]) {
    const d = onV ? toWorld(x, o, sg * x.hz) : toWorld(x, sg * x.hx, o);
    let bd = Infinity;
    pk.hash.query(d.x - max, d.z - max, d.x + max, d.z + max, (i) => {
      const g = pk.streets[i]!, t = projT(g.a, g.b, d.x, d.z), qx = lerp(g.a.x, g.b.x, t), qz = lerp(g.a.z, g.b.z, t), l = toLocal(x, qx, qz);
      // The street must lie on this side of the wall.
      if ((onV ? l.z * sg - x.hz : l.x * sg - x.hx) > 0.3) bd = Math.min(bd, len(qx - d.x, qz - d.z));
    });
    if (bd <= max) {
      const f = onV ? x.rot - (sg * Math.PI) / 2 : x.rot + (sg > 0 ? 0 : Math.PI);
      return { x: d.x, z: d.z, facing: matan2(msin(f), mcos(f)), width, open: false };
    }
  }
  return null;
}
/** The largest rectangle up to w × d standing square to the block round its middle, clear of its lanes. */
export function bigRect(pk: Packer, f: Face, w: number, d: number): Rect | null {
  const b = tightBox(f.v), ring = inset(f, 0.3), g = centroid(ring), rot = -matan2(b.uz, b.ux);
  for (let k = 1; k > 0.45; k -= 0.06) {
    for (const [ox, oz] of [[0, 0], [3, 0], [-3, 0], [0, 3], [0, -3]] as const) {
      const x: Rect = { x: g.x + ox, z: g.z + oz, hx: (w * k) / 2, hz: (d * k) / 2, rot };
      if (corners(x).every((c) => inside(ring, c.x, c.z)) && isClear(pk, x)) return x;
    }
  }
  return null;
}

/** A plot of exactly w × d, square to its block, as near to `at` as one can be had with a door on a lane. */
export function exactRect(pk: Packer, blocks: readonly Block[], at: P, w: number, d: number, r: Rng): { x: Rect; b: Block; door: Door } | null {
  let best: { x: Rect; b: Block; door: Door } | null = null, bd = Infinity;
  for (const b of [...blocks].sort((p, q) => dist(p.c, at) - dist(q.c, at)).slice(0, 14)) {
    const box = tightBox(b.face.v), ring = inset(b.face, 0.12), rot = -matan2(box.uz, box.ux);
    for (const turn of [0, 1]) {
      const hx = (turn ? d : w) / 2, hz = (turn ? w : d) / 2;
      for (let u = box.u0 + hx; u <= box.u1 - hx; u += 1) for (let v = box.v0 + hz; v <= box.v1 - hz; v += 1) {
        const c = { x: u * box.ux - v * box.uz, z: u * box.uz + v * box.ux }, l = dist(c, at);
        if (l >= bd) continue;
        const x: Rect = { ...c, hx: w / 2, hz: d / 2, rot: rot + (turn ? Math.PI / 2 : 0) };
        if (!corners(x).every((q) => inside(ring, q.x, q.z)) || !isClear(pk, x)) continue;
        const door = (['v-', 'v+', 'u+', 'u-'] as Side[]).map((sd) => doorOn(pk, x, sd, r, 1.1)).find((q) => q);
        if (door) { best = { x, b, door }; bd = l; }
      }
    }
  }
  return best;
}

/** Party walls close up: a house beside a slot too narrow for anyone grows out to its neighbour or its lane. */
export function closeUp(pk: Packer, blocks: readonly Block[], lots: Lot[]): void {
  const h = new Hash(12), GROW = 2.4;
  lots.forEach((l, i) => h.addRect(i, { ...l.r, hx: l.r.hx + GROW, hz: l.r.hz + GROW }));
  lots.forEach((l, i) => {
    if (l.low) return;
    const near = new Set<number>();
    const R = len(l.r.hx, l.r.hz) + GROW; h.query(l.r.x - R, l.r.z - R, l.r.x + R, l.r.z + R, (j) => { if (j !== i) near.add(j); });
    const face = blocks[l.block]!.face.v;
    const ok = (x: Rect) => { for (const j of near) if (rectOverlap(lots[j]!.r, x) > 0.004) return false; return corners(x).every((q) => inside(face, q.x, q.z)) && isClear(pk, x); };
    for (const [ax, sg] of [['x', 1], ['x', -1], ['z', 1], ['z', -1]] as const) {
      const hk = ax === 'x' ? 'hx' : 'hz', front = toLocal(l.r, l.door.x, l.door.z);
      if (Math.abs(front[ax] - sg * l.r[hk]) < 0.05) continue; // not the door's own wall
      const grown = (g: number): Rect => ({ ...l.r, ...toWorld(l.r, ax === 'x' ? (sg * g) / 2 : 0, ax === 'z' ? (sg * g) / 2 : 0), [hk]: l.r[hk] + g / 2 });
      if (2 * l.r[hk] > 16 || !ok(grown(0.03))) continue;
      let lo = 0.03, hi = GROW;
      if (ok(grown(hi))) continue; // open ground, not a slot: that is a yard
      for (let k = 0; k < 7; k++) { const m = (lo + hi) / 2; if (ok(grown(m))) lo = m; else hi = m; }
      if (lo > 0.05) l.r = grown(lo);
    }
  });
}

/** Small houses squeezed into the odd corners the rows left, square to their lane. */
export function infill(pk: Packer, blocks: Block[], lots: Lot[], r: Rng): void {
  const h = new Hash(12), n0 = pk.streets.length;
  lots.forEach((l, i) => h.addRect(i, l.r));
  const built = (x: number, z: number) => { for (const i of h.at(x, z)) { const q = toLocal(lots[i]!.r, x, z), l = lots[i]!.r; if (Math.abs(q.x) < l.hx && Math.abs(q.z) < l.hz) return true; } return false; };
  const faces = new Hash(40);
  blocks.forEach((b, i) => { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const q of b.face.v) { x0 = Math.min(x0, q.x); x1 = Math.max(x1, q.x); z0 = Math.min(z0, q.z); z1 = Math.max(z1, q.z); } faces.add(i, x0, z0, x1, z1); });
  for (let e = 0; e < n0; e++) {
    const g = pk.streets[e]!, L = dist(g.a, g.b);
    if (L < 5) continue;
    const ux = (g.b.x - g.a.x) / L, uz = (g.b.z - g.a.z) / L, rot = -matan2(uz, ux);
    for (const s of [1, -1]) for (let d = 3; d < L - 2.5; d += 1.6) {
      const at = (v: number): P => ({ x: g.a.x + ux * d - uz * s * v, z: g.a.z + uz * d + ux * s * v }), front = g.hw + 0.15, probe = at(front + 3);
      if (built(probe.x, probe.z)) { d += 1.6; continue; }
      const bi = faces.at(probe.x, probe.z).find((i) => inside(blocks[i]!.face.v, probe.x, probe.z));
      if (bi === undefined) continue;
      for (const [w, dp] of [[10, 11], [8, 9.5], [6, 9], [7, 6.5], [5, 6.6], [6.4, 5], [5, 5]] as const) {
        const c = at(front + dp / 2), x: Rect = { x: c.x, z: c.z, hx: w / 2, hz: dp / 2, rot };
        if (!corners(x).every((q) => inside(blocks[bi]!.face.v, q.x, q.z))) continue;
        let hit = false;
        h.query(x.x - 9, x.z - 9, x.x + 9, x.z + 9, (i) => { if (!hit && rectOverlap(lots[i]!.r, x) > 0) hit = true; });
        if (hit || !isClear(pk, x)) continue;
        const door = doorOn(pk, x, s > 0 ? 'v-' : 'v+', r);
        if (!door) continue;
        lots.push({ r: x, cls: 4 * x.hx * x.hz > 78 ? 'court' : 'linear', block: blocks[bi]!.id, door, ...(dp <= 6.6 ? { shed: true as const } : {}) });
        h.addRect(lots.length - 1, x);
        d += w * 0.6;
        break;
      }
    }
  }
}

export function packBlock(pk: Packer, block: Block, st: Style, r: Rng, lots: Lot[]): void {
  const f = block.face, ring = inset(f, 0.12);
  if (area(ring) < 45) return;
  // Local frame: u along the block, turned to follow its middle line.
  let box = tightBox(f.v), rot = -matan2(box.uz, box.ux);
  let q: P[] = [], u0 = 0, u1 = 0, spine = 0;
  const frame = () => {
    const c = mcos(rot), s = msin(rot);
    q = ring.map((g) => ({ x: g.x * c - g.z * s, z: g.x * s + g.z * c }));
    u0 = Infinity; u1 = -Infinity;
    for (const g of q) { u0 = Math.min(u0, g.x); u1 = Math.max(u1, g.x); }
  };
  frame();
  const middles = () => {
    const c = { x: 0, z: 0 }; const g = centroid(q); c.x = g.x; c.z = g.z;
    const m: P[] = [];
    for (let k = 1; k < 8; k++) { const u = lerp(u0, u1, k / 8), v = reach(q, u - 0.5, u + 0.5, c.z); if (v) m.push({ x: u, z: (v[0] + v[1]) / 2 }); }
    return m;
  };
  if (!st.grid) {
    const m = middles();
    if (m.length > 3) {
      let mx = 0, mz = 0, sxx = 0, sxz = 0;
      for (const g of m) { mx += g.x / m.length; mz += g.z / m.length; }
      for (const g of m) { sxx += (g.x - mx) * (g.x - mx); sxz += (g.x - mx) * (g.z - mz); }
      rot -= matan(sxz / sxx) * 0.9;
      frame();
    }
  }
  const m = middles();
  if (!m.length) { spine = centroid(q).z; } else spine = m.reduce((s, g) => s + g.z, 0) / m.length;
  const c = mcos(rot), s = msin(rot);
  const world = (u: number, v: number): P => ({ x: u * c + v * s, z: -u * s + v * c });

  const make = (a0: number, a1: number, v0: number, v1: number): Rect => ({ ...world((a0 + a1) / 2, (v0 + v1) / 2), hx: (a1 - a0) / 2, hz: (v1 - v0) / 2, rot });
  const push = (x: Rect, sides: Side[]): boolean => {
    if (!isClear(pk, x)) return false;
    for (const sd of sides) {
      const door = doorOn(pk, x, sd, r);
      if (!door) continue;
      const A = 4 * x.hx * x.hz, cls: SizeClass = A > 176 ? 'large' : A > 78 && Math.min(x.hx, x.hz) > 3.6 ? 'court' : 'linear';
      lots.push({ r: x, cls, block: block.id, door });
      return true;
    }
    return false;
  };

  /** Plots side by side from `a` to `b`; `span` gives the near and far bounds of a column. */
  const strip = (a: number, b: number, span: (x0: number, x1: number) => [number, number] | null, sides: Side[], cap: number, near: 1 | -1 | 0) => {
    for (let u = a; u < b - 3.6;) {
      const probe = span(u, Math.min(b, u + 6)), deep = probe ? probe[1] - probe[0] : 0;
      const [wl, wc, wg] = st.mix, big = deep > 12.2 ? wg : 0, roll = r() * (wl + wc + big);
      let w = roll < wl ? r.range(5, 7) : roll < wl + wc ? r.range(8.6, 12) : r.range(13, 17.5);
      if (deep < 8.5 && w < 7) w = r.range(7, 10); // shallow plots run along the lane
      const rest = b - u;
      if (rest - w < 4.6) w = rest <= 13 ? rest : rest / 2;
      let done = false;
      for (const ww of [w, w * 0.72, 5]) {
        if (ww > rest + 1e-6 || ww < 4) continue;
        const v = span(u, u + ww);
        if (!v) continue;
        let [lo, hi] = v;
        const top = ww > 12.5 ? cap + 2 : cap;
        if (hi - lo > top) { if (near >= 0) hi = near === 0 ? hi : lo + top; else lo = hi - top; }
        // Draw the front back from an open place until it is clear.
        for (let k = 0; k < 7 && hi - lo >= 6.4; k++) {
          if (push(make(u, u + ww, lo, hi), sides)) { done = true; break; }
          if (sides[0] === 'v+') hi -= 1; else lo += 1;
        }
        if (done) { u += ww; break; }
      }
      if (!done) u += 1.2;
    }
  };

  const depths = m.length ? m.map((g) => { const v = reach(q, g.x - 0.5, g.x + 0.5, g.z); return v ? v[1] - v[0] : 0; }).sort((a, b) => a - b) : [0];
  const D = depths[depths.length >> 1]!;
  const side = (vc: number) => (x0: number, x1: number): [number, number] | null => { const v = reach(q, x0, x1, vc); return v; };
  if (D <= 17.5) {
    // One house deep, open to the lane before or behind.
    const first = r.chance(0.5) ? (['v+', 'v-', 'u+', 'u-'] as const) : (['v-', 'v+', 'u-', 'u+'] as const);
    strip(u0, u1, side(spine), [...first], 18, 1);
    return;
  }
  if (D <= 33 || st.grid || u1 - u0 < 26) {
    const cap = st.grid ? 18 : 15.5, vc = spine + (st.grid ? 0 : r.range(-0.8, 0.8));
    strip(u0, u1, (a, b) => { const v = reach(q, a, b, vc); return v ? [vc, v[1]] : null; }, ['v+', 'u+', 'u-'], cap, -1);
    strip(u0, u1, (a, b) => { const v = reach(q, a, b, vc); return v ? [v[0], vc] : null; }, ['v-', 'u-', 'u+'], cap, 1);
    return;
  }
  // Deep: a blind alley up the middle, houses on both its sides, one across its end.
  const ha = r.range(0.8, 1.05), end = u1 - r.range(11, 14), vc = spine, g = hit(f, world((u0 + u1) / 2, vc), -c, s);
  if (g && !pk.keep.some((k) => rectSegDist(k, g.q, world(end - 1.2, vc)) < ha + 0.1)) {
    const n0 = pk.net.join(f.edges[g.i]!.e, g.q), start = pk.net.nodes[n0]!, stop = world(end - 1.2, vc), L = dist(start, stop), k = Math.max(1, Math.round(L / 14));
    let prev = n0;
    for (let i = 1; i <= k; i++) {
      const n = pk.net.node({ x: lerp(start.x, stop.x, i / k), z: lerp(start.z, stop.z, i / k) }, 0.01);
      pk.net.edge(prev, n, ha * 2, 'lane', undefined);
      const a = pk.net.nodes[prev]!, b = pk.net.nodes[n]!;
      pk.streets.push({ a, b, hw: ha }); pk.hash.addSeg(pk.streets.length - 1, a, b, ha);
      prev = n;
    }
  }
  const inner = clamp(D / 4 - ha / 2, 8, 11.5) + r.range(-0.6, 0.6), a1 = vc + ha + inner, a0 = vc - ha - inner;
  strip(u0, end, (a, b) => { const v = reach(q, a, b, vc); return v && v[1] >= a1 ? [vc + ha, a1] : v ? [vc + ha, v[1]] : null; }, ['v-', 'u-'], 16, 0);
  strip(u0, end, (a, b) => { const v = reach(q, a, b, vc); return v && v[0] <= a0 ? [a0, vc - ha] : v ? [v[0], vc - ha] : null; }, ['v+', 'u-'], 16, 0);
  strip(u0, u1, (a, b) => { const v = reach(q, a, b, a1); return v ? [a1, v[1]] : null; }, ['v+', 'u+', 'u-'], 16, -1);
  strip(u0, u1, (a, b) => { const v = reach(q, a, b, a0); return v ? [v[0], a0] : null; }, ['v-', 'u-', 'u+'], 16, 1);
  // Across the alley's end.
  const v = reach(q, end, u1, vc);
  if (v || u1 - end > 6) {
    for (let e = u1; e > end + 6; e -= 1) {
      if (!reach(q, end, e, vc)) continue;
      if (push(make(end, e, a0, vc), ['u+', 'u-'])) push(make(end, e, vc, a1), ['u+', 'u-']);
      else push(make(end, e, a0, a1), ['u-', 'u+']);
      break;
    }
  }
}
