import type { Anchor, Game, Vec3 } from '../core/api';
import { hash32, rng } from '../core/rng';
import { lengthOf, place, posts, Runner } from './race-rules';
import { clamp, Every, Extras, flat, line, openNear, yawTo, type Part } from './util';

const NEAR = 40, FAR = 75, STAKES = [5, 10, 20, 30];
const WORD = ['first', 'second', 'third', 'last'];
interface Square { id: string; x: number; z: number; y: number; course: Vec3[] | null }
interface Rival { key: string; id: number; run: Runner }

/** Round the block against the lads of the quarter: from one of three small squares and back to it. */
export class Footraces implements Part {
  private game!: Game;
  squares: Square[] = [];
  private here: Square | null = null; private extras!: Extras; private slow = new Every(0.5);
  private won = 0; private ranDay = new Map<string, number>();
  phase: 'none' | 'ready' | 'run' = 'none';
  private t = 0; private stake = 0; private me!: Runner; private rivals: Rival[] = []; private last = '';

  init(game: Game) {
    this.game = game; this.extras = new Extras(game);
    // The open places with no tavern: one in each of three quarters.
    const seen = new Set<string>();
    for (const a of [...game.city.anchors('game_board')].filter((q) => q.building === undefined).sort((p, q) => hash32('race', p.id) - hash32('race', q.id)) as Anchor[]) {
      if (seen.has(a.district) || seen.size >= 3) continue;
      const p = openNear(game.city, { x: a.x + 3.2, z: a.z + 1.4 }); if (!p) continue;
      seen.add(a.district); this.squares.push({ id: a.id, ...p, course: null });
    }
    game.save.register('pursuits.race', () => ({ won: this.won }), (d) => { this.won = d?.won ?? 0; this.stop(); });
    game.interact.add({
      id: 'race:start', radius: 2.4, hold: 0.4, priority: 0.5,
      position: () => { const n = this.extras.ready('r0'); return n ? { x: n.position.x, y: n.position.y + 1.2, z: n.position.z } : { x: 0, y: -1000, z: 0 }; },
      prompt: () => (this.phase !== 'none' || !this.here || !this.extras.ready('r0') || this.ranDay.get(this.here.id) === game.clock.day ? null : game.wallet.grains < this.pot ? null : `Race them round the block — ${this.pot} grains each`),
      onUse: () => this.begin(),
    });
  }
  private get pot() { return STAKES[Math.min(STAKES.length - 1, this.won)]!; }

  fixed(dt: number) {
    if (this.phase !== 'none') { this.racing(dt); return; }
    if (!this.slow.due(dt)) return;
    const g = this.game, p = g.player.position, h = g.clock.hour, day = h > 7 && h < 18;
    if (this.here && (!day || flat(this.here, p) > FAR)) { this.extras.drop(); this.here = null; }
    if (!this.here && day && !g.jobs.active) { const s = this.squares.find((q) => flat(q, p) < NEAR); if (s) this.gather(s); }
  }

  private gather(s: Square) {
    const g = this.game;
    s.course ??= courseFrom(g, s);
    if (!s.course) { this.squares = this.squares.filter((q) => q !== s); return; }
    this.here = s;
    const names = ['Ḫabil-Ea', 'Sukkallum', 'Warassa'];
    for (let i = 0; i < 3; i++) {
      const q = openNear(g.city, { x: s.x + (i - 1) * 1.1, z: s.z + (i % 2) * 0.9 }) ?? s;
      this.extras.put(`r${i}`, { role: 'townsperson', name: names[i]!, looks: { sex: 'm', age: 'young', dress: 'loincloth', beard: 'none', build: 'slight' }, position: { x: q.x, y: q.y, z: q.z }, speed: 5.55 + i * 0.3 + Math.min(0.45, this.won * 0.12) }, i ? 'idle' : 'wave', yawTo(q, g.player.position));
    }
    if (this.ranDay.get(s.id) !== g.clock.day && g.heat.level === 0) g.npcs.say(this.extras.get('r0')!.id, 'You! Long-legs! Can you run, or only walk about?', { shout: true });
  }

  begin() {
    const g = this.game, s = this.here, c = s?.course;
    if (!s || !c) return;
    this.stake = this.pot;
    if (!g.wallet.pay(this.stake, 'into the pot')) return;
    const p = posts(c); this.me = new Runner(p, 5.5);
    this.rivals = [0, 1, 2].flatMap((i) => { const n = this.extras.ready(`r${i}`); return n ? [{ key: `r${i}`, id: n.id, run: new Runner(p, 5) }] : []; });
    this.phase = 'ready'; this.t = 0; this.last = '';
    // Each on his own side of the way, so that they do not run in one another.
    this.rivals.forEach((r, i) => g.npcs.order(r.id, { kind: 'stay', face: yawTo(c[0]!, c[1]!), at: offset(c, 0, (i - 1) * 0.8) }));
    g.ui.addMarker({ id: 'race.post', kind: 'objective', label: 'Round the block', position: () => { const q = this.me.posts[this.me.next] ?? s; return { x: q.x, y: q.y + 1.6, z: q.z }; } });
    line(g, 'To the first post on the shout');
  }

