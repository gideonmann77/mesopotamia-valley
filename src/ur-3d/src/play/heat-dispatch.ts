import type { Game, Npc, NpcId, NpcOrder, NpcRole, StreetNode, Vec3 } from '../core/api';
import { behindWall, flat, inPlayersView } from './heat-util';
import { rosterFor, searchSeconds } from './heat-rules';

const NEAR_ENOUGH = 90;          // men on duty this near are called before new ones are made
const MAX_SQUAD = 11;
/** Heat 2: seconds before the first man is on him, and between one and the next. */
const HEAD_START = 2, APART = 3;
const MAX_PATROLS = 4;
/** The post of those who came to the cry and have not seen him yet. */
const CRY = 'cry';
const alive = (n: Npc | null | undefined): n is Npc => !!n && n.state !== 'down' && n.state !== 'stunned';

/**
 * Who comes to the cry (docs/v2/play.md §5): picks men of the watch near by, brings more
 * out of side streets the player cannot see, sends some round to cut him off, posts men at
 * the gates and, when the garrison is out, patrols in the quarters. Walks them off after.
 */
export class Dispatch {
  private squad = new Set<NpcId>();
  /** Standing or walking a beat; they join the squad when they see him. */
  private posted = new Map<NpcId, string>();
  private made = new Set<NpcId>();
  private leaving = new Map<NpcId, number>();
  private count = 0;
  /** Ticks (seconds) since the cry went up. */
  private since = 0;

  constructor(private game: Game) {}

  /** Everyone after the player: ours, and whoever the people module set on him. */
  chasers(): Npc[] {
    const out = new Map<NpcId, Npc>();
    for (const n of this.game.npcs.pursuers()) if (alive(n)) out.set(n.id, n);
    for (const id of this.squad) { const n = this.game.npcs.get(id); if (alive(n)) out.set(id, n); }
    return [...out.values()];
  }

  sees(n: Npc): boolean {
    const g = this.game;
    return g.npcs.seesPlayer?.(n.id) ?? g.npcs.canSee(n.id, g.player.eye, g.player.visibility);
  }

  /** The posted ones who catch sight of him give chase. */
  watchPosts(level: number) {
    for (const id of [...this.posted.keys()]) {
      const n = this.game.npcs.get(id);
      if (!n) { this.posted.delete(id); this.made.delete(id); continue; }
      if (alive(n) && this.sees(n)) { this.posted.delete(id); this.join(n, level); }
    }
  }

  /**
   * Once a second while the cry is up. `known` is where he was last seen, or where the crime
   * was. While nobody sees him men come to that spot and look about; they are never told where
   * he really is.
   */
  tick(level: number, hot: boolean, seen: boolean, known: Vec3) {
    const g = this.game, me = seen ? g.player.position : known;
    for (const id of [...this.squad]) if (!g.npcs.get(id)) { this.squad.delete(id); this.made.delete(id); }
    if (level >= 3) this.guardGates();
    if (level >= 5) this.patrolHere();
    const want = rosterFor(level);
    if (!want.count || !hot) return;
    // The ward's men are neighbours with sticks: they come one after another, not all at once.
    this.since++;
    const fresh = level > 2 || (this.since >= HEAD_START && (this.since - HEAD_START) % APART === 0);

    if (seen) for (const [id, post] of [...this.posted]) {
      const n = g.npcs.get(id);
      if (post === CRY && alive(n) && flat(n.position, me) < 60) { this.posted.delete(id); this.join(n, level); }
    }
    const coming = [...this.posted].filter(([, post]) => post === CRY).map(([id]) => id);
    const mine = [...this.squad, ...coming].map((id) => g.npcs.get(id)).filter(alive);
    if (seen) for (const n of mine) {
      if (!this.squad.has(n.id)) continue;
      // One who lost heart, or finished an errand, is set on again while the cry is up.
      const order = g.npcs.orderOf?.(n.id)?.kind;
      if (order ? order === 'default' || order === 'stay' : !['chasing', 'searching', 'fighting', 'walking'].includes(n.state)) this.chase(n.id, level);
    }
    let need = want.count - mine.filter((n) => n.role === want.role).length;
    if (need <= 0 || mine.length >= MAX_SQUAD || !fresh) return;
    const at = (n: Npc) => flat(n.position, me);
    const near = (g.npcs.near(me, NEAR_ENOUGH, (n) => n.role === want.role && !this.squad.has(n.id) && !this.posted.has(n.id)) ?? [])
      .filter((n) => alive(n) && n.state !== 'sleeping' && (level > 2 || !this.inHisWay(n.position))).sort((a, b) => at(a) - at(b));
    for (const n of near.slice(0, level > 2 ? need : 1)) { if (seen) this.join(n, level); else this.toTheCry(n, known); need--; }
    if (need <= 0 || (level <= 2 && near.length)) return;
    // One new man a second; the first come from behind, the last from in front.
    const ahead = seen && need <= want.ahead;
    const spot = this.hiddenSpot(ahead, me, level <= 2);
    const n = spot && this.bring(want.role, spot);
    if (!n) return;
    if (!seen) { this.toTheCry(n, known); return; }
    this.squad.add(n.id);
    const cut = ahead ? this.crossing() : null;
    if (cut) g.npcs.order(n.id, { kind: 'goto', to: cut, run: true, then: this.chaseOrder(level) });
    else this.chase(n.id, level);
  }

