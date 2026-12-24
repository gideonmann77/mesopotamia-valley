import type { Building, Vec3 } from '../../core/api';
import { hash32 } from '../../core/rng';
import type { AnimName } from '../body/api';
import type { Agent } from './agent';
import { absent, whereNow } from './daily';
import { stand, steer, yawTo } from './move';
import type { NpcSystem } from './system';

/**
 * The people of a house in it: in the court or on the roof about their own business, and
 * coming out of a back room when a stranger stands there (docs/v2/play.md §5, §8). The
 * streets know nothing of courts, so someone in one keeps to its rectangle until he goes in
 * or out by the door.
 */
export interface Yard {
  building: number;
  /** Centre and half sizes of where he may walk, in the map, turned as the house. */
  x: number; z: number; hx: number; hz: number; c: number; s: number;
  y: number; roof: boolean;
  /** About his own business; otherwise he came out for the stranger. */
  idle: boolean; pose: AnimName; face: number;
  /** When the stranger was last in the house. */
  seen: number; since: number;
}

export const inYard = (y: Yard, x: number, z: number): boolean => {
  const dx = x - y.x, dz = z - y.z;
  return Math.abs(dx * y.c - dz * y.s) <= y.hx && Math.abs(dx * y.s + dz * y.c) <= y.hz;
};

const NOTICE = 1.5;
/** How long he who lives there bears with a stranger before he puts him out himself. */
const PATIENCE = 7;
const NEAR = 60, MAX_COURT = 4, MAX_ROOF = 4;

export class Households {
  /** The house the player is in, and since when. */
  private inside = -1; private since = 0; private heard = false; private called = false;

  constructor(private s: NpcSystem) {}

  residents(building: number): Agent[] { return this.s.list.filter((a) => a.homeId === building); }

  /** One of them was beaten to the ground: everybody under that roof is told by supper, and remembers it. */
  wronged(a: Agent) {
    if (a.homeId < 0 || !a.homeKnown) return;
    for (const b of this.residents(a.homeId)) if (b !== a) b.regard = Math.max(-100, b.regard - 25);
  }

  /** Four times a second. */
  tick() {
    const s = this.s, pl = s.pl, c = s.game.city, i = c.buildingAt(pl.x, pl.z), b = c.plan.buildings[i];
    const now = b && !pl.away && b.access !== 'public' && i !== c.plan.home && pl.y < b.baseY + b.height - 0.4 ? i : -1;
    if (now !== this.inside) { this.inside = now; this.since = s.now; this.heard = this.called = false; }
    if (now >= 0 && !this.called && s.now - this.since > NOTICE && (this.heard || !s.game.clock.isNight())) { this.called = true; this.callOut(b!); }
    if (Math.round(s.now * 4) % 8 === 0) this.about();
  }
  noise(at: Vec3, radius: number) {
    if (this.inside >= 0 && radius >= 7 && Math.hypot(at.x - this.s.pl.x, at.z - this.s.pl.z) < 12) this.heard = true;
  }

  /** At home and not to be seen. */
  private within(a: Agent) { return a.indoors && a.homeId >= 0 && a.where === 'home' && a.order.kind === 'default' && !a.scripted && !a.react && !absent(this.s, a); }

  private callOut(b: Building) {
    const s = this.s, home = this.residents(b.id), there = home.filter((a) => a.yard && !a.yard.roof);
    for (const a of there) { a.yard!.idle = false; a.yard!.seen = s.now; }
    const more = home.filter((a) => this.within(a)).sort((p, q) => Number(q.fighter) - Number(p.fighter) || p.id - q.id);
    for (const a of more.slice(0, Math.max(0, 1 + (b.seed & 1) - there.length))) {
      const y = this.yardOf(b, false);
      if (!y) return;
      this.stepOut(a, y, this.edge(y, a.id));
      const p = s.pl;
      a.yaw = yawTo(p.x - a.position.x, p.z - a.position.z);
      s.setReact(a, 'gawk', 2.5, p.x, p.z);
    }
  }

  private stepOut(a: Agent, y: Yard, at: { x: number; z: number }) {
    a.yard = y; a.onRoof = y.roof;
    a.position.x = at.x; a.position.z = at.z; a.position.y = y.y;
    a.route = null; a.vx = a.vz = a.kx = a.kz = 0;
    this.s.comeOut(a); this.s.wakeUp(a);
  }

