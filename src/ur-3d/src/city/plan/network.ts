import { atan2 as matan2 } from './maths';
import type { StreetEdge, WaterBody } from '../../core/api';
import { corners, cross, dist, inside, Hash, lineDist, offsetLine, projT, type P, type Rect } from './geom';
import type { EdgeKind, Way } from './data';

/**
 * The street network as a planar arrangement: the main ways are laid down, cut where they
 * cross, and the land between them read off as faces. Block-cutting (blocks.ts) then adds
 * lanes to the same store.
 */
export interface Edge { a: number; b: number; width: number; kind: EdgeKind; name?: string; /** Junctions along it. */ splits: { t: number; n: number }[]; dead?: boolean }
export interface PolyEdge { /** Clear distance to keep from the edge's centre line. */ hw: number; e: number }
/** A piece of land: vertex i to i+1 is bounded by edges[i]. Runs clockwise on the map. */
export interface Face { v: P[]; edges: PolyEdge[] }

export class Network {
  readonly nodes: P[] = [];
  readonly edges: Edge[] = [];
  private near = new Hash(8);

  node(q: P, snap = 0.6): number {
    let best = -1, bd = snap;
    this.near.query(q.x - snap, q.z - snap, q.x + snap, q.z + snap, (i) => { const d = dist(this.nodes[i]!, q); if (d < bd || (d === bd && i < best)) { bd = d; best = i; } });
    if (best >= 0) return best;
    this.nodes.push({ x: q.x, z: q.z });
    this.near.add(this.nodes.length - 1, q.x, q.z, q.x, q.z);
    return this.nodes.length - 1;
  }
  edge(a: number, b: number, width: number, kind: EdgeKind, name?: string): number {
    this.edges.push({ a, b, width, kind, splits: [], ...(name ? { name } : {}) });
    return this.edges.length - 1;
  }
  /** Put a junction on an edge; returns its node. */
  join(e: number, q: P): number {
    const ed = this.edges[e]!, a = this.nodes[ed.a]!, b = this.nodes[ed.b]!, t = projT(a, b, q.x, q.z);
    const at = { x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t };
    const n = this.node(at, 1.2);
    if (n !== ed.a && n !== ed.b && !ed.splits.some((s) => s.n === n)) ed.splits.push({ t, n });
    return n;
  }
  /** Edges cut at their junctions; short doubles dropped. */
  finish(): Edge[] {
    const out: Edge[] = [], seen = new Set<number>();
    for (const e of this.edges) {
      if (e.dead) continue;
      const chain = [e.a, ...e.splits.sort((p, q) => p.t - q.t).map((s) => s.n), e.b];
      for (let i = 0; i + 1 < chain.length; i++) {
        const a = chain[i]!, b = chain[i + 1]!, k = Math.min(a, b) * 65536 + Math.max(a, b);
        if (a === b || seen.has(k)) continue;
        seen.add(k);
        out.push({ ...e, a, b, splits: [] });
      }
    }
    return out;
  }
}