  /** Run to where he was, then go round the corners near it. */
  private toTheCry(n: Npc, known: Vec3) {
    const corners = this.game.city.plan.nodes.filter((k) => { const d = flat(k, known); return d > 6 && d < 32; })
      .sort((a, b) => ((a.id * 7919 + n.id * 31) % 97) - ((b.id * 7919 + n.id * 31) % 97)).slice(0, 4)
      .map((k) => ({ x: k.x, y: k.y, z: k.z }));
    this.leaving.delete(n.id);
    this.posted.set(n.id, CRY);
    this.game.npcs.order(n.id, { kind: 'goto', to: { ...known }, run: true, then: corners.length > 1 ? { kind: 'route', points: corners, loop: true } : { kind: 'stay' } });
  }

  private join(n: Npc, level: number) { this.squad.add(n.id); this.leaving.delete(n.id); this.chase(n.id, level); }
  private chaseOrder(level: number): NpcOrder { return { kind: 'chase', target: 'player', search: searchSeconds(level) }; }
  private chase(id: NpcId, level: number) { this.game.npcs.order(id, this.chaseOrder(level)); }

  private bring(role: NpcRole, position: Vec3): Npc | null {
    const n = this.game.npcs.spawn({ role, position, scripted: true, name: role === 'soldier' ? 'a soldier of the garrison' : 'a man of the ward' });
    if (!n) return null;
    this.made.add(n.id); this.count++;
    return n;
  }

  /** Before him as he runs: at the lower level nobody steps out there, that is the gate watch's trick. */
  private inHisWay(p: Vec3): boolean {
    const me = this.game.player, v = me.velocity, s = Math.hypot(v.x, v.z), d = flat(p, me.position) || 1;
    return s > 3 && ((p.x - me.position.x) * v.x + (p.z - me.position.z) * v.z) / (s * d) > 0.1;
  }

  /** Where he will be in some seconds if he keeps on. */
  private onward(): Vec3 {
    const p = this.game.player, v = p.velocity, s = Math.hypot(v.x, v.z);
    const f = s > 1 ? { x: v.x / s, z: v.z / s } : p.forward();
    return { x: p.position.x + f.x * 45, y: p.position.y, z: p.position.z + f.z * 45 };
  }

  /** The street corner nearest to where he is heading. */
  private crossing(): Vec3 | null {
    const o = this.onward(), n = this.game.city.nearestNode(o.x, o.z);
    return n ? { x: n.x, y: n.y, z: n.z } : null;
  }

  /** A street point 40–70 m off that he cannot see, from which there is a way to him. */
  private hiddenSpot(ahead: boolean, me: Vec3, fair = false): Vec3 | null {
    const g = this.game, c = g.city;
    const aim = ahead ? this.onward() : null;
    const rank = (n: StreetNode) => (aim ? flat(n, aim) : ((n.id * 7919 + this.count * 104729) % 1000));
    const nodes = c.plan.nodes.filter((n) => { const d = flat(n, me); return d >= 40 && d <= 70; }).sort((a, b) => rank(a) - rank(b));
    const tries: Vec3[] = nodes.slice(0, 14).map((n) => ({ x: n.x, y: c.heightAt(n.x, n.z), z: n.z }));
    if (!tries.length) for (let i = 0; i < 14; i++) {
      const a = g.rand() * Math.PI * 2, x = me.x + Math.cos(a) * 55, z = me.z + Math.sin(a) * 55;
      if (c.walkable(x, z)) tries.push({ x, y: c.heightAt(x, z), z });
    }
    for (const p of tries) {
      // Ahead of him only a wall hides a man; behind him his own back does.
      if (ahead ? !behindWall(g, g.player.eye, p) : inPlayersView(g, p)) continue;
      if (fair && this.inHisWay(p)) continue;
      const path = c.findPath(p, me);
      if (path && path.length < 170) return p;
    }
    return null;
  }

