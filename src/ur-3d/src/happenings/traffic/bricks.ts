import type { Animal, Game, Vec3 } from '../../core/api';
import { hold, Puppet, type Cast } from '../cast';
import type { Thing, Things } from '../things';
import { smoothWay, Trail, type Along } from '../trail';
import { flat, inView, standAt } from '../util';
import { flow } from './schedule';

/**
 * The wall coming down (codex.wall_demolition; the year-name of Samsu-iluna 11): at each breach a
 * gang prises out baked brick and carries it by basket and donkey to a stack inside, by day. The
 * heap at the breach shrinks as the stack grows; at dawn it starts again on the next length.
 */
interface Site { at: Vec3; trail: Trail; heap: Thing[]; stack: Thing[]; crew: { p: Puppet; s: number; dir: 1 | -1; wait: number }[]; ass: Animal | null; boss: Puppet | null; spoke: number }
const FULL = 3, REACH = 100;
const LINES = ['Whole ones to the left! Broken ones to the pit!', 'The king said the wall. He did not say the houses. Mind that house!', 'My grandfather carried these up. I carry them down.', 'Two sila of beer a day, and he counts the bricks!'];

export class BrickTraffic {
  readonly sites: Site[] = [];
  private a: Along = { x: 0, y: 0, z: 0, yaw: 0 };
  constructor(private g: Game, private cast: Cast, private things: Things) {
    const c = g.city;
    for (const b of c.plan.wall.breaches) {
      // The people module's own demolition hands work at these anchors; the carriers start from beside them.
      const work = c.plan.anchors.filter((q) => q.kind === 'work' && q.what === 'demolition' && flat(q, b) < 45).sort((p, q) => flat(p, b) - flat(q, b))[0];
      const at = standAt(c, work ?? b, 0, 14), mid = c.plan.wall.line.reduce((s, p) => ({ x: s.x + p.x / c.plan.wall.line.length, z: s.z + p.z / c.plan.wall.line.length }), { x: 0, z: 0 });
      const d = flat(at, mid) || 1, n = c.nearestNode(at.x + ((mid.x - at.x) / d) * 42, at.z + ((mid.z - at.z) / d) * 42), path = c.findPath(at, n)?.points;
      if (!path || path.length < 2) continue;
      const trail = new Trail(smoothWay(path, c));
      if (trail.length < 12) continue;
      this.sites.push({ at, trail, heap: [], stack: [], crew: [], ass: null, boss: null, spoke: 0 });
    }
  }
  /** How much of the day's brick has been carried off, 0..1. */
  static done(hour: number) { return Math.max(0, Math.min(1, (hour - 6.3) / 10.7)); }