/** Lay the ways, cut them at every crossing and at the water's edge, clear what does not belong. */
export function layWays(ways: Way[], water: readonly WaterBody[], cityEdge: P[], karum: P[], solid: Rect[]): { net: Network; faces: Face[] } {
  interface Seg { a: P; b: P; w: number; cuts: { t: number; q: P }[] }
  const segs: Seg[] = [];
  ways.forEach((w, wi) => {
    const l = w.closed ? [...w.line, w.line[0]!] : w.line;
    for (let i = 0; i + 1 < l.length; i++) segs.push({ a: l[i]!, b: l[i + 1]!, w: wi, cuts: [] });
  });
  const h = new Hash(40);
  segs.forEach((s, i) => h.addSeg(i, s.a, s.b, 1));
  const at = (s: Seg, t: number): P => ({ x: s.a.x + (s.b.x - s.a.x) * t, z: s.a.z + (s.b.z - s.a.z) * t });
  const done = new Set<number>();
  segs.forEach((s, i) => {
    h.query(Math.min(s.a.x, s.b.x), Math.min(s.a.z, s.b.z), Math.max(s.a.x, s.b.x), Math.max(s.a.z, s.b.z), (j) => {
      if (j <= i || done.has(i * 65536 + j)) return;
      done.add(i * 65536 + j);
      const o = segs[j]!, c = cross(s.a, s.b, o.a, o.b);
      if (c) { const q = at(s, c.t); s.cuts.push({ t: c.t, q }); o.cuts.push({ t: c.s, q }); return; }
      // Ends that stop just short of another way are joined to it.
      for (const [x, y] of [[s, o], [o, s]] as const) for (const [end, t0] of [[x.a, 0], [x.b, 1]] as const) {
        const t = projT(y.a, y.b, end.x, end.z), q = at(y, t);
        if (dist(q, end) < 1) { y.cuts.push({ t, q: end }); x.cuts.push({ t: t0, q: end }); }
      }
    });
  });
  // The water's edge, a little back from the brink, so that bridges start on firm ground.
  const shores = water.map((w) => offsetLine(w.outline, areaSign(w.outline) * 3, true));
  // Footpaths go round what stands on the wall.
  const bars = solid.map((r) => corners({ ...r, hx: r.hx + 1.7, hz: r.hz + 1.7 }));
  for (const s of segs) for (const shore of ways[s.w]!.water === 'gap' ? [...shores, ...bars, karum] : [...shores, ...(ways[s.w]!.country ? [karum] : [])]) for (let k = 0, j = shore.length - 1; k < shore.length; j = k++) {
    const c = cross(s.a, s.b, shore[j]!, shore[k]!);
    if (!c) continue;
    // Where two waters meet, the way over both is one bridge.
    const q = at(s, c.t);
    if (!shores.includes(shore) || !water.some((w) => inside(w.outline, q.x, q.z) || lineDist(w.outline, q.x, q.z, true) < 2)) s.cuts.push({ t: c.t, q });
  }
  const net = new Network(), wayOf: number[] = [], pairs = new Map<number, number>();
  for (const s of segs) {
    const way = ways[s.w]!;
    const chain = [net.node(s.a), ...s.cuts.sort((p, q) => p.t - q.t).map((c) => net.node(c.q)), net.node(s.b)];
    for (let i = 0; i + 1 < chain.length; i++) {
      const a = chain[i]!, b = chain[i + 1]!;
      if (a === b) continue;
      const A = net.nodes[a]!, B = net.nodes[b]!, mx = (A.x + B.x) / 2, mz = (A.z + B.z) / 2;
      const wet = water.some((w) => inside(w.outline, mx, mz) && (way.water === 'gap' || dist(A, B) > 1));
      if (way.water === 'gap' && (wet || bars.some((o) => inside(o, mx, mz)))) continue;
      if (way.country && (inside(cityEdge, mx, mz) || inside(karum, mx, mz))) continue;
      const k = Math.min(a, b) * 65536 + Math.max(a, b), old = pairs.get(k);
      if (old !== undefined) { if (net.edges[old]!.width < way.width) net.edges[old]!.width = way.width; continue; }
      const bridge = wet;
      pairs.set(k, net.edge(a, b, bridge ? Math.min(way.width, 5) : way.width, bridge ? 'bridge' : way.kind, way.name));
      wayOf.push(s.w);
    }
  }
  // Trim loose ends back to the last junction.
  const deg = new Int32Array(net.nodes.length);
  for (const e of net.edges) { deg[e.a]!++; deg[e.b]!++; }
  for (let again = true; again;) {
    again = false;
    net.edges.forEach((e, i) => {
      const w = ways[wayOf[i]!]!;
      if (e.dead || w.country || w.loose || (deg[e.a]! > 1 && deg[e.b]! > 1)) return;
      e.dead = true; deg[e.a]!--; deg[e.b]!--; again = true;
    });
  }
  return { net, faces: readFaces(net) };
}
const areaSign = (o: readonly P[]) => {
  let s = 0;
  for (let i = 0, j = o.length - 1; i < o.length; j = i++) s += o[j]!.x * o[i]!.z - o[i]!.x * o[j]!.z;
  return s > 0 ? 1 : -1;
};

/** The bounded faces of the arrangement, loose ends ignored. */
function readFaces(net: Network): Face[] {
  const alive = net.edges.map((e) => !e.dead);
  const deg = new Int32Array(net.nodes.length);
  net.edges.forEach((e, i) => { if (alive[i]) { deg[e.a]!++; deg[e.b]!++; } });
  for (let again = true; again;) {
    again = false;
    net.edges.forEach((e, i) => { if (alive[i] && (deg[e.a] === 1 || deg[e.b] === 1)) { alive[i] = false; deg[e.a]!--; deg[e.b]!--; again = true; } });
  }
  // Half-edges: 2i runs a→b, 2i+1 runs b→a. Round each node, sort by angle.
  const out: number[][] = net.nodes.map(() => []);
  const from = (h: number) => (h & 1 ? net.edges[h >> 1]!.b : net.edges[h >> 1]!.a);
  const to = (h: number) => (h & 1 ? net.edges[h >> 1]!.a : net.edges[h >> 1]!.b);
  const ang = (h: number) => { const a = net.nodes[from(h)]!, b = net.nodes[to(h)]!; return matan2(b.z - a.z, b.x - a.x); };
  net.edges.forEach((_, i) => { if (alive[i]) { out[from(2 * i)]!.push(2 * i); out[from(2 * i + 1)]!.push(2 * i + 1); } });
  const place = new Map<number, number>();
  for (const l of out) { l.sort((p, q) => ang(p) - ang(q)); l.forEach((h, i) => place.set(h, i)); }
  const seen = new Set<number>(), faces: Face[] = [];
  for (const start of place.keys()) {
    if (seen.has(start)) continue;
    const v: P[] = [], edges: PolyEdge[] = [];
    let h = start;
    do {
      seen.add(h);
      const e = net.edges[h >> 1]!;
      v.push({ ...net.nodes[from(h)]! }); edges.push({ hw: e.width / 2, e: h >> 1 });
      const ring = out[to(h)]!;
      h = ring[(place.get(h ^ 1)! + ring.length - 1) % ring.length]!; // the next one anticlockwise: keeps the face on one side
    } while (h !== start);
    let s = 0;
    for (let i = 0, j = v.length - 1; i < v.length; j = i++) s += v[j]!.x * v[i]!.z - v[i]!.x * v[j]!.z;
    if (s > 20) faces.push({ v, edges });
  }
  return faces;
}

export type { StreetEdge };
