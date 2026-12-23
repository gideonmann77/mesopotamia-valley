import type { Game, Looks, Npc, NpcId, NpcOrder, SpawnNpc, Vec3 } from '../core/api';
import { flat, inView, standAt } from './util';

/** People this module adds to the streets, all told: never more than this at once. */
export const MOST = 30;
/** Of these the everyday traffic leaves so many for whatever happens. */
const KEPT = 8;

/** Everybody the traffic and the happenings bring in, counted, and seen off when their part is over. */
export class Cast {
  private ids = new Set<NpcId>();
  private leaving: { id: NpcId; t: number }[] = [];
  constructor(readonly g: Game) {}
  get size() { return this.ids.size; }
  /** For the traffic: may so many more come on? */
  room(n: number) { return this.ids.size + n <= MOST - KEPT; }
  /** For what happens: all that is left. */
  free(n: number) { return this.ids.size + n <= MOST; }
  has(id: NpcId) { return this.ids.has(id); }

  spawn(def: SpawnNpc): Npc | null {
    const n = this.g.npcs.spawn({ ...def, scripted: true });
    if (!n) return null;
    this.ids.add(n.id);
    return n;
  }
  /** Gone, now. */
  drop(id: NpcId) {
    if (!this.ids.delete(id)) return;
    this.leaving = this.leaving.filter((l) => l.id !== id);
    this.g.npcs.despawn(id);
  }
  /** His part is over: he walks off (or does as `then` says) and is gone when nobody looks. */
  dismiss(id: NpcId, then?: NpcOrder) {
    if (!this.ids.has(id) || this.leaving.some((l) => l.id === id)) return;
    const n = this.g.npcs.get(id);
    if (!n) { this.ids.delete(id); return; }
    this.leaving.push({ id, t: 0 });
    if (then) { this.g.npcs.order(id, then); return; }
    if (n.state === 'down') return;
    const me = this.g.player.position, d = flat(n.position, me) || 1, k = 45 / d;
    const node = this.g.city.nearestNode(n.position.x + (n.position.x - me.x) * k, n.position.z + (n.position.z - me.z) * k);
    this.g.npcs.order(id, { kind: 'goto', to: standAt(this.g.city, node) });
  }
  step(dt: number) {
    if (this.g.tick % 20) return;
    for (const l of [...this.leaving]) {
      const n = this.g.npcs.get(l.id);
      l.t += dt * 20;
      if (!n) { this.drop(l.id); continue; }
      const d = flat(n.position, this.g.player.position);
      if (d > 70 || (d > 14 && l.t > 2 && !inView(this.g, n.position)) || (l.t > 60 && d > 25) || l.t > 120) this.drop(l.id);
    }
  }
  clear() { for (const id of [...this.ids]) this.drop(id); }
}

/** What someone has in his hands, changed while he goes about. (The people module has no call for it yet.) */
export function hold(n: Npc | null, what: Looks['carries']) { if (n && 'carry' in n) (n as { carry?: Looks['carries'] }).carry = what; }

/**
 * Someone moved by hand: he stands in a boat, walks beside his donkeys, pulls on a rope. He is
 * under an ordinary 'stay' order whose pose and facing are changed in place; his position is
 * written after the people module has stepped.
 */
export class Puppet {
  private order: { kind: 'stay'; anim?: string; face: number } = { kind: 'stay', face: 0 };
  constructor(private g: Game, readonly id: NpcId) {}
  get npc(): Npc | null { return this.g.npcs.get(this.id); }
  /** On his feet and in his wits. */
  get able(): boolean { const s = this.npc?.state; return s !== undefined && s !== 'stunned' && s !== 'down'; }
  /** Set him there. `firm`: whatever has befallen him (he is in a boat); else a man knocked aside walks back to his place. False while he cannot. */
  put(x: number, y: number, z: number, yaw: number, anim: string, firm = false): boolean {
    const n = this.npc;
    if (!n) return false;
    this.order.anim = anim; this.order.face = yaw;
    // A shout brings its own gesture, for people who stand: not for one who swims, poles or walks.
    const m = n as { once?: string | null };
    if (m.once === 'shout' && anim !== 'idle' && anim !== 'shout') m.once = null;
    if (!firm && !this.able) return false;
    // His own feelings (anger at a thief, fear) would have him stand and act them out, on water or off a rope: he is told again.
    const upset = this.able && !!(n as { react?: object | null }).react;
    if (this.g.npcs.orderOf && (upset || this.g.npcs.orderOf(this.id) !== this.order)) this.g.npcs.order(this.id, this.order);
    const p = n.position, d = Math.hypot(x - p.x, z - p.z), step = 3 / 60;
    // On land the people module has set his feet on what is built there; only a boat's deck or a long way off is ours to say.
    if (firm || d > 12 || Math.abs(y - p.y) > 3.5) { p.x = x; p.y = y; p.z = z; return true; }
    if (d <= step * 1.5) { p.x = x; p.z = z; return true; }
    p.x += ((x - p.x) / d) * step; p.z += ((z - p.z) / d) * step;
    this.order.anim = 'walk'; this.order.face = Math.atan2(-(x - p.x), -(z - p.z));
    return true;
  }
}
export type { Vec3 };
