import { rng, type Rng } from '../core/rng';
import type { Animal, AnimalKind, Anchor, Building, CrimeKind, Game, Looks, Npc, NpcId, NpcOrder, NpcRole, Prop, PropDef, Vec2, Vec3 } from '../core/api';
import { hold, Puppet, type Cast } from './cast';
import type { Mood } from './director';
import type { Ropes, Thing, Things, ThingKind } from './things';
import { clearWay, flat, ground, inView, standAt, yawTo } from './util';

/** Where one can be staged: whatever its script needs to know about the spot. */
export interface Site { at: Vec3; building?: Building; anchor?: Anchor; /** A way through the spot, for those that pass by. */ way?: Vec3[]; to?: Vec3 }
/** What a script gives back while it runs: so many seconds, or until this is so. */
export type Beat = Generator<number | (() => boolean), void, void>;
export interface Happening {
  id: string; title: string;
  /** Bigger = likelier; 0 = not now. */
  weight(m: Mood): number;
  /** People it needs room for. */
  people: number;
  /** Seconds at most. */
  limit: number;
  /** Wants dry ground: seldom after rain. */
  dry?: boolean;
  /** How the street hears that it begins: a sound, and a shout where the script does not open with one. */
  cry: { sound: string; volume?: number; shout?: string };
  /** Passers-by make a ring round it, or turn to look as it goes past; left out, nobody minds it. */
  watched?: 'ring' | 'pass';
  /** Found when he has watched for three seconds. */
  codex: readonly string[];
  site(f: Finder): Site | null;
  play(s: Scene): Beat;
}
export type Outcome = 'done' | 'joined' | 'left' | 'late' | 'broke';
/** Farther than this and nobody is there to see it. */
const LEFT = 95;

/** Looks for a place 25–60 m ahead of the player that he is not looking at. */
export class Finder {
  constructor(readonly g: Game, readonly r: Rng, /** Tools: anything within reach will do, seen or not. */ readonly force = false) {}
  get me() { return this.g.player.position; }
  /** 0 = just right, more = worse; null = will not do. */
  private score(p: Vec3): number | null {
    const d = flat(p, this.me);
    if (d < (this.force ? 9 : 22) || d > (this.force ? 90 : 62) || Math.abs(p.y - this.me.y) > 14) return null;
    if (!this.force && inView(this.g, p, 70, 0.4)) return null;
    // Ahead of where he goes, for choice.
    const v = this.g.player.velocity, sp = Math.hypot(v.x, v.z), f = sp > 0.8 ? { x: v.x / sp, z: v.z / sp } : this.g.player.forward();
    const l = Math.hypot(f.x, f.z) || 1, ahead = ((p.x - this.me.x) * f.x + (p.z - this.me.z) * f.z) / (d * l);
    return Math.abs(d - 38) / 38 + (1 - ahead) * 0.7;
  }
  private best<T>(list: readonly T[], at: (t: T) => Vec3 | null, ok?: (t: T, p: Vec3) => boolean): { t: T; p: Vec3 } | null {
    let out: { t: T; p: Vec3 } | null = null, bs = Infinity;
    const near = list.filter((t) => { const q = t as unknown as Vec2; return !('x' in (t as object)) || flat(q, this.me) < 95; });
    for (const t of near) {
      const p = at(t);
      if (!p) continue;
      const s = this.score(p);
      if (s === null || s >= bs || (ok && !ok(t, p))) continue;
      out = { t, p }; bs = s;
    }
    return out;
  }
  /** In a street: with `room` metres of open ground round about. */
  street(room = 1.4): Site | null {
    const c = this.g.city, tries: Vec3[] = [];
    for (let i = 0; i < 26; i++) { const w = this.r() * Math.PI * 2, d = this.r.range(26, 56), n = c.nearestNode(this.me.x + Math.cos(w) * d, this.me.z + Math.sin(w) * d); tries.push(ground(c, n.x, n.z)); }
    const b = this.best(tries, (p) => p, (p) => this.open(p, room));
    return b && { at: b.p };
  }
  open(p: Vec2, room: number) { let n = 0; for (let k = 0; k < 8; k++) if (this.g.city.walkable(p.x + Math.cos(k * 0.785) * room, p.z + Math.sin(k * 0.785) * room)) n++; return n >= 7; }
  /** At the street door of a house (or whatever `ok` says). */
  door(ok: (b: Building) => boolean = (b) => b.kind === 'house' || b.kind === 'big_house'): Site | null {
    const c = this.g.city, b = this.best(c.buildingsNear(this.me.x, this.me.z, 66).filter((q) => q.doors.length > 0 && !q.ruined && ok(q)), (q) => doorstep(this.g, q));
    return b && { at: b.p, building: b.t };
  }
  anchor(kind: Anchor['kind'], what?: RegExp): Site | null {
    const c = this.g.city, b = this.best(c.anchors(kind).filter((a) => !what || what.test(a.what ?? '')), (a) => standAt(c, { x: a.x, z: a.z }, 0, 3));
    return b && { at: b.p, anchor: b.t };
  }
  /** A way along the streets that passes near the player: from `from` metres off to beyond him. */
  passing(from = 45, beyond = 55): Site | null {
    const c = this.g.city, s = this.street(1.1);
    if (!s) return null;
    const a = c.findPath(s.at, c.nearestNode(this.me.x, this.me.z))?.points;
    if (!a || a.length < 2) return null;
    let len = 0; for (let i = 1; i < a.length; i++) len += flat(a[i]!, a[i - 1]!);
    if (len > from * 3) return null;
    const mx = this.me.x - s.at.x, mz = this.me.z - s.at.z, l = Math.hypot(mx, mz) || 1;
    for (const turn of [0, 0.7, -0.7, 1.4, -1.4]) {
      const x = (mx * Math.cos(turn) - mz * Math.sin(turn)) / l, z = (mx * Math.sin(turn) + mz * Math.cos(turn)) / l, n = c.nearestNode(this.me.x + x * beyond, this.me.z + z * beyond);
      const b = c.findPath(c.nearestNode(this.me.x, this.me.z), n)?.points;
      if (b && b.length > 1 && flat(n, this.me) > beyond * 0.4) return { at: s.at, way: [...a, ...b.slice(1)], to: ground(c, n.x, n.z) };
    }
    return null;
  }
}
/** Outside the first street door, a step off the sill. */
export function doorstep(g: Pick<Game, 'city'>, b: Building, out = 1.1): Vec3 | null {
  const d = b.doors[0];
  if (!d) return null;
  const x = d.x + Math.cos(d.facing) * out, z = d.z - Math.sin(d.facing) * out;
  return g.city.walkable(x, z) ? ground(g.city, x, z) : null;
}

