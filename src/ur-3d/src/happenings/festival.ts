import type { Game, Npc, Vec3 } from '../core/api';
import { Puppet, type Cast } from './cast';
import { Column } from './column';
import type { Thing, Things } from './things';
import { flat, inView, spotOf } from './util';

/** What the calendar says about a day (content: docs/world/calendar.md). */
export interface Rite { id: string; name: string; public: boolean; places: string[]; boat: boolean; from: number; to: number }

/** The rite with a procession on this day, if there is one: the great days by morning, the moon's own days and the boat of light at dusk. */
export function riteOf(g: Pick<Game, 'content'>, month: number, day: number): Rite | null {
  const all = g.content.calendar?.months.find((m) => m.number === month)?.festivals.filter((f) => f.day === day) ?? [];
  const f = all.find((q) => q.public) ?? all.find((q) => /moon/.test(q.id));
  if (!f) return null;
  const boat = /boat_of_light/.test(f.id), dusk = boat || !f.public;
  return { id: f.id, name: f.name, public: f.public, places: f.places, boat, from: dusk ? 17.6 : 8, to: dusk ? 20.6 : 11.5 };
}

const HYMN = ['Nanna zà-mí! Praise be to Nanna!', 'Lamp of heaven, lord of Ur, look upon your city!', 'Make way for the god’s own! Make way!'];

/** The procession along the great way to the court of Nanna, with drums. */
export class Procession {
  private col: Column | null = null; private rite: Rite | null = null; private folk: { p: Puppet; back: number; side: number; anim: string; still: string }[] = [];
  private things: { t: Thing; back: number; side: number; y: number }[] = []; private lamp: ReturnType<Game['look']['addLamp']> | null = null;
  private done = ''; private beat = 0; private line = 0; private looked = 0; private told = false; private stirred = '';
  constructor(private g: Game, private cast: Cast, private store: Things) {}
  get here() { return this.folk.length > 0; }
  get at(): Vec3 | null { return this.folk[0]?.p.npc?.position ?? null; }

