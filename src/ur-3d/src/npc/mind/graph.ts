import type { CityPlan, Vec2, Vec3 } from '../../core/api';

/** The street graph as adjacency lists, for running away (city.findPath does the rest). */
export class StreetGraph {
  private adj: number[][];
  private byId = new Map<number, number>();
  readonly size: number;
  private grid = new Map<number, number[]>();

  constructor(private plan: Pick<CityPlan, 'nodes' | 'edges'>) {
    const n = plan.nodes.length;
    this.size = n;
    this.adj = Array.from({ length: n }, () => []);
    plan.nodes.forEach((q, i) => {
      this.byId.set(q.id, i);
      const k = key(q.x, q.z);
      const c = this.grid.get(k);
      if (c) c.push(i); else this.grid.set(k, [i]);
    });
    for (const e of plan.edges) {
      const a = this.byId.get(e.a), b = this.byId.get(e.b);
      if (a === undefined || b === undefined || a === b) continue;
      this.adj[a]!.push(b); this.adj[b]!.push(a);
    }
  }

  /** Index of the nearest node that has a street, preferring one that is not toward the threat. */
  private start(from: Vec2, threat: Vec2): number {
    let best = -1, bs = Infinity;
    const d0 = Math.hypot(from.x - threat.x, from.z - threat.z);
    for (let r = 0; r <= 3 && (best < 0 || r < 2); r++) {
      const cx = Math.floor(from.x / CELL), cz = Math.floor(from.z / CELL);
      for (let x = cx - r; x <= cx + r; x++) for (let z = cz - r; z <= cz + r; z++) {
        if (r > 0 && Math.max(Math.abs(x - cx), Math.abs(z - cz)) !== r) continue;
        for (const i of this.grid.get(x * 65536 + z) ?? []) {
          if (!this.adj[i]!.length) continue;
          const q = this.plan.nodes[i]!;
          const d = Math.hypot(q.x - from.x, q.z - from.z);
          const away = Math.hypot(q.x - threat.x, q.z - threat.z);
          const s = d + (d > 1.5 && away < d0 ? 40 : 0);
          if (s < bs) { bs = s; best = i; }
        }
      }
    }
    return best;
  }

  /**
   * Streets away from a threat: looks `depth` corners ahead and takes the way whose end is
   * farthest from the threat while never passing close by it. Null when there is no graph here.
   */
  fleePath(from: Vec2, threat: Vec2, depth = 6): Vec3[] | null {
    const s = this.start(from, threat);
    if (s < 0) return null;
    const nodes = this.plan.nodes;
    const dist = (i: number) => Math.hypot(nodes[i]!.x - threat.x, nodes[i]!.z - threat.z);
    const stack: number[] = [s];
    let best: number[] = [s], bestScore = -Infinity;
    let budget = 500;
    const walk = (len: number, nearest: number) => {
      const here = stack[stack.length - 1]!;
      if (budget-- <= 0) return;
      const score = dist(here) - Math.max(0, 8 - nearest) * 8 + Math.min(len, 60) * 0.05;
      if (score > bestScore) { bestScore = score; best = stack.slice(); }
      if (stack.length > depth) return;
      const d = dist(here);
      const nexts = this.adj[here]!;
      for (const n of nexts) {
        if (stack.includes(n)) continue;
        const dn = dist(n);
        // Doubling back toward the threat is worth it only early on, out of a dead end.
        if (dn < d - 2 && stack.length > 2) continue;
        // Distance from the threat to the street itself, not only its corner.
        const near = segDist(nodes[here]!, nodes[n]!, threat);
        stack.push(n);
        walk(len + Math.hypot(nodes[n]!.x - nodes[here]!.x, nodes[n]!.z - nodes[here]!.z), Math.min(nearest, near));
        stack.pop();
      }
    };
    walk(0, Math.max(8, segDist(from, nodes[s]!, threat)));
    const out: Vec3[] = [{ x: from.x, y: nodes[s]!.y, z: from.z }];
    for (const i of best) { const q = nodes[i]!; if (Math.hypot(q.x - from.x, q.z - from.z) > 0.5 || out.length > 1) out.push({ x: q.x, y: q.y, z: q.z }); }
    return out;
  }
}

const CELL = 24;
const key = (x: number, z: number) => Math.floor(x / CELL) * 65536 + Math.floor(z / CELL);

export function segDist(a: Vec2, b: Vec2, p: Vec2): number {
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz;
  const t = l2 > 0 ? Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)) : 0;
  return Math.hypot(a.x + dx * t - p.x, a.z + dz * t - p.z);
}
