import type { Building, CityApi, Game, Vec2, Vec3 } from '../core/api';

/** Places worked out from the plan at run time: no job holds a coordinate. */

export const flat = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
export const far3 = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
/** The yaw that looks from a to b. */
export const yawTo = (a: Vec2, b: Vec2) => Math.atan2(-(b.x - a.x), -(b.z - a.z));

/** The nearest open ground to a point; `k` spreads several people round it,
 * the tens farther out. */
export function spot(city: CityApi, p: Vec2, k = 0): Vec3 {
  for (let ring = 0; ring < 12; ring++) {
    const r = k ? 1.1 + Math.floor(k / 10) * 2.2 + ring * 0.6 : ring * 0.7, n = r === 0 ? 1 : 10;
    for (let i = 0; i < n; i++) {
      const w = ((i * 3 + k * 7) % 10) * (Math.PI / 5), x = p.x + Math.cos(w) * r, z = p.z + Math.sin(w) * r;
      if (city.walkable(x, z)) return { x, y: city.heightAt(x, z), z };
    }
  }
  const n = city.nearestNode(p.x, p.z);
  return { x: n.x, y: city.heightAt(n.x, n.z), z: n.z };
}

/** In front of a place's door, or at the place itself when it is open ground. */
export function door(g: Game, place: string, k = 0): Vec3 {
  const at = g.city.place(place);
  if (at) return spot(g.city, at.anchor, k);
  const l = g.city.landmark(place.replace(/^place\./, ''));
  if (l) return spot(g.city, l, k);
  const h = g.city.plan.buildings[g.city.plan.home];
  return spot(g.city, h ?? g.city.plan.start, k);
}

/** In front of a building's door. */
export function front(g: Game, b: Building, k = 0): Vec3 {
  const d = b.doors[0];
  return spot(g.city, d ? { x: d.x + Math.cos(d.facing) * 1.2, z: d.z - Math.sin(d.facing) * 1.2 } : b, k);
}
export const named = (city: CityApi, name: RegExp): Building | null => city.plan.buildings.find((b) => name.test(b.name ?? '')) ?? null;

const world = (b: Building, ox: number, oz: number): Vec2 => ({
  x: b.x + ox * Math.cos(b.rot) + oz * Math.sin(b.rot), z: b.z - ox * Math.sin(b.rot) + oz * Math.cos(b.rot),
});

/**
 * A spot inside a building: in its court if it has one, else on its roof. `ox`, `oz` in -1..1
 * across the court. The floor is asked of the physics when it is near enough to be built.
 */
export function court(g: Game, b: Building, ox = 0, oz = 0): Vec3 {
  const c = b.court, q = c ? world(b, c.ox + ox * Math.max(0, c.hx - 0.7), c.oz + oz * Math.max(0, c.hz - 0.7)) : world(b, ox * b.hx * 0.5, oz * b.hz * 0.5);
  return { ...q, y: floor(g, q, c ? b.baseY : b.baseY + b.height, b.baseY + b.height + 2.5) };
}

/** What one would stand on at (x, z), looking down from `from`; `guess` while nothing is built there. */
export function floor(g: Game, q: Vec2, guess: number, from: number): number {
  if (flat(q, g.player.position) > 45) return guess;
  const hit = g.physics.raycast?.({ x: q.x, y: from, z: q.z }, { x: 0, y: -1, z: 0 }, from - guess + 1.5, 1 /* Layer.World */);
  return hit ? hit.point.y : guess;
}

/** The way through the streets, ends included. */
export function way(city: CityApi, from: Vec3, to: Vec3): Vec3[] {
  const p = city.findPath(from, to)?.points;
  if (!p || p.length < 2) return [{ ...from }, { ...to }];
  const last = p[p.length - 1]!;
  return flat(last, to) > 0.5 ? [...p, { ...to }] : p;
}
export function ways(city: CityApi, ...stops: Vec3[]): Vec3[] {
  const out: Vec3[] = [];
  for (let i = 1; i < stops.length; i++) out.push(...way(city, stops[i - 1]!, stops[i]!).slice(i > 1 ? 1 : 0));
  return out;
}