  fixedUpdate(dt: number, hour: number) {
    const me = this.g.player.position, on = flow('bricks', hour) > 0;
    for (let i = 0; i < this.sites.length; i++) {
      const S = this.sites[i]!, d = flat(S.at, me);
      if (this.g.tick % 60 === i * 7) {
        if (d < REACH + 20 && !S.heap.length) this.piles(S);
        else if (d > REACH + 45 && S.heap.length) { for (const t of [...S.heap, ...S.stack]) t.remove(); S.heap = []; S.stack = []; }
        if (S.heap.length) this.size(S, BrickTraffic.done(hour));
        if (on && d < REACH && !S.crew.length && (d > 30 || !inView(this.g, S.at)) && this.cast.room(5)) this.hire(S);
        else if (S.crew.length && (d > REACH + 30 || !on)) this.lay(S, d > REACH);
      }
      if (S.crew.length) this.work(S, dt, me, d);
    }
  }
  private side(S: Site, s: number, side: number) { const p = S.trail.at(s, this.a, side); return standAt(this.g.city, p, 0, 3); }
  private piles(S: Site) {
    const L = S.trail.length;
    for (let k = 0; k < FULL; k++) {
      const a = this.side(S, 1.2 + k * 1.9, 2.1), b = this.side(S, L - 1.2 - k * 1.9, 2.1);
      const h = this.things.add('bricks'), t = this.things.add('bricks');
      h.set(a.x, a.y, a.z, k * 0.7); t.set(b.x, b.y, b.z, S.trail.yaw(L - 2, 1)); S.heap.push(h); S.stack.push(t);
    }
  }
  private size(S: Site, done: number) {
    const part = (v: number, k: number) => Math.max(0, Math.min(1, v * FULL - k));
    S.heap.forEach((t, k) => { const v = part(1 - done, k); t.show(v > 0.03); t.scale(v); });
    S.stack.forEach((t, k) => { const v = part(done, k); t.show(v > 0.03); t.scale(v); });
  }
  private hire(S: Site) {
    const c = this.g.city, L = S.trail.length;
    for (let i = 0; i < 4; i++) {
      const s = (L * (i + 0.5)) / 4, p = S.trail.at(s), w = this.cast.spawn({ role: 'porter', name: `brick carrier ${i}`, position: { x: p.x, y: c.heightAt(p.x, p.z), z: p.z }, looks: { sex: 'm', age: i === 2 ? 'young' : 'adult', dress: 'loincloth', headgear: 'headband', carries: 'none' } });
      if (w) { S.crew.push({ p: new Puppet(this.g, w.id), s, dir: i % 2 ? 1 : -1, wait: 0 }); hold(w, i % 2 ? 'basket' : 'none'); }
    }
    const b = this.side(S, 3, -2.2), w = this.cast.spawn({ role: 'merchant', name: 'overseer of the breach', position: b, looks: { sex: 'm', age: 'adult', dress: 'fringed_robe', carries: 'staff' } });
    if (w) { S.boss = new Puppet(this.g, w.id); this.g.npcs.order(w.id, { kind: 'stay', at: b, anim: 'point' }); }
    if (S.crew[0]) { const p = S.trail.at(S.crew[0].s - 2.2); S.ass = this.g.animals.spawn('donkey', { x: p.x, y: p.y, z: p.z }, { owner: S.crew[0].p.id }); if (S.ass) this.g.animals.pack?.(S.ass.id, 'bricks'); }
  }
  private lay(S: Site, now: boolean) {
    for (const m of S.crew) if (now) this.cast.drop(m.p.id); else this.cast.dismiss(m.p.id);
    if (S.boss) { if (now) this.cast.drop(S.boss.id); else this.cast.dismiss(S.boss.id); }
    if (S.ass && this.g.animals.get!(S.ass.id) && !S.ass.ridden) this.g.animals.remove?.(S.ass.id);
    S.crew = []; S.boss = null; S.ass = null;
  }
  private work(S: Site, dt: number, me: Vec3, d: number) {
    const L = S.trail.length, A = this.g.animals;
    S.crew.forEach((m, i) => {
      if (!m.p.able) return;
      const loaded = m.dir === 1;
      if (m.wait > 0) {
        m.wait -= dt; S.trail.at(m.s, this.a, 0.6);
        m.p.put(this.a.x, this.g.city.heightAt(this.a.x, this.a.z), this.a.z, this.a.yaw - Math.PI / 2, 'work');
        if (m.wait <= 0) { m.dir = m.dir === 1 ? -1 : 1; hold(m.p.npc, m.dir === 1 && i ? 'basket' : 'none'); if (i === 0 && S.ass) A.pack?.(S.ass.id, m.dir === 1 ? 'bricks' : 'panniers'); }
      } else {
        m.s += m.dir * dt * (loaded ? 0.95 : 1.25);
        if (m.s <= 0.5 || m.s >= L - 0.5) { m.s = Math.max(0.5, Math.min(L - 0.5, m.s)); m.wait = 4 + i; if (d < 40) this.g.audio.play('thud', { at: m.p.npc?.position }); }
        // Those coming pass those going by the right hand.
        S.trail.at(m.s, this.a, m.dir * 0.55);
        m.p.put(this.a.x, this.g.city.heightAt(this.a.x, this.a.z), this.a.z, this.a.yaw + (m.dir === 1 ? 0 : Math.PI), loaded && i ? 'carry_walk' : 'walk');
      }
      if (i === 0 && S.ass) {
        const s = m.s - m.dir * 2.2; S.trail.at(s, this.a, m.dir * 0.55);
        if (!A.lead!(S.ass.id, { x: this.a.x, z: this.a.z, yaw: S.trail.yaw(s, 0.6) + (m.dir === 1 ? 0 : Math.PI), speed: m.wait > 0 ? 0 : 0.95 })) S.ass = A.get!(S.ass.id) ?? null;
      }
    });
    S.spoke -= dt;
    if (S.boss && d < 22 && S.spoke <= 0) { S.spoke = 28; this.g.npcs.say(S.boss.id, LINES[(this.g.tick >> 6) % LINES.length]!, { shout: true, ambient: true }); }
    void me;
  }
}
