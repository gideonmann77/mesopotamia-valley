import type { CrimeEvent, Game, GameEvents, HeatApi, Npc, NpcId, System, Vec3 } from '../core/api';
import { Dispatch } from './heat-dispatch';
import {
  BRIBE_REACH, HeatMeter, bribePrice, canBribe, classify, isEvading, isHidden, pointsFor, type HeatRecord,
} from './heat-rules';
import { byPlayer, beforeEyes, flat } from './heat-util';

const POLL = 12;                 // 5 Hz
const CLOAKS = new Set(['item.shawl', 'item.tunic', 'good.textile']);

/** Akkadian first, as the bible (§7) has it: composed for the game, not quoted from a source. */
const CALLS = {
  thief: ['Šarrāqum! Stop, thief!', 'Šarrāqum! Ṣabtāšu! Seize him!', 'Iṣbatā! Seize him!'],
  stand: ['Iziz! Stand where you are!', 'Iziz! Mannum atta? Stand! Who are you?', 'Iṣbatā! Seize him!'],
  soldier: ['Iziz! In the king’s name, stand!', 'Iṣbatā! Take him! Alive!', 'Cut him off! The lane, the lane!'],
};

/** Heat: what the city knows and how hard it looks for him (docs/v2/play.md §5). */
export class HeatSystem implements System, HeatApi {
  readonly name = 'heat';
  private game!: Game;
  private meter = new HeatMeter();
  private dispatch!: Dispatch;
  private lastLevel = 0;
  private _seen = false;
  private sinceSeen = 0;
  /** Where he was when last seen, or where the crime was: all that those who come can know. */
  private lastSeen: Vec3 = { x: 0, y: 0, z: 0 };
  private fast = false;
  private t = 0;
  private tension = -1;
  /** The chase now on: over when the level is back to 0. */
  private chase = { evaded: false, caller: null as NpcId | null, calledAt: 0, running: 0, nextCall: 0, cloak: 'none' as 'none' | 'ready' | 'worn' | 'spent' };
  private lastTrespass = -Infinity;
  private foes = new Set<NpcId>();
  private quiet = 0;
  /** Who has a hand on him (set by the grapple); and while he stands before the judges. */
  seizing: NpcId | null = null;
  /** Set by the grapple: one man has hold of him. */
  struggle: { by: NpcId; left: number } | null = null;
  frozen = false;

  init(game: Game) {
    this.game = game;
    this.dispatch = new Dispatch(game);
    game.heat = this;
    game.save.register('heat', () => this.meter.toJSON(), (d) => { this.dispatch.standDown(); this.foes.clear(); this.meter.fromJSON(d); this.changed(); });
    game.events.on('crime-witnessed', (e) => this.onWitnessed(e));
    game.events.on('damage-paid', (e) => {
      if (this.meter.withdraw((r) => r.kind === 'damage' && r.victim === e.owner, (r) => pointsFor(r.offence ?? 'damage', r.value))) { this.changed(); game.ui.toast('Paid for: they let it go', 'good'); }
    });
    game.events.on('item-changed', (e) => { if (e.delta > 0 && CLOAKS.has(e.item)) this.gotCloak(); });
    game.events.on('prop-taken', (e) => { if (e.kind === 'cloth') this.gotCloak(); });
    game.events.on('npc-spoke', (e) => {
      // The people module gives its chasers lines of their own: those count as calling on him too.
      const n = this.level > 0 ? game.npcs.get(e.npc) : null;
      if (n && (n.role === 'watch' || n.role === 'soldier') && this.chasers().includes(n)) this.called(n);
    });
    game.interact.add({
      id: 'heat:bribe', radius: BRIBE_REACH, priority: 10,
      position: () => this.bribable()?.position ?? { x: 0, y: -1000, z: 0 },
      prompt: () => (this.bribable() ? `Pay off the watchman — ${bribePrice(this.level)} grains` : null),
      onUse: () => { this.bribe(); },
    });
    game.interact.add({
      id: 'heat:cloak', radius: 2, priority: -0.9, hold: 0.8,
      position: () => beforeEyes(game),
      prompt: () => (this.level > 0 && !this._seen && this.chase.cloak === 'none' && [...CLOAKS].some((c) => game.wallet.has(c)) ? 'Change your cloak' : null),
      onUse: () => this.gotCloak(),
    });
  }

