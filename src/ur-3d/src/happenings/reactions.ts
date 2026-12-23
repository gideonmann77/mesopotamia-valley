import type { Game, Npc, NpcOrder, Vec3 } from '../core/api';
import type { Scene } from './stage';
import { flat, standAt, yawTo } from './util';

/** The street has an opinion: about gallopers, fallen stalls and men worth following. */
const GALLOP = ['Mind the children! This is a street, not a field!', 'Ride, stranger! Ride!', 'He has the king’s donkey, or the king has him!', 'My basket! Look at my basket!'];
const FALLEN = ['All of it. Every last onion.', 'Who did that? Was it the wind? It was not the wind.', 'Pick it up before the dogs do.'];
const TAIL = ['That is him! That is the one!', 'Do it again! Do the jars again!', 'My mother says you will be hanged. Can we watch?', 'Where are you going? Is it a crime?'];

/** The ring: how far from the middle, how many, from how far they come. */
const RING = { r: 4.8, most: 8, from: 17 };

export class Reactions {
  private lent: { id: number; order: NpcOrder; until: number }[] = [];
  private broken: { at: Vec3; t: number }[] = []; private deeds: number[] = [];
  private t = 0; private quiet = { gallop: 0, stall: 0, tail: 0 }; private talk = 0; private fans: number[] = [];
  constructor(private g: Game) {
    g.events.on('prop-broken', (e) => this.broken.push({ at: { ...e.at }, t: this.t }));
    g.events.on('crime-witnessed', () => this.deeds.push(this.t));
  }
  /** Ask a passer-by to do something for a while; he goes back to his day by himself. */
  private lend(n: Npc, order: NpcOrder, seconds: number) { this.g.npcs.order(n.id, order); this.lent.push({ id: n.id, order, until: this.t + seconds }); }
  private idle(p: Vec3, r: number, role?: string) { return this.g.npcs.near(p, r, (n) => (!role || n.role === role) && n.role !== 'watch' && n.role !== 'soldier' && ['idle', 'walking', 'talking', 'gawking'].includes(n.state) && this.g.npcs.orderOf?.(n.id)?.kind === 'default'); }
  private pick<T>(a: readonly T[]) { return a[Math.floor(this.g.rand() * a.length)]!; }

  /** Somebody of the street close to it, to call the others. */
  caller(s: Scene): Npc | null { return this.idle(s.focus, 12).find((n) => !s.has(n.id)) ?? null; }
  private looking: { s: Scene; ids: Set<number> } | null = null;
  /** A scene draws eyes: a loose ring that leaves it room, or heads turned as it goes by. */
  watch(s: Scene | null) {
    if (this.looking && this.looking.s !== s) { for (const l of this.lent) if (this.looking.ids.has(l.id)) l.until = 0; this.looking = null; }
    const how = s?.def.watched, g = this.g;
    if (!s || !how || s.t < 0.4 || g.tick % 20 !== 3) return;
    const seen = (this.looking ??= { s, ids: new Set() }), mid = s.focus;
    if (how === 'pass') {
      for (const n of this.idle(mid, 9)) if (!s.has(n.id) && flat(n.position, mid) > 1.8 && seen.ids.size < 24 && !seen.ids.has(n.id)) { seen.ids.add(n.id); this.lend(n, { kind: 'stay', face: yawTo(n.position, mid) }, 5); }
      return;
    }
    if (seen.ids.size >= RING.most || s.t > 40) return;
    const taken = this.lent.filter((l) => seen.ids.has(l.id)).map((l) => (l.order.kind === 'goto' ? l.order.to : mid)), me = g.player.position;
    const places: Vec3[] = [];
    for (let k = 0; k < 14; k++) {
      const w = (k / 14) * Math.PI * 2 + s.n, r = RING.r + ((k * 5) % 3) * 0.45, x = mid.x + Math.cos(w) * r, z = mid.z + Math.sin(w) * r;
      // Open ground, seen from the middle, and never in front of the player's nose.
      if (!g.city.walkable(x, z) || !g.city.walkable((x + mid.x) / 2, (z + mid.z) / 2) || flat({ x, z }, me) < 1.6 || taken.some((q) => flat(q, { x, z }) < 1.5)) continue;
      places.push({ x, y: g.city.heightAt(x, z), z });
    }
    for (const n of this.idle(mid, RING.from).sort((a, b) => flat(a.position, mid) - flat(b.position, mid))) {
      if (seen.ids.size >= RING.most || !places.length) break;
      if (s.has(n.id) || seen.ids.has(n.id)) continue;
      const at = places.splice(places.reduce((b, q, i) => (flat(q, n.position) < flat(places[b]!, n.position) ? i : b), 0), 1)[0]!;
      seen.ids.add(n.id);
      this.lend(n, { kind: 'goto', to: at, then: { kind: 'stay', at, anim: seen.ids.size % 4 === 1 ? 'point' : 'idle', face: yawTo(at, mid) } }, s.def.limit);
    }
  }

  fixedUpdate(dt: number) {
    this.t += dt;
    const g = this.g;
    if (g.tick % 20 !== 9) return;
    const me = g.player.position, v = g.player.velocity;
    this.lent = this.lent.filter((l) => { if (l.until > this.t) return true; const o = g.npcs.orderOf?.(l.id); if (o && (o === l.order || (l.order.kind === 'goto' && o === l.order.then))) g.npcs.order(l.id, { kind: 'default' }); this.fans = this.fans.filter((f) => f !== l.id); return false; });
    if (g.player.mode === 'riding' && Math.hypot(v.x, v.z) > 4.6 && this.t > this.quiet.gallop) {
      const n = this.idle(me, 9)[0];
      if (n) { this.quiet.gallop = this.t + 9; g.npcs.say(n.id, this.pick(GALLOP), { shout: true, ambient: true }); }
    }
    this.broken = this.broken.filter((b) => this.t - b.t < 6);
    const last = this.broken[this.broken.length - 1];
    if (last && this.t > this.quiet.stall && this.broken.filter((b) => flat(b.at, last.at) < 4).length >= 4) {
      this.quiet.stall = this.t + 45;
      this.idle(last.at, 18).slice(0, 5).forEach((n, i) => { const at = standAt(g.city, last.at, i + 2); this.lend(n, { kind: 'goto', to: at, then: { kind: 'stay', at, anim: i % 3 === 1 ? 'point' : 'idle', face: yawTo(at, last.at) } }, 16 + i); if (i === 1) g.npcs.say(n.id, this.pick(FALLEN), { ambient: true }); });
    }
    this.deeds = this.deeds.filter((d) => this.t - d < 150);
    if (this.deeds.length >= 3 && g.heat.level < 2 && !this.fans.length && this.t > this.quiet.tail && g.player.mode === 'foot') {
      const kids = this.idle(me, 26, 'child').slice(0, 3);
      if (kids.length) { this.quiet.tail = this.t + 180; this.deeds = []; kids.forEach((n, i) => { this.fans.push(n.id); this.lend(n, { kind: 'follow', target: 'player', distance: 2.2 + i * 0.7, run: true }, 45 + i * 3); }); }
    }
    if (this.fans.length && this.t > this.talk) { this.talk = this.t + 9; const n = g.npcs.get(this.fans[Math.floor(g.rand() * this.fans.length)]!); if (n && flat(n.position, me) < 9) g.npcs.say(n.id, this.pick(TAIL), { shout: true, ambient: true }); }
  }
}
