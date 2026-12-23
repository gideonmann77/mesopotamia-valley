import type { Building, CityApi, Game, Npc, NpcId, SpawnNpc, Vec2, Vec3 } from '../core/api';

/** Small things every pursuit needs. Places are worked out from the plan at run time; nothing here holds a coordinate. */

export const flat = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.z - b.z);
export const far3 = (a: Vec3, b: Vec3) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
export const ease = (t: number) => { const k = clamp(t, 0, 1); return k * k * (3 - 2 * k); };
/** The yaw that looks from a to b. */
export const yawTo = (a: Vec2, b: Vec2) => Math.atan2(-(b.x - a.x), -(b.z - a.z));
export const wrap = (a: number) => { a %= Math.PI * 2; return a > Math.PI ? a - Math.PI * 2 : a < -Math.PI ? a + Math.PI * 2 : a; };

/** A point given in a building's own frame. */
export const world = (b: { x: number; z: number; rot: number }, ox: number, oz: number): Vec2 => ({
  x: b.x + ox * Math.cos(b.rot) + oz * Math.sin(b.rot), z: b.z - ox * Math.sin(b.rot) + oz * Math.cos(b.rot),
});
export const inCourt = (b: Building, ox: number, oz: number, room = 0) => !!b.court && Math.abs(ox - b.court.ox) < b.court.hx + room && Math.abs(oz - b.court.oz) < b.court.hz + room;

/** The nearest open ground to a point, itself first. */
export function openNear(city: CityApi, p: Vec2, max = 9): Vec3 | null {
  for (let r = 0; r <= max; r += 0.7) for (let i = 0; i < (r ? 10 : 1); i++) {
    const w = i * Math.PI / 5, x = p.x + Math.cos(w) * r, z = p.z + Math.sin(w) * r;
    if (city.walkable(x, z) && !city.waterAt(x, z)) return { x, y: city.heightAt(x, z), z };
  }
  return null;
}

/** What one would stand on at (x, z), looking down from `from`; null while nothing is built there. */
export function standOn(g: Game, x: number, z: number, from: number, reach: number): number | null {
  const h = g.physics.raycast?.({ x, y: from, z }, { x: 0, y: -1, z: 0 }, reach, 1 /* Layer.World */);
  return h ? h.point.y : null;
}

/**
 * People who are only there while the player is about: made when he comes within `near`, sent
 * away when he is beyond `far`. One who has been struck down or set running is left to himself.
 */
export class Extras {
  private ids = new Map<string, NpcId>();
  constructor(private game: Game) {}
  put(key: string, def: SpawnNpc, anim = 'idle', face = def.yaw): Npc {
    const have = this.get(key);
    if (have) return have;
    const n = this.game.npcs.spawn({ ...def, scripted: true, pinned: true });
    if (n) { this.ids.set(key, n.id); this.game.npcs.order(n.id, { kind: 'stay', anim, ...(face === undefined ? {} : { face }) }); }
    return n;
  }
  get(key: string): Npc | null { const id = this.ids.get(key); return id === undefined ? null : this.game.npcs.get(id); }
  /** On his feet and in his place. */
  ready(key: string): Npc | null { const n = this.get(key); return n && n.state !== 'down' && n.state !== 'fleeing' && n.state !== 'fighting' ? n : null; }
  drop(prefix = '') { for (const [k, id] of [...this.ids]) if (k.startsWith(prefix)) { this.ids.delete(k); this.game.npcs.despawn(id); } }
  get size() { return this.ids.size; }
}

/** Ask only every so often, not every step. */
export class Every {
  private t: number;
  constructor(private secs: number, first = 0) { this.t = first; }
  due(dt: number) { this.t -= dt; if (this.t > 0) return false; this.t = this.secs; return true; }
}

/** A pursuit wants the objective line for a while; the job's own comes back after. */
export function line(g: Game, text: string | null) { g.ui.objective(text ?? g.jobs.active?.objective ?? null); }

/** One of the parts of this module. */
export interface Part { init(game: Game): void; fixed(dt: number): void; frame?(dt: number): void }
