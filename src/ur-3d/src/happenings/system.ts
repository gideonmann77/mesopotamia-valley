import type { Game, Lead, PackKind, System, Vec2 } from '../core/api';
import { hash32, rng } from '../core/rng';
import { Cast } from './cast';
import { Director, type Mood } from './director';
import { HAPPENINGS } from './events';
import { Procession, riteOf } from './festival';
import { Reactions } from './reactions';
import { Finder, Scene } from './stage';
import { Ropes, Things } from './things';
import { BoatTraffic, lanesOf } from './traffic/boats';
import { BrickTraffic } from './traffic/bricks';
import { HerdTraffic } from './traffic/herds';
import { marketDay, rains } from './traffic/schedule';
import { trainEnds, TrainTraffic } from './traffic/trains';
import { WaterWays } from './water';

const FREE = new Set(['foot', 'riding', 'boating', 'climbing', 'mantling', 'ladder', 'sliding']);

/** The street goes about its business, and now and then something happens in it. */
export class HappeningsSystem implements System {
  readonly name = 'happenings';
  cast!: Cast; things!: Things; private ropes!: Ropes;
  boats: BoatTraffic | null = null; trains!: TrainTraffic; herds!: HerdTraffic; bricks!: BrickTraffic;
  procession!: Procession; private reactions!: Reactions;
  director!: Director; scene: Scene | null = null;
  /** Over, but with things still lying about. */
  private after: Scene[] = [];
  private queue: string[] = []; private tried = 0; private game!: Game; private weather = 0; private rain = false; private toldDay = 0; private begun = false;
  /** The last to end: which, how and by which branch. */
  ended: [string, string, string] | null = null;
  /** Tools: no happenings by themselves. */
  hush = false;

  init(game: Game) {
    this.game = game;
    game.ui?.leads?.('happenings', () => this.leads());
    if (typeof window !== 'undefined') (window as unknown as { __urHappen: unknown }).__urHappen = this.hook();
  }
  /** What is going on: in the next street, and in the whole city today. */
  private leads(): Lead[] {
    const s = this.scene, k = this.game.clock, out: Lead[] = [];
    if (s) out.push({ id: `happening.${s.n}`, kind: 'happening', title: s.def.title, note: 'now', at: () => (this.scene === s ? s.focus : null) });
    const r = riteOf(this.game, k.month, k.dayOfMonth);
    if (r && k.hour < r.to) out.push({ id: 'today.rite', kind: 'today', title: r.name, note: k.hour < r.from ? (r.from > 12 ? 'this evening, along the great way' : 'this morning, along the great way') : 'now, along the great way', ...(this.procession?.here ? { at: () => this.procession.at } : {}) });
    if (marketDay(k.day) && k.hour < 18) out.push({ id: 'today.market', kind: 'today', title: 'Market day', note: 'more donkeys, more stalls, more people' });
    return out;
  }
  /** The first step: by now every other module has its place. */
  private begin() {
    const g = this.game, seed = g.city.plan.seed;
    this.begun = true;
    this.cast = new Cast(g); this.things = new Things(g); this.ropes = new Ropes(g);
    if (g.boats?.pilot) this.boats = new BoatTraffic(g, this.cast, this.things, lanesOf(g, new WaterWays(g.city)), seed);
    this.trains = new TrainTraffic(g, this.cast, trainEnds(g), seed);
    this.herds = new HerdTraffic(g, this.cast, seed); this.bricks = new BrickTraffic(g, this.cast, this.things);
    this.procession = new Procession(g, this.cast, this.things); this.reactions = new Reactions(g);
    this.director = new Director(hash32(seed, g.clock.day), HAPPENINGS);
    const again = () => { this.weather = 0; };
    g.events.on('day-started', again); g.events.on('game-loaded', again);
  }
  mood(): Mood {
    const g = this.game;
    return { hour: g.clock.hour, day: g.clock.day, heat: g.heat?.level ?? 0, job: !!g.jobs?.active, free: FREE.has(g.player.mode) && !g.ui?.modal, mud: g.mud ?? 0 };
  }