/**
 * A course through these stops by the wide streets only, for things that cannot turn on the spot: it
 * passes by the stops, never up to their doors, and takes a street a second time only when there is no other.
 */
export function circuit(city: CityApi, stops: Vec2[], width = 3.8): Vec3[] {
  const N = city.plan.nodes, out = new Map<number, { to: number; w: number; key: string }[]>(), used = new Set<string>();
  for (const e of city.plan.edges) {
    if (e.width < width || e.kind === 'stair') continue;
    // The wider the better; but a quay is as wide as what lies on it leaves.
    const w = flat(N[e.a]!, N[e.b]!) * (e.kind === 'quay' ? 1.5 : 1 + 0.12 * Math.max(0, 7 - e.width)), key = `${e.a}-${e.b}`;
    for (const [a, b] of [[e.a, e.b], [e.b, e.a]] as const) { const l = out.get(a) ?? []; l.push({ to: b, w, key }); out.set(a, l); }
  }
  const nearest = (p: Vec2) => { let b = -1, d = Infinity; for (const i of out.keys()) { const q = flat(N[i]!, p); if (q < d) { d = q; b = i; } } return b; };
  const at = stops.map(nearest), line = [at[0]!];
  for (let i = 1; i < at.length; i++) {
    const dist = new Map([[at[i - 1]!, 0]]), from = new Map<number, { a: number; key: string }>(), open = new Set([at[i - 1]!]), done = new Set<number>();
    while (open.size) {
      let u = -1; for (const o of open) if (u < 0 || dist.get(o)! < dist.get(u)!) u = o;
      open.delete(u); done.add(u);
      if (u === at[i]) break;
      for (const e of out.get(u) ?? []) {
        const d = dist.get(u)! + e.w * (used.has(e.key) ? 30 : 1);
        if (!done.has(e.to) && d < (dist.get(e.to) ?? Infinity)) { dist.set(e.to, d); from.set(e.to, { a: u, key: e.key }); open.add(e.to); }
      }
    }
    const leg: number[] = [];
    for (let u = at[i]!; u !== at[i - 1]; ) { const f = from.get(u); if (!f) return ways(city, ...stops.map((p) => ({ ...p, y: city.heightAt(p.x, p.z) }))); leg.push(u); used.add(f.key); u = f.a; }
    line.push(...leg.reverse());
  }
  // Where two streets meet there are often two nodes a step apart: one is enough.
  return line.filter((n, i) => i === 0 || i === line.length - 1 || flat(N[n]!, N[line[i - 1]!]!) > 3).map((i) => ({ x: N[i]!.x, y: city.heightAt(N[i]!.x, N[i]!.z), z: N[i]!.z }));
}

export function lengthOf(p: Vec3[]): number { let l = 0; for (let i = 1; i < p.length; i++) l += flat(p[i - 1]!, p[i]!); return l; }

/** The point `d` metres along a way, and which way it runs there. */
export function along(p: Vec3[], d: number): Vec3 & { yaw: number } {
  let left = Math.max(0, d);
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!, b = p[i]!, l = flat(a, b);
    if (left <= l || i === p.length - 1) {
      const t = l < 1e-6 ? 1 : Math.min(1, left / l);
      return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t, yaw: l < 1e-6 ? 0 : yawTo(a, b) };
    }
    left -= l;
  }
  return { ...p[0]!, yaw: 0 };
}

export function nearestBuilding(city: CityApi, p: Vec2, test: (b: Building) => boolean): Building | null {
  let best: Building | null = null, bd = Infinity;
  for (const b of city.plan.buildings) { const d = flat(b, p); if (d < bd && test(b)) { bd = d; best = b; } }
  return best;
}