  /** The court; in a house without one, the room about some spot of the house near the player. */
  private yardOf(b: Building, roof: boolean, idle = false): Yard | null {
    const s = this.s, c = Math.cos(b.rot), n = Math.sin(b.rot), k = b.court;
    const y: Yard = { building: b.id, x: b.x, z: b.z, hx: 0, hz: 0, c, s: n, y: b.baseY + (roof ? b.height : 0), roof, idle, pose: 'idle', face: 0, seen: s.now, since: s.now };
    if (!roof && k) { y.x += k.ox * c + k.oz * n; y.z += -k.ox * n + k.oz * c; y.hx = Math.max(0.2, k.hx - 0.4); y.hz = Math.max(0.2, k.hz - 0.4); return y; }
    if (roof) { y.hx = b.hx - 0.9; y.hz = b.hz - 0.9; return y; }
    let best = Infinity;
    for (const a of s.game.city.plan.anchors) {
      if (a.building !== b.id || a.kind === 'gate_post' || a.kind === 'ladder' || s.game.city.buildingAt(a.x, a.z) !== b.id) continue;
      const d = Math.abs(Math.hypot(a.x - s.pl.x, a.z - s.pl.z) - 2.5);
      if (d < best) { best = d; y.x = a.x; y.z = a.z; }
    }
    if (best === Infinity) { const d = b.doors[0]; if (!d) return null; y.x = d.x - Math.cos(d.facing) * 1.1; y.z = d.z + Math.sin(d.facing) * 1.1; }
    y.hx = y.hz = 0.45;
    return y;
  }

  /** The side of the court farthest from the player, behind his back if possible: a door is there. */
  private edge(y: Yard, id: number): { x: number; z: number } {
    const p = this.s.pl, f = this.s.game.player.forward();
    let best = { x: y.x, z: y.z }, bs = -Infinity;
    for (const [u, v] of [[1, 0.3], [-1, -0.3], [0.3, 1], [-0.3, -1], [1, -0.7], [-1, 0.7]] as const) {
      const lx = u * y.hx, lz = v * y.hz, x = y.x + lx * y.c + lz * y.s, z = y.z - lx * y.s + lz * y.c, d = Math.hypot(x - p.x, z - p.z);
      const ahead = ((x - p.x) * f.x + (z - p.z) * f.z) / (d || 1), score = Math.min(d, 2.5) - (ahead > 0.4 ? 1 : 0) + ((id * 7 + u * 5) % 3) * 0.1;
      if (score > bs) { bs = score; best = { x, z }; }
    }
    return best;
  }

  /** Every other second: some of those at home come out into the court by day, up to the roof at dusk. */
  private about() {
    const s = this.s, h = s.game.clock.hour, pl = s.pl, city = s.game.city;
    const roofs = h >= 17.4 && h < 21.5, courts = h >= 6.5 && h < 19;
    if (!roofs && !courts) return;
    let nc = 0, nr = 0;
    for (const a of s.list) if (a.yard?.idle) a.yard.roof ? nr++ : nc++;
    for (const a of s.list) {
      if (nc >= MAX_COURT && nr >= MAX_ROOF) return;
      if (!a.indoors || a.homeId < 0 || Math.abs(a.home.x - pl.x) > NEAR || Math.abs(a.home.z - pl.z) > NEAR || !this.within(a)) continue;
      const b = city.plan.buildings[a.homeId]!, will = (hash32(a.seed, s.game.clock.day, Math.floor(h / 1.5), 'yard') >>> 8) / 0x1000000;
      if (b.id === this.inside || b.ruined) continue;
      const up = roofs && will < 0.4 && nr < MAX_ROOF && b.kind !== 'reed_hut' && b.height < 5;
      if (!up && !(courts && b.court && will > 0.6 && nc < MAX_COURT)) continue;
      const y = this.yardOf(b, up, true)!;
      const at = this.free(b, y, a);
      if (!at || this.inView(at.x, y.y, at.z)) continue;
      const r = (hash32(a.seed, 'pose') >>> 8) / 0x1000000;
      y.pose = up ? (h > 20 && r < 0.5 ? 'sleep' : 'sit') : a.looks.sex === 'f' ? (r < 0.6 ? 'work' : 'sit') : r < 0.6 ? 'sit' : 'idle';
      y.face = r * 6.28;
      this.stepOut(a, y, at);
      a.yaw = y.face;
      if (up) nr++; else nc++;
    }
  }

