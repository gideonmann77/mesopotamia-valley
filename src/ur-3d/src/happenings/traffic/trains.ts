import { hash32, rng, type Rng } from '../../core/rng';
import type { Animal, Game, PackKind, Vec2, Vec3 } from '../../core/api';
import { Puppet, type Cast } from '../cast';
import type { Ropes } from '../things';
import { smoothWay, Trail, type Along } from '../trail';
import { flat, inView, standAt } from '../util';
import { about } from './schedule';

/** Metres from one donkey to the next in line, and from the driver to the first. */
export const SPACING = 2.7, LEADS = 2.2;
const PACE = 1.05, NEAR = 105, FAR = 140, MOST = 2;

export interface TrainEnd { p: Vec2; what: 'gate' | 'quay' | 'store' | 'market' }
interface Train {
  n: number; r: Rng; ends: [TrainEnd, TrainEnd]; trail: Trail | null; s: number; rest: number; v: number;
  count: number; load: PackKind; driver: Puppet | null; beasts: Animal[]; stopped: number; spoke: number;
  /** Seconds since it was scattered; the driver goes round them one by one. */
  scattered: number; after: number; tries: number;
}
const LINES = {
  way: ['Alkā! Make way! Loaded beasts!', 'To the wall, to the wall!', 'Mind the jars! Mind your toes!', 'They will not stop for you, friend. I have asked them.'],
  stop: ['Move, man! They bite!', 'Imērka kīl! Whoa! Whoa!', 'In or out! You are a cork in a jar!', 'Two talents and a half on each, and you stand there!'],
  scatter: ['My donkeys! Imērka kīl! Hold them!', 'Not the river! Not the river! Come back!', 'Ten sila of barley a day, and for this!'],
  again: ['Easy, easy. Stand, daughter of a goat.', 'Got you. Now where is your brother?'],
};

/** Where trains go: from the gates and quays to the storehouses and markets of this plan. */
export function trainEnds(g: Pick<Game, 'city'>): TrainEnd[] {
  const c = g.city, out: TrainEnd[] = [];
  for (const w of c.plan.wall.gates) if (/great_gate|south_bridge/.test(w.id)) out.push({ p: standAt(c, w), what: 'gate' });
  for (const q of c.quays ?? []) {
    const m = q.line[Math.floor(q.line.length / 2)]!;
    out.push({ p: standAt(c, m, 0, 10), what: 'quay' });
  }
  const stores = c.plan.buildings.filter((b) => b.kind === 'storehouse');
  for (let i = 0; i < stores.length && out.filter((e) => e.what === 'store').length < 4; i += Math.max(1, Math.floor(stores.length / 4))) { const b = stores[i]!; const n = c.nearestNode(b.x, b.z); out.push({ p: { x: n.x, z: n.z }, what: 'store' }); }
  const stalls = c.plan.anchors.filter((a) => a.kind === 'stall');
  const taken: Vec2[] = [];
  for (const s of stalls) if (taken.length < 3 && taken.every((t) => flat(t, s) > 90)) { taken.push(s); const n = c.nearestNode(s.x, s.z); out.push({ p: { x: n.x, z: n.z }, what: 'market' }); }
  return out;
}

export class TrainTraffic {
  readonly trains: Train[] = [];
  private a: Along = { x: 0, y: 0, z: 0, yaw: 0 };
  private made = 0;
  constructor(private g: Game, private cast: Cast, private ends: TrainEnd[], seed: number, n = 10) {
    const heads = ends.filter((e) => e.what === 'gate' || e.what === 'quay'), tails = ends.filter((e) => e.what === 'store' || e.what === 'market');
    if (!heads.length || !tails.length || !g.animals.lead) return;
    for (let i = 0; i < n; i++) {
      const r = rng(hash32(seed, 'train', i));
      const load = r.pick<PackKind>(['jars', 'sacks', 'reeds', 'bricks', 'panniers']);
      this.trains.push({ n: i, r, ends: [r.pick(heads), r.pick(tails)], trail: null, s: 0, rest: i * 4, v: PACE, count: r.int(2, 5), load, driver: null, beasts: [], stopped: 0, spoke: 0, scattered: 0, after: 0, tries: 0 });
    }
  }
  private busyWith(t: Train) { return t.driver !== null || t.beasts.length > 0; }
  private tail(t: Train) { return LEADS + (t.count - 1) * SPACING + 1; }

  /** For tests and the debug hook: a train set down on this line, there now. */
  force(points: readonly Vec2[], count = 4, load: PackKind = 'jars', at = 0): Train | null {
    const t = this.trains.find((q) => !this.busyWith(q));
    if (!t) return null;
    t.count = count; t.load = load; t.trail = new Trail(smoothWay(points, this.g.city)); t.s = Math.max(this.tail(t), at); t.rest = 0; t.scattered = 0;
    this.appear(t);
    return t;
  }

