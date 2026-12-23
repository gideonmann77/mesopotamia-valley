import type { Game, Prop, Vec3 } from '../core/api';
import type { Sling } from './sling';
import { Every, Extras, flat, line, yawTo, type Part } from './util';

const NEAR = 45, FAR = 80, TIME = 50;
const ROUNDS = [{ pots: 3, shots: 7, stake: 5, up: -4 }, { pots: 4, shots: 8, stake: 10, up: -1 }, { pots: 5, shots: 9, stake: 20, up: 3 }] as const;
/** Where the boys stand their pots: a line to throw from, and the foot of the bank it faces. */
export interface Ground { line: Vec3; mark: Vec3; ux: number; uz: number }

/** Boys at the rampart set pots along the bank and dare him to break them with a sling: three rounds, each for more silver. */
export class PotRange implements Part {
  private game!: Game; private extras!: Extras; private slow = new Every(0.5);
  ground: Ground | null = null; private here = false;
  private done = -1; private day = -1; private round = 0;
  on = false; private pots: Prop[] = []; private broken = 0; private shots = 0; private t = 0; private start = 0; private last = '';
  constructor(private sling: Sling) {}

  init(game: Game) {
    this.game = game; this.extras = new Extras(game); this.ground = findGround(game);
    game.save.register('pursuits.range', () => ({ round: this.round, day: this.day, done: this.done }), (d) => { this.stop(); this.round = d?.round ?? 0; this.day = d?.day ?? -1; this.done = d?.done ?? -1; });
    game.events.on('prop-broken', (e) => {
      if (!this.on || !this.pots.some((p) => p.id === e.propId)) return;
      if (flat(game.player.position, this.ground!.line) > 5) { const b = this.extras.ready('b0'); if (b) game.npcs.say(b.id, 'From the line! That one does not count!', { shout: true }); return; }
      this.broken++; if (this.broken >= ROUNDS[this.round]!.pots) this.finish(true);
    });
    game.interact.add({
      id: 'range:start', radius: 2.6, hold: 0.4, priority: 0.5,
      position: () => { const n = this.extras.ready('b0'); return n ? { x: n.position.x, y: n.position.y + 0.9, z: n.position.z } : { x: 0, y: -1000, z: 0 }; },
      prompt: () => { if (this.on || !this.extras.ready('b0') || this.done === game.clock.day) return null; const r = ROUNDS[this.round]!; return game.wallet.grains < r.stake ? null : `${r.pots} pots, ${r.shots} stones — bet the boys ${r.stake} grains`; },
      onUse: () => this.begin(),
    });
  }

  fixed(dt: number) {
    const g = this.game, q = this.ground;
    if (!q) return;
    if (this.on) { this.shooting(dt); return; }
    if (!this.slow.due(dt)) return;
    const d = flat(q.line, g.player.position), h = g.clock.hour, day = h > 7 && h < 18;
    if (this.day !== g.clock.day) { this.day = g.clock.day; this.round = 0; }
    if (this.here && (d > FAR || !day)) { this.here = false; this.extras.drop(); }
    if (!this.here && d < NEAR && day) {
      this.here = true;
      [0, 1, 2].forEach((i) => { const p = this.at(-1.2 - i * 0.3, 1.8 + i * 1.1); this.extras.put(`b${i}`, { role: 'child', name: ['Šumma-Sîn', 'Ḫunābum', 'Zababa-ibni'][i]!, looks: { age: 'child', sex: 'm' }, position: p, yaw: yawTo(p, q.mark) }, i === 0 ? 'wave' : 'idle'); });
      if (this.done !== g.clock.day && g.heat.level === 0) g.npcs.say(this.extras.get('b0')!.id, 'Uncle! I say you cannot hit a pot from here!', { shout: true });
    }
  }
  /** From the line: `on` metres toward the bank, `side` to the right. */
  private at(on: number, side: number): Vec3 { const q = this.ground!, x = q.line.x + q.ux * on - q.uz * side, z = q.line.z + q.uz * on + q.ux * side; return { x, y: this.game.city.heightAt(x, z), z }; }