/** Outside and inside of the breach nearest a point: through the wall and down to the ditch. */
export function breach(city: CityApi, near: Vec2): { inside: Vec3; outside: Vec3 } | null {
  const l = [...city.plan.wall.breaches].sort((a, b) => flat(a, near) - flat(b, near))[0];
  if (!l) return null;
  const n = city.plan.wall.line; // the centre of the city is near enough the mean of its wall
  const c = { x: n.reduce((s, q) => s + q.x, 0) / (n.length || 1), z: n.reduce((s, q) => s + q.z, 0) / (n.length || 1) };
  const d = flat(l, c) || 1, ux = (l.x - c.x) / d, uz = (l.z - c.z) / d;
  return { inside: spot(city, { x: l.x - ux * 22, z: l.z - uz * 22 }), outside: spot(city, { x: l.x + ux * 22, z: l.z + uz * 22 }) };
}

/**
 * A run over the roofs from a roof: a way of one-metre steps that leaps at least one gap and
 * ends `min`–`max` metres on, with a neighbour's court at its foot if there is one.
 */
export interface RoofRun { points: Vec3[]; leaps: number; end: Building | null }
/** What stands on a roof at a point: its height and whether it is a parapet; null where nothing is built yet. */
export type Probe = (x: number, z: number, roof: number) => { y: number; parapet: boolean } | null;
export function probe(g: Game): Probe {
  return (x, z, roof) => {
    const h = g.physics.raycast?.({ x, y: roof + 2.4, z }, { x: 0, y: -1, z: 0 }, 9, 1);
    if (!h || h.tag?.part === undefined) return null;
    return { y: h.point.y, parapet: h.tag.part === 'parapet' };
  };
}
export function roofRun(city: CityApi, from: Vec3, min = 35, max = 75, look?: Probe): RoofRun | null {
  const R = max + 6, W = 2 * R + 1, start = city.buildingAt(from.x, from.z);
  const ys = new Float32Array(W * W).fill(NaN), at = (i: number, j: number) => ({ x: from.x + (i - R), z: from.z + (j - R) });
  const roof = (i: number, j: number): number => {
    if (i < 0 || j < 0 || i >= W || j >= W) return -Infinity;
    const k = i * W + j;
    if (Number.isNaN(ys[k]!)) {
      const { x, z } = at(i, j), b = city.buildingAt(x, z), y = city.topAt(x, z);
      const B = b >= 0 ? city.plan.buildings[b]! : null;
      ys[k] = B && !B.ruined && B.access !== 'sacred' && y > B.baseY + 2 ? y : -Infinity;
      // Not over a stair-well, nor through a drying-rack.
      if (look && ys[k]! > -Infinity && (i !== R || j !== R)) for (const [ex, ez] of [[0, 0], [0.4, 0], [-0.4, 0], [0, 0.4], [0, -0.4]] as const) { const h = look(x + ex, z + ez, y); if (h && !h.parapet && Math.abs(h.y - y) > 0.45 && city.buildingAt(x + ex, z + ez) === b) { ys[k] = -Infinity; break; } }
    }
    return ys[k]!;
  };
  /** Sides from which one would fall: a runner keeps off the brink. */
  const edges = (i: number, j: number, y: number) => +(roof(i + 1, j) < y - 1.2) + +(roof(i - 1, j) < y - 1.2) + +(roof(i, j + 1) < y - 1.2) + +(roof(i, j - 1) < y - 1.2);
  const cost = new Float32Array(W * W).fill(Infinity), prev = new Int32Array(W * W).fill(-1), leap = new Uint8Array(W * W);
  const heap: [number, number][] = [], push = (c: number, k: number) => {
    let i = heap.length; heap.push([c, k]);
    while (i > 0) { const p = (i - 1) >> 1; if (heap[p]![0] <= heap[i]![0]) break; [heap[p], heap[i]] = [heap[i]!, heap[p]!]; i = p; }
  }, pop = () => {
    const top = heap[0]!, last = heap.pop()!;
    if (heap.length) { heap[0] = last; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= heap.length) break; if (c + 1 < heap.length && heap[c + 1]![0] < heap[c]![0]) c++; if (heap[i]![0] <= heap[c]![0]) break; [heap[c], heap[i]] = [heap[i]!, heap[c]!]; i = c; } }
    return top;
  };
  const s = R * W + R;
  if (!(roof(R, R) > -Infinity)) return null;
  cost[s] = 0; push(0, s);
  let best = -1, score = -Infinity;
  while (heap.length) {
    const [c, k] = pop();
    if (c > cost[k]! + 1e-3) continue;
    const i = Math.floor(k / W), j = k % W, y = roof(i, j), p = at(i, j), d = Math.hypot(i - R, j - R);
    if (c > max * 1.6) break;
    if (d >= min * 0.6 && c >= min && c <= max && leap[k]) {
      const b = city.plan.buildings[city.buildingAt(p.x, p.z)]!;
      const open = b.court && b.id !== start && Math.min(b.court.hx, b.court.hz) > 1.2 ? 1 : 0;
      const q = open * 40 + Math.min(leap[k]!, 2) * 12 - Math.abs(c - (min + max) / 2) * 0.3 + d * 0.2;
      if (q > score) { score = q; best = k; }
    }
    for (let a = 0; a < 8; a++) {
      const dx = [1, 1, 0, -1, -1, -1, 0, 1][a]!, dz = [0, 1, 1, 1, 0, -1, -1, -1][a]!, L = Math.hypot(dx, dz);
      const go = (n: number, extra: number, jump: number) => {
        const ii = i + dx * n, jj = j + dz * n, y2 = roof(ii, jj);
        if (!(y2 > -Infinity) || Math.abs(y2 - y) > (jump ? 0.7 : 0.9)) return false;
        const kk = ii * W + jj, nc = c + n * L + extra + Math.abs(y2 - y) * 2 + (jump ? 0 : 1.5 * edges(ii, jj, y2));
        if (nc < cost[kk]! - 1e-3) { cost[kk] = nc; prev[kk] = k; leap[kk] = Math.min(9, leap[k]! + jump); push(nc, kk); }
        return true;
      };
      if (go(1, 0, 0)) continue;
      // Over a lane: from the edge to the other side, no farther than a man can jump.
      for (let n = 2; n * L <= 4.3; n++) { if (roof(i + dx * (n - 1), j + dz * (n - 1)) > y + 0.5) break; if (go(n, 3, 1)) break; }
    }
  }
  if (best < 0) return null;
  const cells: number[] = [];
  for (let k = best; k >= 0; k = prev[k]!) cells.push(k);
  cells.reverse();
  const pts = cells.map((k) => { const i = Math.floor(k / W), j = k % W; return { ...at(i, j), y: roof(i, j) }; });
  // Leave out what lies on a straight and level stretch.
  const points = pts.filter((q, i) => {
    const a = pts[i - 1], b = pts[i + 1];
    if (!a || !b) return true;
    return Math.abs((q.x - a.x) - (b.x - q.x)) > 0.01 || Math.abs((q.z - a.z) - (b.z - q.z)) > 0.01 || Math.abs(q.y - a.y) > 0.01 || Math.abs(b.y - q.y) > 0.01;
  });
  if (look) hurdle(points, look);
  const e = points[points.length - 1]!, end = city.plan.buildings[city.buildingAt(e.x, e.z)] ?? null;
  return { points, leaps: leap[best]!, end };
}

/** Put a hop into a way over the roofs wherever a parapet crosses it. */
function hurdle(points: Vec3[], look: Probe) {
  for (let i = points.length - 1; i > 0; i--) {
    const a = points[i - 1]!, b = points[i]!, l = flat(a, b), add: Vec3[] = [];
    let last = -9;
    for (let d = 0.2; d < l; d += 0.12) {
      const t = d / l, x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t, y = a.y + (b.y - a.y) * t, h = look(x, z, y);
      if (!h?.parapet || h.y < y + 0.15 || d - last < 1) continue;
      const from = Math.max(-0.7, last + 0.95 - d); last = d;
      const p = (dd: number, yy: number) => { const q = Math.min(1, Math.max(0, (d + dd) / l)); return { x: a.x + (b.x - a.x) * q, z: a.z + (b.z - a.z) * q, y: yy }; };
      add.push(p(from, a.y), p(0.14, h.y), p(0.95, b.y));
    }
    points.splice(i, 0, ...add);
  }
  for (let i = points.length - 1; i > 0; i--) if (far3(points[i]!, points[i - 1]!) < 0.12) points.splice(i, 1);
}