  private way(r: Rite): Vec3[] | null {
    const c = this.g.city, goal = spotOf(this.g, 'place.nanna_great_court') ?? spotOf(this.g, 'place.gate_of_nanna');
    const from = (r.boat ? spotOf(this.g, 'place.boat_landing') : null) ?? spotOf(this.g, 'place.great_gate');
    if (!goal || !from) return null;
    const gate = spotOf(this.g, 'place.gate_of_nanna'), a = gate ? c.findPath(from, gate)?.points : null, b = gate ? c.findPath(gate, goal)?.points : null;
    return a && b && a.length > 1 ? [...a, ...b.slice(1)] : c.findPath(from, goal)?.points ?? null;
  }
  fixedUpdate(dt: number) {
    const g = this.g, k = g.clock, key = `${k.day}`, me = g.player.position;
    if (!this.col) {
      if (g.tick % 60 !== 31 || this.done === key) return;
      const r = riteOf(g, k.month, k.dayOfMonth);
      if (!r || k.hour < r.from || k.hour > r.to) return;
      this.done = key; this.begin(r);
      return;
    }
    const R = this.rite!, near = this.col.trail.nearest(me);
    this.col.step(dt);
    if (!this.here) {
      // Unseen it goes as fast as the hours do; if he is by the way it is always just about to come.
      if (near.d > 90 || near.s < this.col.s) this.col.s += dt * 7;
      else if (near.s - this.col.s > 75) this.col.s = near.s - 75;
      if (this.col.done || k.hour > R.to + 1.5) { this.col = null; return; }
      const p = this.col.at(0);
      if (g.tick % 30 === 0 && flat(p, me) < 95 && flat(p, me) > 25 && !inView(g, p, 95, 0.4) && this.cast.free(R.public || R.boat ? 14 : 7)) this.appear(R);
      return;
    }
    for (const f of this.folk) { const p = this.col.at(f.back, f.side); f.p.put(p.x, p.y, p.z, p.yaw, this.col.v > 0.15 ? f.anim : f.still); }
    const bob = Math.sin(this.col.s * 4) * 0.025;
    for (const q of this.things) { const p = this.col.at(q.back, q.side), rx = Math.cos(p.yaw), rz = -Math.sin(p.yaw); q.t.set(p.x - Math.sin(p.yaw) * 0.3 * (q.side ? 1 : 0) + rx * 0, p.y + q.y + bob, p.z - Math.cos(p.yaw) * 0.3 * (q.side ? 1 : 0) + rz * 0, p.yaw); }
    if (this.lamp) { const p = this.col.at(R.boat ? 6.2 : 0.6); this.lamp.setPosition({ x: p.x, y: p.y + 2.1, z: p.z }); }
    const head = this.at ?? me, d = flat(head, me);
    this.beat -= dt; this.line -= dt;
    if (this.beat <= 0) { this.beat = 1.15; g.audio.play('drum', { at: head, volume: 0.8 }); }
    if (this.line <= 0 && d < 40) { this.line = 11; const n = this.folk[g.tick % 3]?.p.id; if (n !== undefined) g.npcs.say(n, HYMN[(g.tick >> 5) % HYMN.length]!, { shout: true, ambient: true }); g.audio.play('lilissu', { at: head }); }
    if (g.tick % 60 === 0) {
      this.bystanders(head);
      if (!this.told && d < 30 && inView(g, head, 30, 0.7) && ++this.looked >= 3) { this.told = true; for (const id of ['codex.festivals', 'codex.nanna']) if (g.codex.entry(id)) g.codex.discover(id); }
      if (this.col.done || d > 130) this.clear(this.col.done);
    }
  }
  private begin(r: Rite) {
    const w = this.way(r);
    if (!w || w.length < 2) return;
    this.rite = r; this.col = new Column(this.g, w, 12, 0.8); this.told = false; this.looked = 0;
    if (this.stirred !== r.id) { this.stirred = r.id; this.g.ui.toast(r.public ? `Today: ${r.name}` : r.name, 'info'); }
    this.g.events.emit('happening', { id: r.id, phase: 'began', at: this.col.at(0) });
  }
  /** Tools: today's procession (or this one), now, coming up on the player. */
  force(boat: boolean): boolean {
    this.clear(true); this.begin({ id: boat ? 'boat_of_light' : 'full_moon', name: boat ? 'Nanna’s boat of light' : 'The full moon', public: boat, places: [], boat, from: 0, to: 24 });
    if (!this.col) return false;
    const n = this.col.trail.nearest(this.g.player.position); this.col.s = Math.max(12, n.s - 16); this.appear(this.rite!);
    return this.here;
  }
  private appear(R: Rite) {
    const priest: Partial<Npc['looks']> = { sex: 'm', dress: 'priest', hair: 'shaven', beard: 'none' };
    const add = (back: number, side: number, name: string, looks: Partial<Npc['looks']>, anim = 'walk', still = 'idle') => { const p = this.col!.at(back, side), n = this.cast.spawn({ role: looks.dress === 'priest' ? 'priest' : 'townsperson', name, position: { x: p.x, y: p.y, z: p.z }, yaw: p.yaw, looks }); if (n) this.folk.push({ p: new Puppet(this.g, n.id), back, side, anim, still }); };
    const thing = (t: Thing, back: number, side: number, y: number) => this.things.push({ t, back, side, y });
    const o = { x: 0, y: -50, z: 0 };
    add(0, 0, 'the lamentation-priest', { ...priest, dress: 'priest', carries: 'staff' });
    add(1.6, -0.6, 'a drummer', priest, 'carry_walk', 'carry_idle'); thing(this.store.add('drum', o), 1.6, -0.6, 1.1);
    if (R.boat || R.public) {
      add(1.6, 0.6, 'a drummer', priest, 'carry_walk', 'carry_idle'); thing(this.store.add('drum', o), 1.6, 0.6, 1.1);
      if (R.boat) { for (const b of [4.6, 7.8]) for (const s of [-0.42, 0.42]) add(b, s, 'a bearer of the boat', priest, 'carry_walk', 'carry_idle'); thing(this.store.add('moonboat', o), 6.2, 0, 1.5); }
      else for (const b of [3.4, 4.9]) for (const s of [-0.55, 0.55]) { add(b, s, 'an offering-bearer', priest, 'carry_walk', 'carry_idle'); thing(this.store.add('bread_tray', o), b, s, 1.06); }
      for (let i = 0; i < 6; i++) add(9.6 + (i >> 1) * 1.4, i % 2 ? 0.7 : -0.7, 'one of the crowd', { sex: i % 3 ? 'm' : 'f', age: i === 4 ? 'child' : 'adult' }, 'walk', 'wave');
    } else for (const b of [3, 4.5, 6]) { add(b, 0, 'an offering-bearer', priest, 'carry_walk', 'carry_idle'); thing(this.store.add('bread_tray', o), b, 0, 1.06); }
    this.lamp = this.g.look.addLamp(o, { flicker: true, radius: 9, color: 0xffd58a });
  }
  /** People by the way stop and lift their hands. */
  private bystanders(head: Vec3) {
    let k = 0;
    for (const n of this.g.npcs.near(head, 11)) {
      if (this.cast.has(n.id) || n.role === 'watch' || n.role === 'soldier' || this.g.npcs.orderOf?.(n.id)?.kind !== 'default' || !['idle', 'walking', 'talking'].includes(n.state) || k >= 6) continue;
      k++; const order = { kind: 'stay', anim: k % 2 ? 'pray' : 'wave', face: Math.atan2(-(head.x - n.position.x), -(head.z - n.position.z)) } as const;
      this.g.npcs.order(n.id, order); this.held.push({ id: n.id, order, until: this.g.tick + 60 * 14 });
    }
    this.release(false);
  }
  private held: { id: number; order: object; until: number }[] = [];
  private release(all: boolean) { this.held = this.held.filter((h) => { if (!all && h.until > this.g.tick) return true; if (this.g.npcs.orderOf?.(h.id) === h.order) this.g.npcs.order(h.id, { kind: 'default' }); return false; }); }
  clear(over: boolean) {
    for (const f of this.folk) if (over) this.cast.dismiss(f.p.id); else this.cast.drop(f.p.id);
    for (const q of this.things) q.t.remove();
    this.lamp?.remove(); this.lamp = null; this.folk = []; this.things = []; this.release(true);
    if (over && this.rite) { this.g.events.emit('happening', { id: this.rite.id, phase: 'ended', at: { ...this.g.player.position }, outcome: 'done' }); this.col = null; this.rite = null; }
  }
}
