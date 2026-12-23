import type { Vec2, Vec3 } from '../core/api';
import { flat } from './util';

/** How far along a closed course each runner is. Pure. */
export function lengthOf(p: readonly Vec2[]): number { let l = 0; for (let i = 1; i < p.length; i++) l += flat(p[i - 1]!, p[i]!); return l; }

/** The point `d` metres along. */
export function along(p: readonly Vec3[], d: number): Vec3 {
  let left = Math.max(0, d);
  for (let i = 1; i < p.length; i++) {
    const a = p[i - 1]!, b = p[i]!, l = flat(a, b);
    if (left <= l || i === p.length - 1) { const t = l < 1e-6 ? 1 : Math.min(1, left / l); return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, z: a.z + (b.z - a.z) * t }; }
    left -= l;
  }
  return { ...p[0]! };
}

/** The posts he must pass, evenly along the course; the last is the finish. */
export function posts(p: readonly Vec3[], every = 32): Vec3[] {
  const l = lengthOf(p), n = Math.max(3, Math.round(l / every));
  return Array.from({ length: n }, (_, i) => along(p, (l * (i + 1)) / n));
}

/** Progress of one runner: a post counts only when the one before it has been passed. */
export class Runner {
  next = 0;
  constructor(readonly posts: readonly Vec3[], private reach = 4.5) {}
  /** Returns true when a post was passed now. */
  at(p: Vec2): boolean { const q = this.posts[this.next]; if (!q || flat(q, p) > this.reach) return false; this.next++; return true; }
  get done() { return this.next >= this.posts.length; }
  /** Posts passed and the part of the way to the next: comparable between runners. */
  score(p: Vec2): number { const q = this.posts[this.next]; if (!q) return this.posts.length; const from = this.posts[this.next - 1] ?? this.posts[this.posts.length - 1]!; const l = flat(from, q) || 1; return this.next + Math.min(0.99, Math.max(0, 1 - flat(p, q) / l)); }
}
export const place = (mine: number, rivals: readonly number[]) => 1 + rivals.filter((r) => r > mine).length;