  /** A spot with room round it: not on the loft, not over the court. */
  private free(b: Building, y: Yard, a: Agent): { x: number; z: number } | null {
    const c = this.s.game.city;
    for (let k = 0; k < 6; k++) {
      const u = ((hash32(a.seed, k, 'u') >>> 8) / 0x800000 - 1) * y.hx * 0.85, v = ((hash32(a.seed, k, 'v') >>> 8) / 0x800000 - 1) * y.hz * 0.85;
      const x = y.x + u * y.c + v * y.s, z = y.z - u * y.s + v * y.c;
      let ok = true;
      for (let q = 0; q < 6 && ok; q++) { const px = x + Math.cos(q) * 0.7, pz = z + Math.sin(q) * 0.7; ok = !y.roof || (c.buildingAt(px, pz) === b.id && Math.abs(c.topAt(px, pz) - y.y) < 0.3); }
      if (ok) return { x, z };
    }
    return null;
  }

  /** Would the player see him appear? */
  private inView(x: number, y: number, z: number): boolean {
    const g = this.s.game, e = g.player.eye, f = g.player.forward(), dx = x - e.x, dy = y + 1 - e.y, dz = z - e.z, d = Math.hypot(dx, dy, dz);
    if (d < 6) return true;
    if ((dx * f.x + dz * f.z) / (Math.hypot(dx, dz) || 1) < 0.2) return false;
    return !g.physics.raycast(e, { x: dx / d, y: dy / d, z: dz / d }, d - 0.3, 1 /* Layer.World */);
  }

  /** His own time in the court or on the roof. */
  live(a: Agent, dt: number) {
    const s = this.s, y = a.yard!, pl = s.pl, p = a.position;
    if (s.now >= a.thinkAt) {
      a.thinkAt = s.now + 2;
      const h = s.game.clock.hour;
      if (y.idle && (whereNow(s, a) !== 'home' || (y.roof ? h > 21.6 || h < 17 : h > 19.2)) && !this.inView(p.x, p.y, p.z)) return this.goIn(a);
    }
    a.state = 'idle';
    if (y.idle) { a.pose = y.pose; stand(s, a, dt, y.face); if (y.pose === 'sleep') a.state = 'sleeping'; return; }
    a.pose = 'idle';
    if (this.inside !== y.building) {
      if (s.now - y.seen > 6 && !this.inView(p.x, p.y, p.z)) return this.goIn(a);
      stand(s, a, dt, yawTo(pl.x - p.x, pl.z - p.z)); return;
    }
    y.seen = s.now;
    const d = Math.hypot(pl.x - p.x, pl.z - p.z);
    if (s.now - this.since > PATIENCE && a.fighter && a.brave > 0.35 && s.now - a.sawPlayerT < 30) { s.bark(a, ['Atlak! Out of my house!'], 3, true); s.order(a.id, { kind: 'fight', target: 'player' }); return; }
    if (a.fighter && d > 2) steer(s, a, pl.x, pl.z, 1.1, dt, yawTo(pl.x - p.x, pl.z - p.z)); else stand(s, a, dt, yawTo(pl.x - p.x, pl.z - p.z));
  }

  goIn(a: Agent) {
    a.yard = null; a.onRoof = false;
    a.position.x = a.home.x; a.position.y = a.home.y; a.position.z = a.home.z;
    a.stop = null; a.where = null; a.thinkAt = 0;
    this.s.goIn(a);
  }

  /** Under orders he keeps to the court while the one he is after is in it, then runs out by the door. */
  leave(a: Agent, dt: number) {
    const y = a.yard!, o = a.order, s = this.s;
    if (o.kind === 'stay' && !o.at) return;
    if (y.roof) { a.yard = null; return; } // comes down as anyone does
    const t = o.kind === 'chase' || o.kind === 'fight' ? s.targetPos(o.target) : null;
    if (t && s.game.city.buildingAt(t.x, t.z) === y.building && t.y < y.y + 1.5) { y.seen = s.now; return; }
    if (t && s.now - y.seen < 0.9) { stand(s, a, dt); return; }
    a.yard = null;
    a.position.x = a.home.x; a.position.y = a.home.y; a.position.z = a.home.z;
    a.route = null; a.routeAt = -1e9;
  }
}
