import type { Vec3 } from '../core/api';
import { angleDiff } from './flee';

/** Walking along the points of a street path: a donkey called by the whistle, or going home. */
export interface Follow { points: Vec3[]; i: number; done: boolean }
export function newFollow(points: Vec3[]): Follow { return { points, i: 0, done: points.length === 0 }; }

/** Returns the speed actually gone. Stops `stop` metres short of the last point. */
export function followStep(p: { x: number; z: number; yaw: number }, f: Follow, speed: number, stop: number, dt: number): number {
  if (f.done) return 0;
  let t = f.points[f.i]!;
  let d = Math.hypot(t.x - p.x, t.z - p.z);
  while (f.i < f.points.length - 1 && d < 1.4) { t = f.points[++f.i]!; d = Math.hypot(t.x - p.x, t.z - p.z); }
  if (f.i === f.points.length - 1 && d <= stop) { f.done = true; return 0; }
  const want = Math.atan2(-(t.x - p.x), -(t.z - p.z));
  const off = angleDiff(want, p.yaw);
  p.yaw += Math.max(-4 * dt, Math.min(4 * dt, off));
  const v = speed * Math.max(0.15, Math.cos(Math.min(1.5, Math.abs(off))));
  p.x += -Math.sin(p.yaw) * v * dt; p.z += -Math.cos(p.yaw) * v * dt;
  return v;
}

/** Cut the corners a street path makes at its ends: go straight to the furthest point in view, and leave it when the goal is in view. */
export function shorten(points: readonly Vec3[], from: { x: number; z: number }, to: Vec3, clear: (a: { x: number; z: number }, b: { x: number; z: number }) => boolean): Vec3[] {
  let i = 0;
  for (let k = Math.min(points.length - 1, 5); k > 0; k--) if (clear(from, points[k]!)) { i = k; break; }
  let j = points.length;
  for (let k = Math.max(i, points.length - 5); k < points.length; k++) if (clear(points[k]!, to)) { j = k + 1; break; }
  return [...points.slice(i, j), { ...to }];
}
