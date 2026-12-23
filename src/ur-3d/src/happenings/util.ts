import type { CityApi, Game, Vec2, Vec3 } from '../core/api';

export const flat = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
/** The yaw that looks from a to b. */
export const yawTo = (a: Vec2, b: Vec2) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
export const between = (h: number, a: number, b: number) => (a <= b ? h >= a && h < b : h >= a || h < b);
export const ground = (c: CityApi, x: number, z: number): Vec3 => ({ x, y: c.heightAt(x, z), z });
export const clamp = (v: number, a: number, b: number) => (v < a ? a : v > b ? b : v);

/** Open ground at a point or as near it as can be; `k` places several people round it. */
export function standAt(c: CityApi, p: Vec2, k = 0, reach = 7): Vec3 {
  for (let ring = 0; ring < 10; ring++) {
    const r = k ? 1.1 + ring * 0.6 : (ring * reach) / 10, n = r === 0 ? 1 : 10;
    for (let i = 0; i < n; i++) {
      const w = ((i * 3 + k * 7) % 10) * (Math.PI / 5), x = p.x + Math.cos(w) * r, z = p.z + Math.sin(w) * r;
      if (c.walkable(x, z)) return ground(c, x, z);
    }
  }
  const n = c.nearestNode(p.x, p.z);
  return ground(c, n.x, n.z);
}
/** The nearest dry bank: walkable() alone also says yes to water one can wade in. */
export function bankAt(c: CityApi, p: Vec2, reach = 30): Vec3 | null {
  for (let r = 0; r <= reach; r += 1) for (let i = 0; i < 16; i++) {
    const x = p.x + Math.cos(i * 0.3927) * r, z = p.z + Math.sin(i * 0.3927) * r, w = c.waterAt(x, z);
    if (c.walkable(x, z) && (!w || c.heightAt(x, z) > w.level + 0.02)) return ground(c, x, z);
  }
  return null;
}
/** The way there by the streets, both ends included. */
export function wayTo(c: CityApi, a: Vec2, b: Vec2): Vec3[] | null {
  const p = c.findPath(a, b)?.points;
  if (!p || p.length < 2) return null;
  const e = p[p.length - 1]!;
  return flat(e, b) > 0.4 ? [...p, ground(c, b.x, b.z)] : p;
}
/** Is the straight line between them open to someone on foot? */
export function clearWay(c: CityApi, a: Vec2, b: Vec2): boolean {
  const d = flat(a, b), n = Math.ceil(d / 0.6);
  for (let i = 1; i < n; i++) if (!c.walkable(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
  return true;
}

/** Could the player be looking at this spot? */
export function inView(g: Game, p: Vec3, range = 75, cone = 0.55): boolean {
  const e = g.player.eye ?? g.player.position, dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz);
  if (d > range) return false;
  if (d < 3) return true;
  const f = g.player.forward(), l = Math.hypot(f.x, f.z) || 1;
  return (dx * f.x + dz * f.z) / (d * l) > cone && openLine(g, e, p, d);
}
/** Nothing solid between the player's eyes and a person's chest there. */
export function openLine(g: Game, e: Vec3, p: Vec3, d = Math.hypot(p.x - e.x, p.z - e.z)): boolean {
  const dy = p.y + 1.2 - e.y, l = Math.hypot(d, dy);
  return l < 1 || !g.physics.raycast(e, { x: (p.x - e.x) / l, y: dy / l, z: (p.z - e.z) / l }, l - 0.6, 1 /* Layer.World */);
}

/** Where a named place is: before its door, or the open place itself. Null if this city has none. */
export function spotOf(g: Pick<Game, 'city'>, place: string): Vec3 | null {
  const c = g.city, p = c.place(place);
  if (p) return standAt(c, p.anchor);
  const l = c.landmark(place.replace(/^place\./, '')), a = l ?? c.plan.anchors.find((q) => q.place === place);
  return a ? standAt(c, a, 0, 14) : null;
}