  fixedUpdate(dt: number, hour: number, busy: number) {
    const me = this.g.player.position, tick = this.g.tick;
    // One path at a time: the search is the dear part.
    if (tick % 45 === 5) { const t = this.trains.find((q) => !q.trail && q.rest <= 0 && about('trains', q.n, this.trains.length, hour, busy)); if (t) this.setOut(t, me); }
    for (const t of this.trains) {
      if (!t.trail) { t.rest -= dt; continue; }
      if (t.scattered > 0) { this.gather(t, dt); continue; }
      const real = this.busyWith(t);
      t.v += ((real && this.barred(t, me, dt) ? 0 : PACE) - t.v) * Math.min(1, dt * 3);
      t.s += t.v * dt;
      if (tick % 30 === (t.n * 3) % 30) {
        const d = this.off(t, me);
        if (!real && d < NEAR && this.live() < MOST && this.cast.room(1) && t.s > this.tail(t) && (d > 28 && !this.seen(t))) this.appear(t);
        else if (real && d > FAR) this.vanish(t);
      }
      if (t.s >= t.trail.length) { this.arrive(t); continue; }
      if (real) this.walk(t, dt, me);
    }
  }
  private live() { let n = 0; for (const t of this.trains) if (this.busyWith(t)) n++; return n; }
  private off(t: Train, me: Vec3) { t.trail!.at(t.s - this.tail(t) / 2, this.a); return flat(this.a, me); }
  private seen(t: Train) { for (const b of [0, this.tail(t)]) { t.trail!.at(t.s - b, this.a); if (inView(this.g, this.a, 95, 0.35)) return true; } return false; }

  private setOut(t: Train, me: Vec3) {
    // One in three is routed through where the player is, so that he meets some.
    let [a, b] = t.ends;
    if (t.r.chance(0.5)) [a, b] = [b, a];
    const via = t.n % 3 === 0 && t.r.chance(0.7) ? this.g.city.nearestNode(me.x, me.z) : null;
    const go = (p: Vec2, q: Vec2) => this.g.city.findPath(p, q)?.points ?? null;
    const pts = via ? [...(go(a.p, via) ?? []), ...(go(via, b.p) ?? [])] : go(a.p, b.p);
    if (!pts || pts.length < 2) { t.rest = 30; if (++t.tries > 3) { t.ends = [t.r.pick(this.ends), t.r.pick(this.ends)]; t.tries = 0; } return; }
    t.trail = new Trail(smoothWay(pts, this.g.city));
    if (t.trail.length < 60) { t.trail = null; t.rest = 60; return; }
    // Begun part of the way along, so the city is not empty when the game opens.
    t.s = this.g.tick < 1200 ? t.trail.length * t.r.range(0.05, 0.8) : this.tail(t);
    t.v = PACE;
  }
  private appear(t: Train) {
    const at = (k: number) => { const p = t.trail!.at(t.s - k); return { x: p.x, y: this.g.city.heightAt(p.x, p.z), z: p.z, yaw: p.yaw }; };
    const p = at(0), w = this.cast.spawn({ role: 'porter', name: `driver ${t.n}`, position: { x: p.x, y: p.y, z: p.z }, yaw: p.yaw, looks: { sex: 'm', dress: 'kilt', headgear: 'turban', carries: 'staff' } });
    if (!w) return;
    t.driver = new Puppet(this.g, w.id);
    for (let i = 0; i < t.count; i++) {
      const q = at(LEADS + i * SPACING), b = this.g.animals.spawn('donkey', { x: q.x, y: q.y, z: q.z }, { owner: w.id, yaw: q.yaw });
      if (!b) break;
      this.g.animals.pack!(b.id, t.load); t.beasts.push(b); this.made++;
    }
    t.stopped = 0; t.spoke = 5;
  }
  private vanish(t: Train) {
    if (t.driver) this.cast.drop(t.driver.id);
    for (const b of t.beasts) if (this.g.animals.get!(b.id) && !b.ridden) this.g.animals.remove?.(b.id); // one the player rode off on is his
    t.driver = null; t.beasts = []; t.scattered = 0;
  }
  private arrive(t: Train) {
    // Out of sight it is simply done; in sight the beasts stand and are unloaded first.
    if (this.busyWith(t) && this.off(t, this.g.player.position) < 60 && t.stopped < 25) { t.s = t.trail!.length - 0.01; t.v = 0; t.stopped += 1 / 60; this.walk(t, 1 / 60, this.g.player.position); return; }
    this.vanish(t); t.trail = null; t.rest = 20 + t.r() * 60; t.ends = [t.ends[1], t.ends[0]]; t.stopped = 0;
  }

