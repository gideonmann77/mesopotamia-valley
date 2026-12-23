import type { Game, Marker, Npc, NpcOrder, Prop, Vec3 } from '../core/api';
import type { JobDef, Line, PropSpec, Target, UseSpec } from './types';
import { along, door, far3, flat, lengthOf, spot, way, yawTo } from './where';

interface Actor {
  id: number;
  /** One of the city's own people, given back afterwards. */
  borrowed: boolean;
  order: NpcOrder;
  fixed: (() => Vec3) | null; fixedAt: Vec3 | null; face?: number;
  /** Where he is being sent, to notice when he is stuck. */
  goal: Vec3 | null; seenAt: Vec3; still: number;
}

/** A person's position is his own to change; jobs move him only out of sight or on a fixed spot. */
export function place(n: Npc, p: Vec3) { n.position.x = p.x; n.position.y = p.y; n.position.z = p.z; }

/** Actors whose part is over, walking off until nobody looks. */
export class Leavers {
  private list: { id: number; t: number }[] = [];
  constructor(private g: Game) {}
  add(id: number) { this.list.push({ id, t: 0 }); }
  step(dt: number) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const l = this.list[i]!, n = this.g.npcs.get(l.id);
      l.t += dt;
      if (!n) { this.list.splice(i, 1); continue; }
      const d = flat(n.position, this.g.player.position);
      if (d > 45 || (l.t > 8 && !inView(this.g, n.position)) || l.t > 60) { this.g.npcs.despawn(l.id); this.list.splice(i, 1); }
    }
  }
  clear() { for (const l of this.list) this.g.npcs.despawn(l.id); this.list = []; }
}

export function inView(g: Game, p: Vec3): boolean {
  const e = g.player.eye ?? g.player.position, f = g.player.forward(), dx = p.x - e.x, dz = p.z - e.z, d = Math.hypot(dx, dz);
  return d < 2 || (dx * f.x + dz * f.z) / (d * (Math.hypot(f.x, f.z) || 1)) > 0.45;
}

/** Lines said one after another while the player goes on moving. */
export class Speech {
  private queue: Line[] = [];
  private wait = 0;
  constructor(private speak: (who: string, text: string) => void) {}
  add(lines: readonly Line[]) { this.queue.push(...lines); }
  clear() { this.queue.length = 0; this.wait = 0; }
  get busy() { return this.queue.length > 0 || this.wait > 0; }
  step(dt: number) {
    if (this.wait > 0) { this.wait -= dt; return; }
    const l = this.queue.shift();
    if (!l) return;
    if (l[1]) this.speak(l[0], l[1]);
    this.wait = 1.2 + l[1].length * 0.055;
  }
}

/** One job in progress: everything its steps may touch, and the clearing up afterwards. */
export class Run {
  step = '';
  /** Seconds in this step, and in the job. */
  t = 0; total = 0;
  /** Seconds this step may take when that depends on the way, in place of its own `timeout`. */
  limit: number | null = null;
  /** Kept in the save: plain data only. */
  vars: Record<string, any> = {};
  /** The current step's own notes, thrown away with it. */
  local: Record<string, any> = {};
  readonly down = new Set<string>();
  /** Shoved or struck by the player since the step began. */
  readonly hit = new Set<string>();
  readonly speech: Speech;
  /** A tool plays this job: what cannot be done by teleporting is taken as done. */
  auto = false;
  private actors = new Map<string, Actor>();
  private things = new Map<string, number>();
  private animals = new Set<number>();
  private uses = new Map<string, { spec: UseSpec; step: string }>();
  private marks = new Map<string, string>();
  private off: (() => void)[] = [];
  private tick = 0;
  /** Heat before the last blow at a foe, to be put back. */
  private calm: number; private fair = false;

  constructor(readonly game: Game, readonly def: JobDef, private leavers: Leavers) {
    this.speech = new Speech((w, t) => this.say(w, t));
    this.calm = game.heat.points ?? 0;
    const name = (id: number) => { for (const [k, a] of this.actors) if (a.id === id) return k; return null; };
    this.off.push(
      game.events.on('npc-down', (e) => { const n = name(e.npc); if (n) this.down.add(n); }),
      game.events.on('npc-shoved', (e) => { const n = name(e.npc); if (n && e.by === 'player') this.blow(n); }),
      game.events.on('npc-struck', (e) => { const n = name(e.npc); if (n && e.by === 'player') this.blow(n); }),
    );
  }

  private blow(name: string) { this.hit.add(name); if (this.def.cast[name]?.foe) this.fair = true; }