  private racing(dt: number) {
    const g = this.game, p = g.player.position, c = this.here!.course!;
    const was = this.t; this.t += dt;
    if (this.phase === 'ready') {
      if (Math.floor(this.t / 0.8) !== Math.floor(was / 0.8)) g.audio.play('drum_dum', { volume: 0.9 });
      if (this.t > 2.4) {
        this.phase = 'run'; this.t = 0;
        this.rivals.forEach((r, i) => g.npcs.order(r.id, { kind: 'route', points: c.map((_, k) => offset(c, k, (i - 1) * 0.55)).slice(1) }));
        const n = this.extras.ready('r0'); if (n) g.npcs.say(n.id, 'Alik! Go!', { shout: true });
      }
      return;
    }
    if (g.player.mount !== null || g.player.mode === 'seized' || g.player.mode === 'down') { this.finish(4, 'They ran without you'); return; }
    if (this.me.at(p)) { g.audio.play('ui_tick', { volume: 1 }); if (this.me.done) { this.finish(place(99, this.rivals.map((r) => (r.run.done ? 100 : 0)))); return; } }
    let done = 0;
    for (const r of this.rivals) { const n = g.npcs.get(r.id); if (n) r.run.at(n.position); if (r.run.done) done++; }
    const next = this.me.posts[this.me.next]!;
    if (flat(next, p) > 85 || this.t > 160) { this.finish(4, 'They ran without you'); return; }
    if (done === this.rivals.length && done) { this.finish(4); return; }
    const w = place(this.me.score(p), this.rivals.map((r) => { const n = g.npcs.get(r.id); return n ? r.run.score(n.position) : 0; })), text = `Round the block   ·   ${WORD[Math.min(3, w - 1)]}   ·   post ${this.me.next + 1} of ${this.me.posts.length}`;
    if (text !== this.last) { this.last = text; line(g, text); }
  }

  private finish(at: number, why?: string) {
    const g = this.game, s = this.here!, n = this.extras.ready('r0');
    this.ranDay.set(s.id, g.clock.day);
    if (at === 1) {
      this.won++; g.wallet.add(this.stake * (this.rivals.length + 1), 'the pot'); g.audio.play('job_done'); g.ui.banner('First home', 'Šulgi ran from Nippur to Ur and back in a day. He said', 5);
      if (n) g.npcs.say(n.id, 'He had a start! Did he not have a start?'); for (const q of g.npcs.near(g.player.position, 20)) q.regard = Math.min(100, q.regard + 4);
    } else { g.audio.play('job_fail', { volume: 0.6 }); g.ui.toast(why ?? `${WORD[clamp(at, 1, 4) - 1]![0]!.toUpperCase()}${WORD[clamp(at, 1, 4) - 1]!.slice(1)} home. The pot is theirs`, 'bad'); if (n) g.npcs.say(n.id, 'Tomorrow, long-legs! Bring more silver!'); }
    this.stop();
  }
  private stop() {
    if (this.phase === 'none') return;
    this.phase = 'none'; this.game.ui.removeMarker('race.post'); line(this.game, null);
    const s = this.here; if (s) this.rivals.forEach((r) => { if (this.extras.ready(r.key)) this.game.npcs.order(r.id, { kind: 'goto', to: { x: s.x, y: s.y, z: s.z }, then: { kind: 'stay' } }); });
    this.rivals = [];
  }
}

/** Point `k` of the course, moved sideways. */
function offset(c: readonly Vec3[], k: number, side: number): Vec3 {
  const a = c[Math.max(0, k - 1)]!, b = c[Math.min(c.length - 1, k + 1)]!, l = flat(a, b) || 1, p = c[k]!;
  return { x: p.x - (b.z - a.z) / l * side, y: p.y, z: p.z + (b.x - a.x) / l * side };
}

/** A ring of streets of 170–330 m that comes back another way than it went. */
export function courseFrom(g: Pick<Game, 'city'>, s: { id: string; x: number; y: number; z: number }): Vec3[] | null {
  const city = g.city, r = rng(hash32('course', s.id)); let best: Vec3[] | null = null, bs = Infinity;
  for (let i = 0; i < 16; i++) {
    const a = r() * Math.PI * 2, d = r.range(45, 75), at = (w: number) => { const n = city.nearestNode(s.x + Math.cos(w) * d, s.z + Math.sin(w) * d); return { x: n.x, z: n.z }; };
    const A = at(a), B = at(a + r.range(1, 1.7));
    const legs = [city.findPath(s, A), city.findPath(A, B), city.findPath(B, s)];
    if (legs.some((l) => !l || l.points.length < 2)) continue;
    const c = legs.flatMap((l, k) => l!.points.slice(k ? 1 : 0)), len = lengthOf(c);
    if (len < 170 || len > 330 || c.some((p) => city.waterAt(p.x, p.z) && !/bridge/.test(String(city.surfaceAt(p.x, p.z))) && city.heightAt(p.x, p.z) < 0)) continue;
    // The same street twice is a dull race.
    let twice = 0; for (let u = 0; u < c.length; u++) for (let v = u + 4; v < c.length; v++) if (flat(c[u]!, c[v]!) < 4) twice++;
    const score = twice * 6 + Math.abs(len - 240) * 0.1;
    if (score < bs) { bs = score; best = c; }
  }
  if (!best) return null;
  const out = best.filter((p, i) => i === 0 || flat(p, best![i - 1]!) > 0.6).map((p) => ({ x: p.x, y: city.heightAt(p.x, p.z), z: p.z }));
  out.push({ x: s.x, y: s.y, z: s.z });
  return out;
}