  private guardGates() {
    const g = this.game, me = g.player.position;
    for (const gate of g.city.plan.wall.gates) {
      const key = 'gate:' + gate.id;
      if (flat(gate, me) > 80 || [...this.posted.values()].includes(key)) continue;
      for (const side of [-1, 1]) {
        const x = gate.x + Math.cos(gate.rot) * side * Math.min(1.4, gate.width / 3), z = gate.z - Math.sin(gate.rot) * side * Math.min(1.4, gate.width / 3);
        const at = { x, y: g.city.heightAt(x, z), z };
        if (inPlayersView(g, at)) continue;
        const n = this.bring('watch', at);
        if (n) { this.posted.set(n.id, key); g.npcs.order(n.id, { kind: 'stay', at }); }
      }
    }
  }

  private patrolHere() {
    const g = this.game, me = g.player.position, here = g.city.districtAt(me.x, me.z);
    if (!here) return;
    const beats = new Set([...this.posted.values()].filter((k) => k.startsWith('beat:')));
    if (beats.has('beat:' + here) || beats.size >= MAX_PATROLS) return;
    const nodes = g.city.plan.nodes.filter((n) => n.district === here && flat(n, me) > 45 && flat(n, me) < 140);
    if (nodes.length < 2) return;
    const a = nodes[Math.floor(g.rand() * nodes.length)]!, b = nodes[Math.floor(g.rand() * nodes.length)]!;
    const at = { x: a.x, y: g.city.heightAt(a.x, a.z), z: a.z };
    if (inPlayersView(g, at)) return;
    const way = g.city.findPath(a, b);
    for (let i = 0; i < 2; i++) {
      const n = this.bring('soldier', { x: at.x + i * 0.8, y: at.y, z: at.z });
      if (!n) return;
      this.posted.set(n.id, 'beat:' + here);
      if (way && way.points.length > 1) g.npcs.order(n.id, { kind: 'route', points: [...way.points, ...way.points.slice(1, -1).reverse()], loop: true });
    }
  }

  /** It is over: ours go home by the nearest corner, the rest back to their day. */
  standDown() {
    const g = this.game;
    for (const n of g.npcs.pursuers()) if (!this.made.has(n.id)) g.npcs.order(n.id, { kind: 'default' });
    for (const id of [...this.squad, ...this.posted.keys()]) if (!this.made.has(id)) g.npcs.order(id, { kind: 'default' });
    for (const id of this.made) {
      if (this.leaving.has(id)) continue;
      const n = g.npcs.get(id);
      if (!n) { this.made.delete(id); continue; }
      this.leaving.set(id, 0);
      const me = g.player.position, away = { x: n.position.x * 2 - me.x, z: n.position.z * 2 - me.z };
      const node = g.city.nearestNode(away.x, away.z);
      g.npcs.order(id, node ? { kind: 'goto', to: { x: node.x, y: node.y, z: node.z } } : { kind: 'default' });
    }
    this.squad.clear(); this.posted.clear(); this.since = 0;
  }

  /** Once a second always: take away those who have walked out of sight. */
  sweep() {
    const g = this.game, me = g.player.position;
    for (const [id, t] of this.leaving) {
      const n = g.npcs.get(id);
      const d = n ? flat(n.position, me) : Infinity;
      if (n && !(d > 110 || (d > 18 && !inPlayersView(g, n.position)))) { this.leaving.set(id, t + 1); continue; }
      if (n) g.npcs.despawn(id);
      this.leaving.delete(id); this.made.delete(id);
    }
    // A post left far behind is not worth keeping.
    for (const [id] of this.posted) {
      const n = g.npcs.get(id);
      if (n && flat(n.position, me) > 220) { g.npcs.despawn(id); this.posted.delete(id); this.made.delete(id); }
    }
  }
}