let serial = 0;
/** One happening in the street, from its first step to the last of its people walking off. */
export class Scene {
  readonly n = ++serial;
  readonly r: Rng;
  t = 0;
  /** The player has taken a hand in it. */
  joined = false;
  /** Which way it went, for tests and tools. */
  branch = '';
  outcome: Outcome | null = null;
  /** The thing itself, for looking at. */
  focus: Vec3;
  private script: Beat; private pause: number | (() => boolean) = 0;
  private folk = new Set<NpcId>(); private beasts = new Set<number>(); private props: number[] = []; private uses = new Set<string>(); private stuff: Thing[] = []; private offs: (() => void)[] = [];
  private carried: { p: Puppet; at: () => { x: number; y: number; z: number; yaw: number; anim: string } | null }[] = [];
  private lines: { a: () => Vec3 | null; b: () => Vec3 | null; sag: number }[] = [];
  private steps: ((dt: number) => void)[] = [];
  private announced = false; private spoke = false;
  private seen = 0; private gone = 0; private told = false;
  /** Who last knocked each of them about, the player or another. */
  private hands = new Map<NpcId, 'player' | NpcId>();
  private hits = new Map<NpcId, 'shoved' | 'struck'>(); private foes = new Set<NpcId>(); private calm: number; private fair = false;