  // ── places ──
  get me(): Vec3 { return this.game.player.position; }
  door(place: string, k = 0) { return door(this.game, place, k); }
  spot(p: { x: number; z: number }, k = 0) { return spot(this.game.city, p, k); }
  way(from: Vec3, to: Vec3) { return way(this.game.city, from, to); }
  at(t: Target | undefined): Vec3 | null {
    if (t === undefined) return null;
    if (typeof t === 'function') return t(this);
    const n = this.actors.has(t) || this.def.cast[t] ? this.actor(t) : null;
    if (n) return n.position;
    const p = this.thing(t);
    if (p) return p.held ? this.me : p.position;
    return t.startsWith('place.') ? this.door(t) : null;
  }
  near(t: Target, r: number, dy = 3.5): boolean {
    const p = this.at(t);
    return !!p && flat(p, this.me) <= r && Math.abs(p.y - this.me.y) <= dy;
  }

  // ── people ──
  has(name: string) { const a = this.actors.get(name); return !!a && !!this.game.npcs.get(a.id); }
  /** The person playing this part; called onto the stage if he is not there yet. */
  actor(name: string): Npc | null {
    const have = this.actors.get(name), g = this.game;
    if (have) { const n = g.npcs.get(have.id); if (n) return n; this.actors.delete(name); }
    const m = this.def.cast[name];
    if (!m) return null;
    const at = m.at(this);
    let n: Npc | null = null, borrowed = false;
    const real = m.person ? g.npcs.byPerson(m.person) : null;
    if (real) {
      n = real; borrowed = true;
      if (flat(n.position, at) > 3 && (m.fixed || n.indoors || flat(n.position, this.me) > 35 || !inView(g, n.position))) place(n, at);
      n.met = true;
    } else {
      n = g.npcs.spawn({ person: m.person, name: m.name, role: m.role ?? g.content.person(m.person ?? '')?.role ?? 'townsperson', looks: m.looks, position: at, pinned: true, scripted: true, speed: m.speed }) ?? null;
      if (n && (m.person || m.name)) n.met = !!m.person;
    }
    if (!n) return null;
    this.actors.set(name, { id: n.id, borrowed, order: { kind: 'default' }, fixed: null, fixedAt: null, goal: null, seenAt: { ...n.position }, still: 0 });
    if (m.speed) this.pace(name, m.speed);
    this.order(name, { kind: 'stay', at: m.fixed ? undefined : at, anim: m.anim });
    if (m.fixed) this.fix(name, () => m.at(this));
    return this.game.npcs.get(n.id);
  }
  order(name: string, o: NpcOrder) {
    const n = this.actor(name), a = this.actors.get(name);
    if (!n || !a) return;
    a.order = o; a.goal = null; a.still = 0; a.fixed = null; a.fixedAt = null;
    this.game.npcs.order(n.id, o);
  }
  /** Keep someone on a spot no street leads to. */
  fix(name: string, at: () => Vec3, face?: number) { const a = this.actors.get(name); if (a) { a.fixed = at; a.fixedAt = at(); a.face = face; const n = this.game.npcs.get(a.id); if (n) place(n, a.fixedAt); } }
  /** Through the streets to a place, helped on if he sticks. */
  send(name: string, to: Vec3, run = false) { this.order(name, { kind: 'goto', to, run }); const a = this.actors.get(name); if (a) a.goal = to; }
  /** Along exactly these points (roofs, or a chase that must not stick). */
  route(name: string, points: Vec3[]) { this.order(name, { kind: 'route', points }); }
  /** His own pace on a route or an errand. */
  pace(name: string, v: number) { const n = this.actor(name) as { speed?: number } | null; if (n) n.speed = v; }
  face(name: string, p: Vec3 = this.me) { const n = this.actor(name); if (n) this.order(name, { kind: 'stay', face: yawTo(n.position, p) }); }
  isDown(name: string) { return this.down.has(name) || this.actor(name)?.state === 'down'; }
  dismiss(name: string, to?: Vec3) {
    const a = this.actors.get(name);
    if (!a) return;
    this.actors.delete(name);
    const n = this.game.npcs.get(a.id) as (Npc & { speed?: number }) | null;
    if (!n) return;
    if (a.borrowed) { n.speed = undefined; this.game.npcs.order(a.id, { kind: 'default' }); return; }
    if (to || a.order.kind === 'fight' || a.order.kind === 'chase') this.game.npcs.order(a.id, to ? { kind: 'goto', to } : { kind: 'stay' });
    this.leavers.add(a.id);
  }
  regard(person: string, by: number) { const n = this.game.npcs.byPerson(person); if (n) n.regard = Math.max(-100, Math.min(100, n.regard + by)); }

  // ── speech ──
  lines(l: readonly Line[] | undefined) { if (l) this.speech.add(l); }
  say(who: string, text: string) {
    const shout = text.startsWith('!'), words = shout ? text.slice(1) : text, n = this.actor(who);
    if (!n) { this.game.ui.subtitle(this.def.cast[who]?.name ?? '', words); return; }
    this.game.npcs.say(n.id, words, { shout });
    // The people module lets only those in earshot be heard; what the job needs said is always read.
    if (far3(n.position, this.me) > (shout ? 30 : 14)) this.game.ui.subtitle(this.game.npcs.label?.(n.id) ?? n.name, words);
  }