  // ── HeatApi ──
  get level() { return this.meter.level; }
  get points() { return this.meter.points; }
  get cooling() { return this.meter.cooling; }
  get seen() { return this._seen; }
  get record(): readonly HeatRecord[] { return this.meter.record; }
  get gatesBarred() { return this.level >= 3; }

  add(points: number, _why: string) { this.meter.add(points); this.sinceSeen = 0; this.lastSeen = { ...this.game.player.position }; this.changed(); }
  clear() { this.meter.clear(); this.changed(); this.dispatch.standDown(); }

  fair(npc: NpcId, on: boolean) { if (on) this.foes.add(npc); else this.foes.delete(npc); }

  bribe(): boolean {
    const n = this.bribable(), g = this.game;
    if (!n || !g.wallet.pay(bribePrice(this.level), 'a gift to the watchman')) return false;
    g.npcs.say(n.id, 'I saw a man run the other way. Atlak! Go!');
    this.quiet = 6;
    this.clear();
    if (g.codex.entry('codex.bribery')) g.codex.discover('codex.bribery');
    return true;
  }

  // ── for the judgment system ──
  chasers(): Npc[] { return this.dispatch.chasers(); }
  /** A few seconds after a bribe nobody lays hands on him. */
  get truce() { return this.quiet > 0; }

  // ── events ──
  private onWitnessed(e: GameEvents['crime-witnessed']) {
    if (this.frozen || !byPlayer(e)) return;
    // Never counted at all: counted and then forgiven, the marks on the screen would flash on and off.
    if ((e.kind === 'assault' || e.kind === 'shove') && e.victim !== undefined && this.foes.has(e.victim)) return;
    const g = this.game, now = g.tick / 60;
    if (e.kind === 'evading') { if (this.chase.evaded) return; this.chase.evaded = true; }
    const b = g.city.plan.buildings[g.city.buildingAt(e.at.x, e.at.z)];
    const offence = classify(e, { victimRole: e.victim !== undefined ? g.npcs.get(e.victim)?.role : null, sacred: b?.access === 'sacred' });
    if (offence === 'trespass' || offence === 'sacrilege') {
      // Standing in the same court is one offence, not one a second.
      const again = now - this.lastTrespass < 20 && this.meter.record.some((r) => r.offence === offence);
      this.lastTrespass = now;
      if (again) return;
    }
    const rec: HeatRecord = { ...e, at: { ...e.at }, offence };
    this.meter.witness(rec, pointsFor(offence, e.value));
    this.sinceSeen = 0;
    this.lastSeen = { ...e.at };
    this.changed();
  }

  private gotCloak() {
    if (this.level > 0 && this.chase.cloak === 'none') { this.chase.cloak = 'ready'; this.wearCloak(); }
  }
  /** It only helps if nobody watches him put it on. */
  private wearCloak() {
    if (this.chase.cloak !== 'ready' || this._seen) return;
    this.chase.cloak = 'worn';
    this.game.ui.toast('Another cloak: they are looking for the old one', 'good');
  }

  private changed() {
    const level = this.level, previous = this.lastLevel;
    if (level === previous) return;
    this.lastLevel = level;
    if (level === 0) {
      this.dispatch.standDown();
      this.chase = { evaded: false, caller: null, calledAt: 0, running: 0, nextCall: 0, cloak: 'none' };
      this._seen = false;
    }
    if (level === 5 && previous < 5) this.game.audio.play('horn', { volume: 1 });
    this.game.events.emit('heat-changed', { level, previous });
  }

  fixedUpdate(dt: number) {
    this.t++;
    if (this.t % 60 === 0) this.dispatch.sweep();
    if (this.quiet > 0) this.quiet -= dt;
    if (this.frozen) return;
    if (this.t % POLL === 0) this.poll(dt * POLL);
    this.sinceSeen += dt;
    this.meter.update(dt, this._seen, this.fast);
    this.changed();
    if (this.level >= 2 && this.t % 60 === 0) this.dispatch.tick(this.level, this.sinceSeen < 10, this._seen, this.lastSeen);
  }