  begin() {
    const g = this.game, r = ROUNDS[this.round]!, d = flat(this.ground!.line, this.ground!.mark);
    if (!g.wallet.pay(r.stake, 'a bet with the boys')) return;
    this.on = true; this.broken = 0; this.t = TIME; this.last = '';
    this.pots = Array.from({ length: r.pots }, (_, i) => g.props.spawn({ kind: i % 2 ? 'pot' : 'jar', position: this.at(d + r.up + (i % 2) * 1.2, (i - (r.pots - 1) / 2) * 1.7), owner: null, value: 1, name: 'cracked pot' }));
    if (this.sling.owned) { this.sling.bullets = Math.max(this.sling.bullets, r.shots); this.sling.take(true); } else this.sling.lend(true, r.shots);
    this.shots = r.shots; this.start = this.sling.bullets;
    const b = this.extras.ready('b0'); if (b) g.npcs.say(b.id, this.sling.lent ? 'Take mine. Round, round, and let go. Not at US.' : 'From the line! No walking up to them!');
    g.ui.addMarker({ id: 'range.pots', kind: 'objective', label: 'The pots', position: (({ x, y, z }) => ({ x, y: y + 3, z }))(this.at(d + r.up, 0)) });
  }
  private shooting(dt: number) {
    const g = this.game, used = this.start - this.sling.bullets, left = this.shots - used;
    this.t -= dt;
    if (flat(g.player.position, this.ground!.line) > 14 || !this.extras.ready('b0')) { this.finish(false); return; }
    // The last stone may still be in the air.
    if (this.t <= 0 || (left <= 0 && (this.t = Math.min(this.t, 1.5)) <= 0.1)) { this.finish(false); return; }
    const text = `Hold and let go: ${this.broken} of ${this.pots.length} pots   ·   ${Math.max(0, left)} stones   ·   ${Math.ceil(this.t)}`;
    if (text !== this.last) { this.last = text; line(g, text); }
  }
  private finish(won: boolean) {
    const g = this.game, r = ROUNDS[this.round]!, b = this.extras.ready('b0'), keeps = won && !this.sling.owned;
    if (keeps) this.sling.owned = true; // before the lending ends, or the pouch goes back with it
    this.stop();
    if (!won) { this.done = g.clock.day; if (b) g.npcs.say(b.id, 'Ha! My sister throws better, and she is four!'); g.ui.toast('The boys keep your silver', 'bad'); return; }
    g.wallet.add(r.stake * 2, 'won from the boys'); g.audio.play('job_done', { volume: 0.7 });
    if (keeps) { this.sling.take(true); g.ui.toast('The sling is yours. G puts it away', 'good'); }
    if (++this.round >= ROUNDS.length) { this.round = 0; this.done = g.clock.day; if (b) g.npcs.say(b.id, 'That was my mother\'s bowl. Run. Run!', { shout: true }); }
    else if (b) g.npcs.say(b.id, keeps ? 'Keep it. Keep it! Now farther up.' : 'Luck! Again, and farther up!');
  }
  private stop() {
    if (!this.on) return;
    this.on = false; for (const p of this.pots) if (!p.broken) this.game.props.remove(p.id);
    this.pots = []; this.game.ui.removeMarker('range.pots'); line(this.game, null); this.sling.lend(false);
  }
}

/** Open ground inside the wall, near the family's house, with the bank rising before it. */
export function findGround(g: Pick<Game, 'city'>): Ground | null {
  const city = g.city, home = city.plan.buildings[city.plan.home]!, runs = [...(city.wallRuns ?? [])], out: { q: Ground; d: number }[] = [];
  for (const w of runs) for (const t of [0.2, 0.35, 0.5, 0.65, 0.8]) {
    const m = { x: w.a.x + (w.b.x - w.a.x) * t, z: w.a.z + (w.b.z - w.a.z) * t }, ux = w.out.x, uz = w.out.z;
    const p = (d: number, s = 0) => { const x = m.x - ux * d - uz * s, z = m.z - uz * d + ux * s; return { x, y: city.heightAt(x, z), z }; };
    for (const d of [32, 29, 26]) {
      const from = p(d), mark = p(d - 15); let ok = city.walkable(from.x, from.z);
      for (let k = d - 21; ok && k <= d + 1; k += 1.5) for (const s of [-4, 0, 4]) { const q = p(k, s); if (city.buildingAt(q.x, q.z) >= 0 || city.waterAt(q.x, q.z)) { ok = false; break; } }
      if (ok) { out.push({ q: { line: from, mark, ux, uz }, d: flat(from, home) }); break; }
    }
  }
  return out.sort((a, b) => a.d - b.d)[0]?.q ?? null;
}