  // ── things ──
  put(name: string, def: PropSpec): Prop | null {
    const have = this.thing(name);
    if (have) return have;
    const p = this.game.props.spawn(def) ?? null;
    if (p) this.things.set(name, p.id);
    return p;
  }
  thing(name: string): Prop | null { const id = this.things.get(name); return id === undefined ? null : this.game.props.get(id); }
  thingId(name: string) { return this.things.get(name); }
  hadThing(name: string) { return this.things.has(name); }
  lose(name: string) { const id = this.things.get(name); if (id !== undefined && this.game.props.get(id)) this.game.props.remove(id); this.things.delete(name); }
  keep(name: string) { this.things.delete(name); }
  ownAnimal(id: number) { this.animals.add(id); }

  // ── the screen ──
  use(id: string, spec: UseSpec) { this.uses.set(id, { spec, step: this.step }); this.game.interact.add({ priority: 7, ...spec, id: `job:${id}` }); }
  unuse(id: string) { if (this.uses.delete(id)) this.game.interact.remove(`job:${id}`); }
  /** As if the player held E on it. */
  press(id: string): boolean { const u = this.uses.get(id); if (!u || u.spec.prompt() === null) return false; u.spec.onUse(); return true; }
  mark(id: string, t: Target, kind: Marker['kind'] = 'objective', label?: string) {
    let last: Vec3 = this.at(t) ?? this.me;
    this.game.ui.addMarker({ id: `job:${id}`, kind, label, position: () => {
      const p = this.at(t); if (p) last = { x: p.x, y: p.y + (typeof t === 'string' && this.actors.has(t) ? 2.1 : 1.1), z: p.z }; return last;
    } });
    this.marks.set(id, this.step);
  }
  unmark(id: string) { if (this.marks.delete(id)) this.game.ui.removeMarker(`job:${id}`); }
  discover(...ids: string[]) { for (const id of ids) this.game.codex.discover(id); }
  toast(text: string, kind: 'info' | 'good' | 'bad' = 'info') { this.game.ui.toast(text, kind); }

  // ── life ──
  /** What belonged to the step just left. */
  endStep() {
    for (const [id, u] of [...this.uses]) if (u.step === this.step) this.unuse(id);
    for (const [id, s] of [...this.marks]) if (s === this.step) this.unmark(id);
    this.local = {}; this.t = 0; this.limit = null; this.hit.clear();
  }
  fixedUpdate(dt: number) {
    this.tick++; this.t += dt; this.total += dt;
    this.speech.step(dt);
    const g = this.game, heat = g.heat.points ?? 0;
    if (this.fair && heat > this.calm) { if (this.calm < 1) g.heat.clear(); else g.heat.add(this.calm - heat, 'a fair fight'); }
    this.fair = false; this.calm = g.heat.points ?? 0;
    for (const [, a] of this.actors) {
      const n = g.npcs.get(a.id);
      if (!n) continue;
      if (a.fixed) {
        if (this.tick % 30 === 0 || !a.fixedAt) a.fixedAt = a.fixed();
        if (n.state !== 'down') place(n, a.fixedAt);
        continue;
      }
      if (this.tick % 60 !== 0) continue;
      // The clock jumped and sent everyone home: this one is still wanted.
      if (a.borrowed && g.npcs.orderOf?.(a.id).kind === 'default' && a.order.kind !== 'default') g.npcs.order(a.id, a.order);
      if (a.goal) this.unstick(a, n);
    }
  }
  /** A second without getting on: helped along when nobody looks, or in any case after a while. */
  private unstick(a: Actor, n: Npc) {
    const goal = a.goal!;
    if (flat(n.position, goal) < 1.5) { a.goal = null; return; }
    a.still = flat(n.position, a.seenAt) < 0.5 ? a.still + 1 : 0;
    a.seenAt = { ...n.position };
    if (a.still < 5 || (a.still < 14 && flat(n.position, this.me) < 40 && inView(this.game, n.position))) return;
    const p = this.way(n.position, goal), q = along(p, Math.min(6, lengthOf(p)));
    place(n, this.spot(q)); a.still = 0;
    this.game.npcs.order(a.id, a.order);
  }
  end() {
    for (const f of this.off) f();
    this.off = [];
    this.speech.clear();
    for (const id of [...this.uses.keys()]) this.unuse(id);
    for (const id of [...this.marks.keys()]) this.unmark(id);
    for (const name of [...this.actors.keys()]) this.dismiss(name);
    for (const name of [...this.things.keys()]) this.lose(name);
    for (const id of this.animals) this.game.animals.remove?.(id);
    this.animals.clear();
    this.game.ui.objective(null);
  }
}