  constructor(readonly g: Game, readonly def: Happening, readonly site: Site, private cast: Cast, private things: Things, seed: number) {
    this.r = rng(seed); this.focus = site.at; this.calm = g.heat.points ?? 0;
    this.offs.push(
      g.events.on('npc-shoved', (e) => {
        if (this.folk.has(e.npc)) this.hands.set(e.npc, e.by);
        if (e.by !== 'player' || !this.folk.has(e.npc)) return;
        // The same event tells of brushing against someone: that trips a thief, and is nothing to anyone else.
        const m = g.player.motion?.kind;
        if (m === undefined || m === 'shove' || this.foes.has(e.npc)) this.hit(e.npc, 'shoved');
      }),
      g.events.on('npc-struck', (e) => { if (this.folk.has(e.npc)) this.hands.set(e.npc, e.by); if (e.by === 'player' && this.folk.has(e.npc)) this.hit(e.npc, 'struck'); }));
    this.script = def.play(this);
  }
  get me() { return this.g.player.position; }
  private hit(id: NpcId, how: 'shoved' | 'struck') {
    this.hits.set(id, how);
    // A blow at a thief in the act is no crime: the heat it raised is put back at the next step, when the crime has been counted.
    if (this.foes.has(id)) this.fair = true;
  }

  // ── the players ──

  npc(role: NpcRole, name: string, at: Vec3, looks: Partial<Looks> = {}, speed?: number): Npc | null {
    const n = this.cast.spawn({ role, name, looks, position: at, yaw: yawTo(at, this.site.at), ...(speed ? { speed } : {}) });
    if (n) this.folk.add(n.id);
    return n;
  }
  /** He may be knocked about without the watch minding. */
  foe(n: Npc | null) { if (n) this.foes.add(n.id); }
  /** Off his feet by his own fault (or that of `by`), not the player's. */
  topple(n: Npc | null, dir: Vec3, force: number, by: Npc | null = n) { if (n) this.g.npcs.shoveFrom?.(n.id, dir, force, (by ?? n).id); }
  /** Has the player laid hands on him since last asked? */
  struck(n: Npc | null): 'shoved' | 'struck' | null { const h = n ? this.hits.get(n.id) ?? null : null; if (n && h) this.hits.delete(n.id); return h; }
  able(n: Npc | null): n is Npc { return !!n && this.cast.has(n.id) && n.state !== 'down' && n.state !== 'stunned'; }
  order(n: Npc | null, o: NpcOrder) { if (n && this.cast.has(n.id) && n.state !== 'down') this.g.npcs.order(n.id, o); }
  go(n: Npc | null, to: Vec3, run = false, then?: NpcOrder) { this.order(n, { kind: 'goto', to, run, ...(then ? { then } : {}) }); }
  pose(n: Npc | null, anim: string, look?: Vec2) { if (n) this.order(n, { kind: 'stay', anim, face: look ? yawTo(n.position, look) : n.yaw }); }
  say(n: Npc | null, text: string, shout = false) { if (n && shout) this.spoke = true; if (this.able(n)) this.g.npcs.say(n.id, text, { shout, ambient: !(this.joined && this.near(n.position, 9)) }); }
  has(id: NpcId) { return this.folk.has(id); }
  /** It begins: a sound that carries, and a shout, from someone standing by (`by`) or one of its own. */
  announce(by: () => Npc | null) {
    if (this.announced || this.outcome || this.t < 0.4) return;
    this.announced = true;
    const { sound, volume, shout } = this.def.cry;
    this.sound(sound, { ...this.focus }, volume);
    if (!shout || this.spoke) return;
    const own = [...this.folk].map((id) => this.g.npcs.get(id)).find((n) => this.able(n ?? null)) ?? null;
    const who = by() ?? own;
    if (who) this.g.npcs.say(who.id, shout, { shout: true, ambient: true });
  }
  /** A small crowd round the middle of it, looking on. */
  crowd(k: number, round: Vec2 = this.site.at, r = 3): Npc[] {
    const out: Npc[] = [];
    for (let i = 0; i < k; i++) {
      const w = (i / k) * Math.PI * 2 + this.r(), p = { x: round.x + Math.cos(w) * r, z: round.z + Math.sin(w) * r }, at = standAt(this.g.city, p, 0, 2);
      if (flat(at, round) < 1.2) continue;
      const f = this.r.chance(0.45), n = this.npc(this.r.chance(0.25) ? 'child' : 'townsperson', 'an onlooker', at, { sex: f ? 'f' : 'm' });
      if (n) { this.pose(n, 'idle', round); out.push(n); }
    }
    return out;
  }
  beast(kind: AnimalKind, at: Vec3, yaw = 0, owner: Npc | null = null): Animal | null {
    const b = this.g.animals.spawn(kind, at, { owner: owner?.id ?? null, yaw });
    if (b) this.beasts.add(b.id);
    return b;
  }
  /** His own now: it stays when the scene is over. */
  keep(b: Animal | null) { if (b) this.beasts.delete(b.id); }
  prop(def: PropDef): Prop { const p = this.g.props.spawn(def); this.props.push(p.id); return p; }
  thing(kind: ThingKind, at: Vec3): Thing { const t = this.things.add(kind, at); this.stuff.push(t); return t; }
  hold(n: Npc | null, what: Looks['carries']) { hold(n, what); }
  /** Move someone by hand from now on: `at` says where he is each step (null = let him be). */
  carry(n: Npc | null, at: () => { x: number; y: number; z: number; yaw: number; anim: string } | null) { if (n) this.carried.push({ p: new Puppet(this.g, n.id), at }); }
  /** Do this every step until the scene ends. */
  each(fn: (dt: number) => void) { this.steps.push(fn); }
  /** A rope between two moving points. */
  rope(a: () => Vec3 | null, b: () => Vec3 | null, sag = 0.2) { this.lines.push({ a, b, sag }); }
  lamp(at: Vec3) { const l = this.g.look.addLamp(at, { flicker: true, radius: 7 }); this.offs.push(() => l.remove()); return l; }
  smoke(at: Vec3, size: number, density: number) { const s = this.g.look.addSmoke?.(at, { size, density, color: 0x3a3430, rise: 1.6 }); if (s) this.offs.push(() => s.remove()); return s ?? null; }
  sound(name: string, at: Vec3 = this.focus, volume?: number) { this.g.audio.play(name, volume === undefined ? { at } : { at, volume }); }
  on<K extends Parameters<Game['events']['on']>[0]>(k: K, fn: Parameters<Game['events']['on']>[1]) { this.offs.push(this.g.events.on(k, fn as never)); }

