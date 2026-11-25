// A* for click-to-walk (docs/client/README.md §6): 8-way moves, a diagonal only when both
// orthogonal tiles are free; slow tiles cost double. Pure.

import { canWalk, stepCost, type Grid, type Pt } from "./grid.ts";

/** Steps from start (exclusive) to goal (inclusive), or null when unreachable. */
/** The steps from `start` to `goal` (the start tile itself is not included); null if unreachable. */
export function findPath(g: Grid, start: Pt, goal: Pt, inside: string | null, maxNodes = 6000): Pt[] | null {
  if (!canWalk(g, goal.x, goal.y, inside)) return null;
  if (start.x === goal.x && start.y === goal.y) return [];
  const W = g.w;
  const key = (x: number, y: number) => y * W + x;
  const gScore = new Map<number, number>([[key(start.x, start.y), 0]]);
  const came = new Map<number, number>();
  const h = (x: number, y: number) => {
    const dx = Math.abs(x - goal.x), dy = Math.abs(y - goal.y);
    return Math.max(dx, dy) + 0.414 * Math.min(dx, dy);
  };
  // small binary heap of [f, key]
  const heap: [number, number][] = [[h(start.x, start.y), key(start.x, start.y)]];
  const push = (it: [number, number]) => {
    heap.push(it);
    let i = heap.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (heap[p][0] <= heap[i][0]) break;
      [heap[p], heap[i]] = [heap[i], heap[p]];
      i = p;
    }
  };
  const pop = () => {
    const top = heap[0];
    const last = heap.pop()!;
    if (heap.length) {
      heap[0] = last;
      let i = 0;
      for (;;) {
        const l = 2 * i + 1, r = l + 1;
        let m = i;
        if (l < heap.length && heap[l][0] < heap[m][0]) m = l;
        if (r < heap.length && heap[r][0] < heap[m][0]) m = r;
        if (m === i) break;
        [heap[m], heap[i]] = [heap[i], heap[m]];
        i = m;
      }
    }
    return top;
  };
  const closed = new Set<number>();
  let expanded = 0;
  while (heap.length && expanded < maxNodes) {
    const [, k] = pop();
    if (closed.has(k)) continue;
    closed.add(k);
    expanded++;
    const x = k % W, y = (k - x) / W;
    if (x === goal.x && y === goal.y) {
      const out: Pt[] = [];
      let c = k;
      while (c !== key(start.x, start.y)) {
        out.push({ x: c % W, y: Math.floor(c / W) });
        c = came.get(c)!;
      }
      return out.reverse();
    }
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const nx = x + dx, ny = y + dy;
      if (!canWalk(g, nx, ny, inside)) continue;
      if (dx && dy && !(canWalk(g, x + dx, y, inside) && canWalk(g, x, y + dy, inside))) continue;
      const nk = key(nx, ny);
      if (closed.has(nk)) continue;
      const cost = (gScore.get(k) ?? 0) + stepCost(g, nx, ny) * (dx && dy ? 1.414 : 1);
      if (cost < (gScore.get(nk) ?? Infinity)) {
        gScore.set(nk, cost);
        came.set(nk, k);
        push([cost + h(nx, ny), nk]);
      }
    }
  }
  return null;
}