  fixedUpdate(dt: number) {
    const g = this.game;
    if (!this.begun) { if (g.tick < 2) return; this.begin(); }
    if (this.weather !== g.clock.day) this.tellWeather();
    this.wet();
    const h = g.clock.hour, busy = marketDay(g.clock.day) ? 1.3 : 1;
    this.boats?.fixedUpdate(dt, h);
    this.trains.fixedUpdate(dt, h, busy);
    this.herds.fixedUpdate(dt, h, g.clock.day);
    this.bricks.fixedUpdate(dt, h);
    this.procession.fixedUpdate(dt);
    this.reactions.watch(this.scene); this.reactions.fixedUpdate(dt);
    if (this.scene) { const s = this.scene; s.announce(() => (s.def.watched ? this.reactions.caller(s) : null)); if (!s.step(dt)) { this.ended = [s.def.id, s.outcome ?? '', s.branch]; this.after.push(s); this.scene = null; } }
    if (this.after.length && g.tick % 60 === 41) this.after = this.after.filter((s) => !s.sweep());
    if (!this.hush) this.direct(dt);
    this.cast.step(dt);
  }
  private direct(dt: number) {
    const m = this.mood();
    if (this.queue.length) { // one place looked for at a time
      if (Director.quiet(m)) { this.queue = []; return; }
      if (this.game.tick % 8 === 0) { const id = this.queue.shift()!; if (this.stage(id, false)) { this.queue = []; this.director.began(id); } }
      return;
    }
    this.queue = this.director.step(dt, m, !!this.scene || this.procession.here);
  }
  /** Begin this one if there is a place for it near the player. */
  stage(id: string, force: boolean): Scene | null {
    const def = HAPPENINGS.find((q) => q.id === id), g = this.game;
    if (!def || this.scene || !this.cast.free(def.people)) return null;
    const seed = hash32(g.city.plan.seed, id, g.clock.day, this.tried++);
    const site = def.site(new Finder(g, rng(seed), force));
    if (!site) return null;
    const s = (this.scene = new Scene(g, def, site, this.cast, this.things, seed));
    g.events.emit('happening', { id, phase: 'began', at: { ...site.at } });
    return s;
  }
  private tellWeather() {
    const g = this.game, day = (this.weather = g.clock.day), chance = g.content?.calendar?.months.find((m) => m.number === g.clock.month)?.weather.rainChance ?? 0;
    const rain = (this.rain = rains(g.city.plan.seed, day, chance));
    g.events.emit('weather', { rain, mud: rain });
  }
  /** Mud until noon, dry by six; and a word about it when he first sees the lanes by daylight. */
  private wet() {
    const g = this.game, h = g.clock.hour;
    g.mud = this.rain ? Math.max(0, Math.min(1, (18 - h) / 5)) : 0;
    if (!this.rain || this.toldDay === g.clock.day || h < 5.5 || h > 11 || !FREE.has(g.player.mode)) return;
    this.toldDay = g.clock.day;
    g.ui.toast('Rain in the night: the lanes are mud, and slow to run in', 'info');
  }
  update() {
    if (!this.begun) return;
    this.ropes.begin();
    this.boats?.draw(this.ropes); this.trains.draw(this.ropes); this.scene?.draw(this.ropes);
    this.ropes.draw();
  }

  /** window.__urHappen, for tools and tests. */
  private hook() {
    const self = this;
    return {
      list: HAPPENINGS.map((h) => h.id),
      stage: (id: string) => { self.scene?.finish('done'); if (self.scene) { self.after.push(self.scene); self.scene = null; } const s = self.stage(id, true); return s ? { at: s.site.at, to: s.site.to ?? null, way: s.site.way ?? null } : null; },
      end: () => { self.scene?.finish('done'); },
      hush: (v: boolean) => { self.hush = v; },
      state: () => ({
        scene: self.scene && { id: self.scene.def.id, t: self.scene.t, branch: self.scene.branch, at: { ...self.scene.focus } }, last: self.ended,
        people: self.cast?.size ?? 0, things: self.things?.out ?? 0, next: self.director?.left ?? 0, procession: self.procession?.at ?? null, herd: self.herds?.out ?? 0, herdAt: self.herds?.at ?? null,
        boats: self.boats?.boats.map((b) => ({ id: b.boat.id, kind: b.kind, trade: b.trade, lane: b.lane.id, x: b.boat.position.x, z: b.boat.position.z, yaw: b.boat.yaw, v: b.v, crew: b.crew.length, gang: b.gang.length, lost: b.lost })) ?? [],
        trains: self.trains?.trains.filter((t) => t.trail).map((t) => ({ n: t.n, s: t.s, length: t.trail!.length, at: t.trail!.at(t.s), load: t.load, beasts: t.beasts.length, scattered: t.scattered, stopped: t.stopped })) ?? [],
        bricks: self.bricks?.sites.map((s) => ({ at: s.at, crew: s.crew.length })) ?? [],
      }),
      train: (points: Vec2[], count: number, load: PackKind, at?: number) => !!self.trains.force(points, count, load, at),
      herd: (points: Vec2[], at?: number) => { self.herds.force(points, at); return self.herds.out; },
      procession: (boat: boolean) => self.procession.force(boat),
      system: self,
    };
  }
}
