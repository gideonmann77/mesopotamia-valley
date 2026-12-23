import { hash32, rng } from '../../core/rng';
import type { Animal, Game, Vec3 } from '../../core/api';
import { Puppet, type Cast } from '../cast';
import { smoothWay, Trail, type Along } from '../trail';
import { flat, inView, spotOf, standAt } from '../util';
import { herdHour } from './schedule';

/**
 * A flock through the gate: out at dawn, in at dusk, filling the street for half a minute.
 * The city's own pens keep their own beasts; this one comes and goes.
 */
const PACE = 0.95, HEAD = 15;
const LINES = ['Alkā, alkā! Walk, you sinners!', 'Stand still and they go round you. Mostly.', 'Forty went out. Do not make me count.', 'Mind the ram! He is a judge in his own city!'];

export class HerdTraffic {
  private trail: Trail | null = null; private s = 0; private beasts: Animal[] = []; private men: Puppet[] = [];
  private flock: ReturnType<NonNullable<Game['animals']['flock']>> | null = null;
  private done = ''; private rest = 0; private a: Along = { x: 0, y: 0, z: 0, yaw: 0 }; private spoke = 0; private stuck = 0;
  constructor(private g: Game, private cast: Cast, private seed: number) {}
  get out() { return this.beasts.length; }
  get at(): Vec3 | null { return this.trail && this.beasts.length ? this.beasts[0]!.position : null; }

  /** The way the flock takes: between the gate and the fold, or that much of it that passes the player. */
  private way(dir: 'in' | 'out'): Trail | null {
    const c = this.g.city, gate = c.plan.wall.gates.find((q) => q.id === 'great_gate') ?? c.plan.wall.gates[0];
    if (!gate) return null;
    const me = this.g.player.position, fold = spotOf(this.g, 'place.sheepfold') ?? spotOf(this.g, 'place.donkey_yard') ?? standAt(c, { x: gate.x - 220, z: gate.z });
    // It is driven by the player's quarter if he is in the city and near enough for that to be likely.
    const via = c.districtAt(me.x, me.z) !== null && flat(me, gate) < 320 ? c.nearestNode(me.x, me.z) : null;
    const go = (a: { x: number; z: number }, b: { x: number; z: number }) => c.findPath(a, b)?.points ?? [];
    let p = via ? [...go(gate, via), ...go(via, fold)] : go(gate, fold);
    if (p.length < 2) return null;
    if (dir === 'out') p = [...p].reverse();
    const t = new Trail(smoothWay(p, c, 2.4));
    return t.length > 80 ? t : null;
  }

  fixedUpdate(dt: number, hour: number, day: number) {
    const dir = herdHour(hour), me = this.g.player.position, key = `${day}:${dir}`;
    if (!this.trail) {
      if (!dir || this.done === key || (this.rest -= dt) > 0 || !this.g.animals.flock) return;
      this.rest = 4; this.start(dir, key);
      return;
    }
    const T = this.trail;
    if (!this.beasts.length) {
      this.s += PACE * dt;
      if (this.s > T.length) { this.trail = null; return; }
      if (this.g.tick % 30) return;
      T.at(this.s, this.a);
      const d = flat(this.a, me);
      if (d < 95 && d > 32 && !inView(this.g, this.a, 95, 0.3) && this.cast.room(2)) this.appear();
      return;
    }
    const mid = this.flock!.drive(T.at(Math.min(T.length, this.s + HEAD * 0.4)), PACE + 0.25);
    if (!mid) { this.clear(); return; }
    // The goal keeps just ahead of the flock, and waits when the flock is held up.
    const lag = flat(mid, T.at(this.s));
    if (lag < 6) { this.s += (PACE + 0.15) * dt; this.stuck = 0; } else if ((this.stuck += dt) > 20) { this.s = T.nearest(mid).s; this.stuck = 0; }
    this.spoke -= dt;
    this.men.forEach((m, i) => {
      const s = Math.max(0, this.s + (i ? 5 : -6.5)); T.at(s, this.a, i ? 0.4 : 0);
      m.put(this.a.x, this.g.city.heightAt(this.a.x, this.a.z), this.a.z, this.a.yaw, lag < 6 ? 'walk' : i ? 'idle' : 'wave');
      const n = m.npc;
      if (!i && n && this.spoke <= 0 && flat(n.position, me) < 16) { this.spoke = 25; this.g.npcs.say(m.id, LINES[(this.g.tick >> 5) % LINES.length]!, { shout: true, ambient: true }); }
    });
    if (this.g.tick % 60 === 13 && (flat(mid, me) > 140 || this.s >= T.length - 2)) { if (flat(mid, me) > 45) this.clear(); }
  }
  private start(dir: 'in' | 'out', key: string) { const t = this.way(dir); if (!t) { this.done = key; return; } this.trail = t; this.done = key;
    // It is about to come by, wherever along the way he is (an hour is little more than a minute).
    const n = t.nearest(this.g.player.position); this.s = n.d < 60 ? Math.max(8, n.s - 70) : 8; }
  /** For the debug hook: the flock on this line, now. */
  force(points: readonly { x: number; z: number }[], at = 10) { this.clear(); this.trail = new Trail(smoothWay(points, this.g.city, 2.4)); this.s = at; this.appear(); }

  private appear() {
    const r = rng(hash32(this.seed, this.done)), T = this.trail!, n = 18, A = this.g.animals;
    for (let i = 0; i < n; i++) {
      const p = T.at(Math.max(0, this.s - i * 0.55), this.a, r.range(-0.9, 0.9)), c = this.g.city;
      const q = c.walkable(p.x, p.z) ? { x: p.x, z: p.z } : { ...T.at(Math.max(0, this.s - i * 0.55)) };
      const b = A.spawn(i % 5 === 4 ? 'goat' : 'sheep', { x: q.x, y: c.heightAt(q.x, q.z), z: q.z }, { yaw: p.yaw });
      if (b) this.beasts.push(b);
    }
    this.flock = A.flock!(this.beasts.map((b) => b.id));
    for (let i = 0; i < 2; i++) {
      const p = T.at(Math.max(0, this.s + (i ? 5 : -8))), w = this.cast.spawn({ role: 'herder', name: i ? 'shepherd boy' : 'shepherd', position: { x: p.x, y: p.y, z: p.z }, looks: { sex: 'm', age: i ? 'child' : 'adult', dress: 'kilt', carries: 'staff' } });
      if (w) this.men.push(new Puppet(this.g, w.id));
    }
    this.g.audio.play('sheep', { at: this.beasts[0]?.position });
  }
  clear() {
    for (const b of this.beasts) if (!b.ridden) this.g.animals.remove?.(b.id);
    for (const m of this.men) this.cast.drop(m.id);
    this.beasts = []; this.men = []; this.flock = null; this.trail = null; this.rest = 10;
  }
}