  /** The player standing in the lane just ahead stops it; so does his being pressed against a flank. */
  private barred(t: Train, me: Vec3, dt: number): boolean {
    const near = t.trail!.nearest(me, Math.max(0, t.s - 0.5), Math.min(t.trail!.length, t.s + 3)), y = t.driver?.npc?.position.y ?? me.y;
    const bar = near.d < 0.75 && near.s > t.s - 0.2 && near.s < t.s + 1.9 && Math.abs(me.y - y) < 1.6;
    t.spoke -= dt; t.stopped = bar ? t.stopped + dt : 0;
    if (t.spoke <= 0 && t.driver?.able) {
      if (bar && t.stopped > 0.5) { t.spoke = 6; this.say(t, LINES.stop); }
      else if (!bar && near.d < 3 && near.s > t.s) { t.spoke = 26; this.say(t, LINES.way); }
    }
    return bar;
  }
  private say(t: Train, l: readonly string[]) { if (t.driver) this.g.npcs.say(t.driver.id, t.r.pick(l), { shout: true, ambient: true }); }

  private walk(t: Train, dt: number, me: Vec3) {
    const T = t.trail!, d = t.driver;
    void dt; void me;
    if (d) {
      T.at(t.s, this.a);
      const ok = d.put(this.a.x, this.g.city.heightAt(this.a.x, this.a.z), this.a.z, T.yaw(t.s, 0.5), t.v > 0.2 ? 'walk' : 'idle');
      if (!ok && !d.npc) { this.scatter(t); return; }
      if (!ok) t.v = 0;
    }
    for (let i = 0; i < t.beasts.length; i++) {
      const b = t.beasts[i]!, s = t.s - LEADS - i * SPACING;
      T.at(s, this.a);
      if (!this.g.animals.lead!(b.id, { x: this.a.x, z: this.a.z, yaw: T.yaw(s, 0.6), speed: t.v })) { this.scatter(t); return; }
    }
  }

  /** One has broken away: the rest take fright from it, and the man runs about after them. */
  private scatter(t: Train) {
    t.scattered = 0.01; t.after = 0; t.v = 0;
    const A = this.g.animals;
    for (const b of t.beasts) {
      if (!A.get!(b.id) || b.ridden) continue;
      if (A.lead!(b.id, { x: b.position.x, z: b.position.z, yaw: b.yaw, speed: 0 })) A.bolt!(b.id, b.yaw + t.r.range(-1.1, 1.1) + (t.r.chance(0.35) ? Math.PI : 0), 2.5 + t.r() * 2.5);
    }
    this.say(t, LINES.scatter);
  }
  private gather(t: Train, dt: number) {
    t.scattered += dt;
    const A = this.g.animals, me = this.g.player.position, man = t.driver?.npc ?? null;
    if (!man || flat(man.position, me) > FAR || t.scattered > 100) {
      if (!man || flat(man.position, me) > 60 || t.scattered > 160) { this.vanish(t); t.trail = null; t.rest = 90; return; }
    }
    if (t.scattered < 3 || this.g.tick % 15) return;
    // Only those still his: gone in the water, ridden off or stolen are lost to him.
    t.beasts = t.beasts.filter((b) => A.get!(b.id) && !b.ridden && b.owner === t.driver!.id);
    const next = t.beasts[t.after];
    if (next && t.driver!.able) {
      if (flat(man.position, next.position) < 1.9) { A.lead!(next.id, null); if (t.r.chance(0.6)) this.say(t, LINES.again); t.after++; }
      else { const o = this.g.npcs.orderOf?.(man.id); if (!o || o.kind !== 'goto' || flat(o.to, next.position) > 2.5) this.g.npcs.order(man.id, { kind: 'goto', to: { ...next.position }, run: true }); }
      if (t.after && next) for (let i = 0; i < t.after; i++) { const b = t.beasts[i]!; if (flat(b.position, man.position) > 5) A.send?.(b.id, { ...man.position }, 2.6); }
      return;
    }
    if (!next) this.lineUp(t, man.position);
  }
  /** All caught: a new line from here to where they were going. */
  private lineUp(t: Train, at: Vec3) {
    const A = this.g.animals, end = t.trail!.at(t.trail!.length), p = this.g.city.findPath(at, end)?.points;
    if (!p || p.length < 2 || !t.beasts.length) { this.vanish(t); t.trail = null; t.rest = 60; return; }
    t.trail = new Trail([{ x: at.x, y: at.y, z: at.z }, ...smoothWay(p, this.g.city)]); t.s = 0.2; t.count = t.beasts.length; t.scattered = 0; t.v = 0;
    for (const b of t.beasts) A.lead!(b.id, null);
  }
  draw(ropes: Ropes) {
    for (const t of this.trains) {
      if (!t.beasts.length || t.scattered > 0) continue;
      const m = t.driver?.npc;
      let a = m ? { x: m.position.x - Math.cos(m.yaw) * -0.25, y: m.position.y + 0.95, z: m.position.z } : null;
      for (const b of t.beasts) {
        const f = 0.78, head = { x: b.position.x - Math.sin(b.yaw) * f, y: b.position.y + 0.98, z: b.position.z - Math.cos(b.yaw) * f };
        if (a && flat(a, head) < 5) ropes.put(a, head, 0.22);
        a = { x: b.position.x + Math.sin(b.yaw) * 0.5, y: b.position.y + 0.92, z: b.position.z + Math.cos(b.yaw) * 0.5 };
      }
    }
  }
}