  // ── what the player can do ──

  /** Something to press E on; gone when used or when the scene ends. */
  use(id: string, prompt: string | (() => string | null), at: Vec3 | (() => Vec3), fn: () => void, o: { hold?: number; radius?: number; stays?: boolean } = {}) {
    const key = `happening:${this.n}:${id}`;
    this.uses.add(key);
    this.g.interact.add({ id: key, position: at, radius: o.radius ?? 2.4, hold: o.hold ?? 0, priority: 5, prompt: typeof prompt === 'string' ? () => prompt : prompt, onUse: () => { if (!this.uses.has(key)) return; if (!o.stays) this.unuse(id); this.joined = true; fn(); } });
  }
  unuse(id: string) { const key = `happening:${this.n}:${id}`; if (this.uses.delete(key)) this.g.interact.remove(key); }

  pay(grains: number, why: string) { this.joined = true; this.g.wallet.add(grains, why); this.g.ui.toast(`+${this.g.wallet.format(grains)}: ${why}`, 'good'); this.g.audio.play('coins', { at: this.me }); }
  charge(grains: number, why: string): boolean { if (!this.g.wallet.pay(grains, why)) { this.g.ui.toast('Not enough silver.', 'bad'); return false; } this.joined = true; this.g.audio.play('coins', { at: this.me }); return true; }
  /** Those who saw it think better (or worse) of him. */
  regard(by: number, radius = 14) { for (const n of this.g.npcs.near(this.me, radius)) n.regard = Math.max(-100, Math.min(100, n.regard + by)); }
  /** They clap and call out. */
  cheer(line?: string) {
    let k = 0;
    for (const n of this.g.npcs.near(this.me, 12)) {
      if (k >= 5 || n.role === 'watch' || !['idle', 'gawking', 'walking', 'talking'].includes(n.state)) continue;
      if (this.folk.has(n.id)) this.pose(n, 'wave', this.me);
      if (k++ === 1 && line) this.g.npcs.say(n.id, line, { shout: true, ambient: true });
    }
  }
  /** Who laid hands on any of these: another of the street, or (nobody known) the first of them himself, who dropped it. */
  culprit(...them: Npc[]): 'player' | NpcId { for (const n of them) { const by = this.hands.get(n.id); if (by !== undefined) return by; } return them[0]!.id; }
  /** The player's own deed, or that of `by`: then it is cried over but not held against him. */
  crime(kind: CrimeKind, value: number, what: string, victim?: Npc | null, by: 'player' | NpcId = 'player', at: Vec3 = this.me) { if (by === 'player') this.joined = true; this.g.events.emit('crime', { kind, at: { ...at }, value, what, by, ...(victim ? { victim: victim.id } : {}) }); }
  learn(id: string) { if (this.g.codex.entry(id)) this.g.codex.discover(id); }