  private poll(dt: number) {
    const g = this.game, level = this.level;
    let caller: Npc | null = null;
    if (level > 0) {
      this.dispatch.watchPosts(level);
      let best = Infinity;
      for (const n of this.chasers()) {
        if (!this.dispatch.sees(n)) continue;
        const d = flat(n.position, g.player.position);
        if (d < best) { best = d; caller = n; }
      }
      const was = this._seen;
      this._seen = !!caller;
      if (this._seen) { this.sinceSeen = 0; this.lastSeen = { ...g.player.position }; if (!was && this.chase.cloak === 'worn') this.chase.cloak = 'spent'; }
      else this.wearCloak();
      if (caller && best < 24) this.callOut(caller, best);
      this.watchForRunning(dt);
      this.fast = !this._seen && this.wellHidden();
    } else { this._seen = false; this.fast = false; }
    const tension = level === 0 ? 0 : this._seen ? level / 5 : (level / 5) * 0.45 * (1 - 0.5 * this.cooling);
    if (Math.abs(tension - this.tension) > 0.01 || (tension === 0 && this.tension !== 0)) { this.tension = tension; g.audio.setTension(tension); }
  }

  private wellHidden(): boolean {
    const g = this.game, p = g.player.position;
    if (this.chase.cloak === 'worn') return true;
    if (isHidden(g.player.visibility, g.player.crouching, g.clock.daylight) || g.city.waterAt(p.x, p.z)?.kind === 'marsh') return true;
    if (g.city.buildingAt(p.x, p.z) === g.city.plan.home) return true;
    return g.player.grounded && p.y - g.city.heightAt(p.x, p.z) > 2.5 && !g.city.walkable(p.x, p.z);
  }

  /** Men on duty call on him to stand; if he then runs, that is one more thing against him. */
  private callOut(n: Npc, distance: number) {
    const now = this.game.tick / 60;
    if ((n.role !== 'watch' && n.role !== 'soldier') || now < this.chase.nextCall) return;
    const thief = this.meter.record.some((r) => r.kind === 'theft' || r.kind === 'animal_theft');
    const lines = n.role === 'soldier' ? CALLS.soldier : thief ? CALLS.thief : CALLS.stand;
    this.game.npcs.say(n.id, lines[Math.floor(this.game.rand() * lines.length)]!, { shout: distance > 4 });
    this.called(n);
  }
  private called(n: Npc) {
    const now = this.game.tick / 60;
    this.chase.nextCall = now + 7 + 3 * this.game.rand();
    if (this.chase.caller === null && flat(n.position, this.game.player.position) < 30) { this.chase.caller = n.id; this.chase.calledAt = now; }
  }

  private watchForRunning(dt: number) {
    const c = this.chase, g = this.game;
    if (c.evaded || c.caller === null || g.tick / 60 - c.calledAt < 1) return;
    const n = g.npcs.get(c.caller);
    if (!n) { c.caller = null; return; }
    c.running = isEvading(g.player.position, g.player.velocity, n.position) ? c.running + dt : 0;
    if (c.running < 0.8 || !this._seen) return;
    const e: CrimeEvent = { kind: 'evading', at: { ...g.player.position } };
    g.events.emit('crime-witnessed', { ...e, witness: n.id });
  }

  private bribableAt = -1;
  private bribableNow: Npc | null = null;
  private bribable(): Npc | null {
    if (this.bribableAt !== this.game.tick) { this.bribableAt = this.game.tick; this.bribableNow = this.findBribable(); }
    return this.bribableNow;
  }
  private findBribable(): Npc | null {
    const g = this.game;
    if (this.level < 1 || this.level > 3 || this.frozen) return null;
    let best: Npc | null = null, bd = Infinity;
    for (const n of this.chasers()) {
      const distance = flat(n.position, g.player.position);
      if (distance < bd && canBribe({ level: this.level, role: n.role, distance, seizing: this.seizing !== null, grains: g.wallet.grains })) { best = n; bd = distance; }
    }
    return best;
  }
}