  // ── waiting ──

  near(p: Vec2, r: number) { return flat(p, this.me) < r && this.g.player.mode !== 'down'; }
  /** Until so, or so many seconds; true if it came about. */
  *until(ok: () => boolean, max: number): Generator<() => boolean, boolean, void> {
    const end = this.t + max; let yes = false;
    yield () => (yes = ok()) || this.t >= end;
    return yes;
  }
  /** Until he is there (or cannot get there). */
  *there(n: Npc | null, to: Vec2, max = 30, r = 1.6) { return yield* this.until(() => !this.able(n) || flat(n.position, to) < r, max); }
  /** Someone says his lines in turn, at the pace of speech. */
  *talk(...lines: [Npc | null, string, boolean?][]): Beat { for (const [n, text, loud] of lines) { this.say(n, text, loud); yield 1.4 + text.length * 0.045; } }

  // ── running ──

  /** True while it goes on. */
  step(dt: number): boolean {
    if (this.outcome) return false;
    this.t += dt;
    if (this.fair) { this.fair = false; const h = this.g.heat.points ?? 0; if (h > this.calm) { if (this.calm < 1) this.g.heat.clear(); else this.g.heat.add(this.calm - h, 'a fair fight'); } }
    const d = flat(this.focus, this.me), mind = d > LEFT;
    this.gone = mind ? this.gone + dt : 0;
    if (this.gone > 3) return this.finish('left');
    if (this.t > this.def.limit) return this.finish('late');
    try {
      for (const f of this.steps) f(dt);
      for (const c of this.carried) { const q = c.at(); if (q) c.p.put(q.x, q.y, q.z, q.yaw, q.anim); }
      if (typeof this.pause === 'number') { this.pause -= dt; if (this.pause > 0) return this.watch(dt, d); } else if (!this.pause()) return this.watch(dt, d);
      const n = this.script.next();
      if (n.done) return this.finish(this.joined ? 'joined' : 'done');
      this.pause = n.value;
    } catch (e) { console.error(`happening ${this.def.id}`, e); return this.finish('broke'); }
    return this.watch(dt, d);
  }
  /** Three seconds of looking at it, and he knows something more. */
  private watch(dt: number, d: number): boolean {
    this.calm = this.g.heat.points ?? 0;
    if (!this.told && this.g.tick % 12 === 0) {
      this.seen = d < 26 && inView(this.g, this.focus, 26, 0.72) ? this.seen + dt * 12 : this.seen;
      if (this.seen >= 3) { this.told = true; for (const id of this.def.codex) this.learn(id); }
    }
    return true;
  }
  draw(ropes: Ropes) { for (const l of this.lines) { const a = l.a(), b = l.b(); if (a && b && flat(a, b) < 14) ropes.put(a, b, l.sag); } }

  finish(how: Outcome): false {
    if (this.outcome) return false;
    this.outcome = how;
    try { this.script.return(); } catch { /* its own tidying failed; ours goes on */ }
    for (const u of this.uses) this.g.interact.remove(u);
    this.uses.clear();
    for (const o of this.offs) o();
    for (const t of this.stuff) t.remove();
    for (const id of this.folk) this.cast.dismiss(id);
    this.g.events.emit('happening', { id: this.def.id, phase: 'ended', at: { ...this.focus }, outcome: how });
    return false;
  }
  /** After the end: what is left lying goes when he is well away. True when nothing remains. */
  sweep(): boolean {
    const far = (p: Vec3) => flat(p, this.me) > 45;
    for (const id of this.beasts) { const b = this.g.animals.all.find((q) => q.id === id); if (!b || b.ridden || b.mine) this.beasts.delete(id); else if (far(b.position)) { this.g.animals.remove?.(id); this.beasts.delete(id); } }
    this.props = this.props.filter((id) => { const p = this.g.props.get(id); if (!p || p.held) return false; if (!far(p.position)) return true; this.g.props.remove(id); return false; });
    return !this.beasts.size && !this.props.length;
  }
}
export { clearWay };
