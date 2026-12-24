import type {
  CrimeEvent, Game, Looks, Npc, NpcApi, NpcId, NpcOrder, PersonData, SpawnNpc, System, Vec3,
} from '../../core/api';
import { hash32, mulberry32 } from '../../core/rng';
import type { AnimName, Bodies, CreateBodies } from '../body/api';
import { Agent, type ReactKind } from './agent';
import { fillerCast, guard, looksFor, placeholderCast } from './cast';
import { absent, Places, placeByHour, tickDay, tickDayFar } from './daily';
import { StreetGraph } from './graph';
import { Footing } from './footing';
import { SpatialHash } from './hash';
import * as L from './lines';
import { followRoute, lineClear, tickHop } from './move';
import { beginOrder, tickOrder } from './orders';
import { inCone, sightRange } from './perception';
import { appease, onBroken, dodge, endReact, endTalk, onCrime, onNoise, setReact, shoved, struck, tickReact } from './react';
import { inStall, stallOf, type Stall } from './stalls';
import { MUSTER, PROCESSION } from './schedule';
import { rng } from '../../core/rng';
import { Households } from './household';
import { Route } from './route';

/**
 * The people of Ur (docs/v2/play.md §5, §8): who they are, where they are at this hour, what
 * they see and what they do about it. Near the player each is simulated in full; the rest
 * keep their day in the abstract, a position moved along the streets once a second.
 */
const ACTIVE_IN = 125, ACTIVE_OUT = 150;
const HEAR = 14, HEAR_SHOUT = 30;
/** Invented neighbours that fill out the named cast. */
const FILL = 540;

export interface NpcOptions {
  bodies: CreateBodies;
  /** How many invented neighbours (default 620). */
  fill?: number;
  /** Spawn the watch and the soldiers (default yes). */
  guards?: boolean;
  /** Size of the stand-in cast when no content is loaded (default 120). */
  placeholder?: number;
}

interface PlayerView extends Vec3 { vx: number; vz: number; speed: number; high: boolean; away: boolean;
  /** Whom he is in talk with, and where that one stands: nobody walks through between them. */
  with: NpcId | null; wx: number; wz: number }
interface Chat { a: Agent; b: Agent; at: number; step: number; until: number }

export class NpcSystem implements System, NpcApi {
  readonly name = 'npcs';
  game!: Game;
  now = 0;
  readonly list: Agent[] = [];
  readonly hash = new SpatialHash(3, 1024);
  graph!: StreetGraph;
  places!: Places;
  readonly house = new Households(this);
  bodies: Bodies | null = null;
  rand: () => number = () => 0.5;
  /** The player as the people see him, refreshed each step. */
  readonly pl: PlayerView = { x: 0, y: 0, z: 0, vx: 0, vz: 0, speed: 0, high: false, away: false, with: null, wx: 0, wz: 0 };
  /** Where a chaser stood when one last had the player in sight. */
  readonly sighting = { t: -1e9, by: 0, x: 0, z: 0, at: { x: 0, y: 0, z: 0 } };
  readonly goal: Vec3 = { x: 0, y: 0, z: 0 };
  readonly witnesses: Agent[] = [];
  /** Thefts nobody saw: the owner will notice within the minute. */
  readonly missed: { id: NpcId; at: number }[] = [];

  private footing!: Footing;
  private ids = new Map<NpcId, Agent>();
  private persons = new Map<string, Agent>();
  private nextId = 1;
  private seed = 1;
  private tick = 0;
  private paths = 0;
  private lastElapsed = 0;
  private order_: Agent[] = [];
  private active: Agent[] = [];
  private chats: Chat[] = [];
  private barkAt = -1e9; private barkPri = 0;
  private range = 35;
  private saved: Record<string, [number, number, number]> | null = null;
  private way: Vec3[] | null = null;
  private scratch = new Int32Array(48);
  private chasing = 0;
  private drawnTick = 0;

  constructor(private opts: NpcOptions) {}

  // ───────────── boot ─────────────

  async init(game: Game) {
    this.game = game;
    this.footing = new Footing(game);
    this.seed = game.city.plan.seed;
    this.rand = mulberry32(hash32(this.seed, 'npcs'));
    this.graph = new StreetGraph(game.city.plan);
    this.places = new Places(game.city);
    this.obstruct();
    this.places.goods = (x, z) => !!this.stallAt(x, z, 0.2);
    this.bodies = await this.opts.bodies(game);
    this.populate();
    game.npcs = this;
    game.events.on('crime', (e) => this.onDeed(e));
    game.events.on('noise', (e) => onNoise(this, e));
    game.events.on('prop-broken', (e) => onBroken(this, e));
    game.events.on('hour', () => this.gossipHour());
    game.save.register('npcs', () => this.toSave(), (d) => this.fromSave(d));
    game.interact.add({
      id: 'npc:talk', priority: -5, radius: 2.4,
      position: () => { const a = this.talkable(); return a ? { x: a.position.x, y: a.position.y + 1.3, z: a.position.z } : { x: 0, y: -1000, z: 0 }; },
      prompt: () => { const a = this.talkable(); return a ? `Talk to ${a.met ? a.name : lower(L.roleLabel(a))}` : null; },
      onUse: () => { const a = this.talkable(); if (a) this.greet(a, true); },
    });
    this.lastElapsed = game.clock.elapsed;
    this.look();
    this.retier();
  }

  /** Stalls, wells, trees and the like stand in the open: known to those who walk round them. */
  readonly things = new SpatialHash(3, 4096);
  stalls: Stall[] = [];
  readonly stallHash = new SpatialHash(4, 1024);
  /** The stall whose goods lie here, if any. */
  stallAt(x: number, z: number, pad = 0): Stall | null {
    const n = this.stallHash.query(x, z, 1.7 + pad * 1.5, this.scratch2);
    for (let i = 0; i < n; i++) { const q = this.stalls[this.scratch2[i]!]!; if (inStall(q, x, z, pad)) return q; }
    return null;
  }
  private scratch2 = new Int32Array(8);
  thingR = new Float32Array(0); thingX = new Float32Array(0); thingZ = new Float32Array(0);
  private obstruct() {
    const R: Partial<Record<string, number>> = { well: 0.8, oven: 0.55, tree: 0.3, prop_cluster: 0.55, shrine: 0.35, fire: 0.45, game_board: 0.3 };
    const c = this.game.city, l = c.plan.anchors.filter((a) => R[a.kind] !== undefined && c.buildingAt(a.x, a.z) < 0);
    this.stalls = c.plan.anchors.filter((a) => a.kind === 'stall').map(stallOf);
    this.stalls.forEach((q, i) => this.stallHash.insert(i, q.x, q.z));
    this.thingR = new Float32Array(l.length); this.thingX = new Float32Array(l.length); this.thingZ = new Float32Array(l.length);
    l.forEach((a, i) => { this.things.insert(i, a.x, a.z); this.thingR[i] = R[a.kind]!; this.thingX[i] = a.x; this.thingZ[i] = a.z; });
  }

  private populate() {
    const g = this.game, quarters = this.quarters();
    let people: readonly PersonData[] = g.content.people ?? [];
    if (!people.length) people = placeholderCast(this.opts.placeholder ?? 120, quarters.length ? quarters : ['old_quarter'], this.seed);
    const used = new Set(people.map((p) => p.name));
    const all: PersonData[] = [...people, ...fillerCast(this.opts.fill ?? FILL, quarters.length ? quarters : ['old_quarter'], used, this.seed)];
    for (const p of all) used.add(p.name);
    for (const p of all) this.enrol(p);
    if ((this.opts.fill ?? FILL) > 0) this.staff(used);
    // Sixteen priests are procession enough for a street; those of the named cast first.
    this.list.filter((a) => a.role === 'priest').forEach((a, i) => { a.file = i < 16 ? i : -1; });
    if (this.opts.guards !== false) this.post(used);
  }

  /** Every stall that is dressed with goods has its keeper: the vendors take theirs, invented neighbours the rest. */
  private staff(used: Set<string>) {
    for (const a of this.list) if (a.role === 'vendor') this.places.postFor(a, a.data?.schedule?.length ? a.data.work ?? '' : '');
    for (const q of this.places.unkept()) {
      const [p] = fillerCast(1, [q.district ?? this.game.city.districtAt(q.x, q.z) ?? 'old_quarter'], used, hash32(this.seed, q.id), `neighbour.${q.id}`, 'vendor');
      used.add(p!.name);
      const a = this.enrol(p!); this.places.keep(a, q); placeByHour(this, a);
    }
  }
  /** Who keeps this stall (by anchor id), whether or not he is there now; null = nobody, and it stays shut. */
  keeperOf(stall: string): NpcId | null { return this.places.keepers.get(stall)?.id ?? null; }

  /** Districts where people live, the crowded ones more than once. */
  private quarters(): string[] {
    const out: string[] = [], plan = this.game.city.plan;
    for (const d of plan.districts) {
      if (!plan.nodes.some((n) => n.district === d.id)) continue;
      const w = d.id === 'old_quarter' || d.id === 'east_quarter' ? 4 : d.kind === 'quarter' ? 3 : d.id === 'karum' || d.kind === 'precinct' || d.kind === 'harbour' ? 2 : d.kind === 'fields' ? 2 : d.kind === 'marsh' ? 1 : 0;
      for (let i = 0; i < w; i++) out.push(d.id);
    }
    return out;
  }

  private enrol(p: PersonData): Agent {
    const looks: Looks = { ...looksFor(rng(hash32(this.seed, p.id, 'looks')), p.role, p.looks.sex ?? 'm', p.looks.age ?? 'adult'), sex: 'm', age: 'adult', ...strip(p.looks) };
    const a = this.add(new Agent(this.nextId++, { person: p.id.startsWith('neighbour.') || p.id.startsWith('ward.') ? null : p.id, name: p.name, role: p.role, looks, position: { x: 0, y: 0, z: 0 }, seed: this.seed, data: p }));
    this.places.settle(a);
    placeByHour(this, a);
    return a;
  }

  /** The ward's men, the gate watch and the General's soldiers. All invented: the record keeps no roster. */
  private post(used: Set<string>) {
    const c = this.game.city, plan = c.plan;
    const man = (role: 'watch' | 'soldier', id: string, district: string, hours: [number, number], pts?: Vec3[], face?: number) => {
      const p = guard(role, `ward.${id}`, district, used, this.seed);
      p.hours = hours;
      const looks = p.looks as Looks;
      const a = this.add(new Agent(this.nextId++, { person: null, name: p.name, role, looks, position: { x: 0, y: 0, z: 0 }, seed: this.seed, data: p }));
      if (pts) a.post = { kind: 'beat', pts, face };
      this.places.settle(a);
      placeByHour(this, a);
      return a;
    };
    // A quarter may be drawn in more than one piece; it has one ward.
    const wards = new Map(plan.districts.map((d) => [d.id, d]));
    for (const d of wards.values()) {
      if ((d.kind !== 'quarter' && d.id !== 'karum') || !plan.nodes.some((n) => n.district === d.id)) continue;
      const day = d.id === 'old_quarter' || d.id === 'east_quarter' ? 3 : 2;
      for (let i = 0; i < day; i++) man('watch', `${d.id}.day${i}`, d.id, [6, 18.6]);
      man('watch', `${d.id}.night`, d.id, [18.2, 6.2]);
    }
    // Posts the city marks out: at the gates, the barracks, the temple doors.
    const marked = plan.anchors.filter((q) => q.kind === 'gate_post');
    const nights: { x: number; z: number }[] = [];
    for (const q of marked) {
      const door = q.what !== 'watch' && q.what !== 'soldier';
      if (door && (q.district !== 'precinct' || hash32(q.id) % 2)) continue;
      const near = plan.wall.gates.find((g) => Math.hypot(g.x - q.x, g.z - q.z) < 40);
      const role = q.what === 'soldier' || /great/.test(near?.id ?? '') ? 'soldier' as const : 'watch' as const;
      const at = [this.places.spot(q.x, q.z)], face = Math.atan2(-Math.cos(q.rot), Math.sin(q.rot));
      man(role, `${q.id}.day`, q.district, [5.8, 18.4], at, face);
      // At night one man of each pair sleeps while the other keeps the gate shut.
      if (door ? hash32(q.id) % 4 === 0 : !nights.some((o) => Math.hypot(o.x - q.x, o.z - q.z) < 14)) { nights.push(q); man(role, `${q.id}.night`, q.district, [18.2, 6], at, face); }
    }
    for (const g of marked.length ? [] : plan.wall.gates) {
      const role = /great/.test(g.id + g.name.toLowerCase()) ? 'soldier' as const : 'watch' as const;
      const d = c.districtAt(g.x, g.z) ?? 'rampart';
      for (let i = 0; i < 4; i++) {
        const side = i % 2 ? 1 : -1, x = g.x + Math.cos(g.rot) * side * (g.width / 2 - 0.5), z = g.z - Math.sin(g.rot) * side * (g.width / 2 - 0.5);
        man(i < 2 || role === 'watch' ? role : 'soldier', `gate.${g.id}.${i}`, d, i < 2 ? [5.8, 18.4] : [18.2, 6], [this.places.spot(x, z)], g.rot + (side > 0 ? 0.3 : -0.3));
      }
    }
    const barracks = plan.buildings.find((b) => b.kind === 'barracks');
    const great = plan.wall.gates.find((g) => /great/.test(g.id + g.name.toLowerCase()));
    if (barracks && !marked.length) for (let i = 0; i < 4; i++) man('soldier', `barracks.${i}`, barracks.district, i < 3 ? [5.5, 19] : [18.5, 6], [this.places.door(barracks, barracks.doors[0], i + 1).at], this.places.door(barracks, barracks.doors[0]).out);
    const dub = c.landmark('dublamah') ?? c.place('place.dublamah')?.anchor ?? null;
    if (great) {
      const a = this.places.spot(great.x, great.z, 3), b = dub ? this.places.spot(dub.x, dub.z, 3) : this.places.spot(0, 60, 3);
      const first = man('soldier', 'patrol.0', 'east_quarter', [6, 19], [a, b]);
      const second = man('soldier', 'patrol.1', 'east_quarter', [6, 19], [a, b]);
      second.post = { kind: 'beat', pts: [a, b] };
      second.position.x = first.position.x; second.position.z = first.position.z;
    }
  }

  private add(a: Agent): Agent {
    a.slot = this.list.length;
    this.list.push(a);
    this.ids.set(a.id, a);
    if (a.person) this.persons.set(a.person, a);
    return a;
  }

  // ───────────── the api ─────────────

  get all(): readonly Npc[] { return this.list; }
  byId(id: NpcId): Agent | null { return this.ids.get(id) ?? null; }
  get(id: NpcId): Npc | null { return this.byId(id); }
  byPerson(person: string): Npc | null { return this.persons.get(person) ?? null; }

  residentsOf(building: number): Agent[] { return this.house.residents(building); }

  near(p: Vec3, radius: number, filter?: (n: Npc) => boolean): Npc[] {
    const out: { a: Agent; d: number }[] = [], r2 = radius * radius;
    for (const a of this.list) {
      if (a.indoors) continue;
      const dx = a.position.x - p.x, dy = a.position.y - p.y, dz = a.position.z - p.z, d = dx * dx + dy * dy + dz * dz;
      if (d <= r2 && (!filter || filter(a))) out.push({ a, d });
    }
    return out.sort((x, y) => x.d - y.d).map((o) => o.a);
  }

  spawn(def: SpawnNpc): Npc {
    const id = this.nextId++;
    const known = def.person ? this.game.content.person(def.person) : null;
    const key = def.person ?? def.name ?? `spawn.${id}`;
    const sex = def.looks?.sex ?? known?.looks.sex ?? 'm', age = def.looks?.age ?? known?.looks.age ?? (def.role === 'child' ? 'child' : 'adult');
    const looks: Looks = { ...looksFor(rng(hash32(this.seed, key, 'looks')), def.role, sex, age), ...strip(known?.looks ?? {}), ...strip(def.looks ?? {}), sex, age };
    const a = new Agent(id, { person: def.person ?? null, name: def.name ?? known?.name ?? key, role: def.role, looks, position: def.position, seed: this.seed, data: known ?? undefined });
    a.yaw = def.yaw ?? 0; a.pinned = !!def.pinned; a.scripted = !!def.scripted; a.speed = def.speed;
    const c = this.game.city;
    a.onRoof = def.position.y - c.heightAt(def.position.x, def.position.z) > 1.5 && !c.walkable(def.position.x, def.position.z);
    a.district = c.districtAt(def.position.x, def.position.z);
    // Someone with this person's id may already keep his day; the actor stands in for him.
    a.slot = this.list.length; this.list.push(a); this.ids.set(id, a);
    if (def.person && !this.persons.has(def.person)) this.persons.set(def.person, a);
    if (a.scripted) a.order = { kind: 'stay' };
    else { this.places.settle(a); a.thinkAt = this.now + 2; }
    if (a.pinned) this.wake(a);
    a.d2 = dist2(a.position, this.pl);
    return a;
  }

  despawn(id: NpcId) {
    const a = this.ids.get(id);
    if (!a) return;
    if (a.partner) endTalk(this, a);
    if (a.claim) this.places.guests.set(a.claim, (this.places.guests.get(a.claim) ?? 1) - 1);
    a.body?.dispose(); a.body = null;
    a.active = false;
    const last = this.list.pop()!;
    if (last !== a) { this.list[a.slot] = last; last.slot = a.slot; }
    this.ids.delete(id);
    if (a.person && this.persons.get(a.person) === a) {
      this.persons.delete(a.person);
      const other = this.list.find((b) => b.person === a.person);
      if (other) this.persons.set(a.person, other);
    }
    this.active = this.active.filter((b) => b !== a);
    this.chats = this.chats.filter((c) => c.a !== a && c.b !== a);
  }

  order(id: NpcId, order: NpcOrder) {
    const a = this.ids.get(id);
    if (!a) return;
    this.look();
    beginOrder(this, a, order);
    if (order.kind !== 'default') this.wake(a);
  }
  orderOf(id: NpcId): NpcOrder { return this.ids.get(id)?.order ?? { kind: 'default' }; }

  shove(id: NpcId, dir: Vec3, force: number) { this.shoveFrom(id, dir, force, 'player'); this.wronged(id, 'shove'); }
  strike(id: NpcId, damage: number, dir: Vec3) { this.hurt(id, damage, dir, 'player'); this.wronged(id, 'assault'); }
  /** Laying hands on someone is a crime, unless he began it. */
  private wronged(id: NpcId, kind: 'shove' | 'assault') {
    const a = this.ids.get(id);
    if (!a || a.indoors || (a.order.kind === 'fight' && a.order.target === 'player' && !a.guard)) return;
    this.game.events.emit('crime', { kind, at: { ...a.position }, victim: id, by: 'player' });
  }
  appease(id: NpcId) { const a = this.ids.get(id); if (a) appease(this, a); }
  /** The same deed reported by two modules in one breath counts once. */
  private lastDeed = { kind: '', victim: -1 as NpcId | undefined, t: -1e9 };
  private onDeed(e: CrimeEvent) {
    const l = this.lastDeed;
    if (e.victim !== undefined && l.kind === e.kind && l.victim === e.victim && this.now - l.t < 0.25) return;
    l.kind = e.kind; l.victim = e.victim; l.t = this.now;
    this.look();
    onCrime(this, e);
  }
  shoveFrom(id: NpcId, dir: Vec3, force: number, by: 'player' | NpcId) { const a = this.ids.get(id); if (a) { this.wake(a); shoved(this, a, dir, force, by); } }
  hurt(id: NpcId, damage: number, dir: Vec3, by: 'player' | NpcId) { const a = this.ids.get(id); if (a) { this.wake(a); struck(this, a, damage, dir, by); } }

  loosen(id: NpcId, seconds: number) {
    const a = this.ids.get(id);
    if (!a || a.react?.kind === 'down') return;
    a.grabAt = this.now + seconds + 2; if (a.chase) a.chase.held = 0;
    setReact(this, a, 'stumble', seconds, a.position.x, a.position.z);
  }

  pursuers(): Npc[] { return this.list.filter((a) => a.order.kind === 'chase' && a.order.target === 'player'); }

  label(id: NpcId): string { const a = this.ids.get(id); return a ? (a.met ? a.name : L.roleLabel(a)) : 'Someone'; }

  // ───────────── eyes ─────────────

  canSee(id: NpcId, p: Vec3, visibility = 1): boolean {
    const a = this.ids.get(id);
    if (!a || a.indoors || a.react?.kind === 'down') return false;
    const dx = p.x - a.position.x, dy = p.y - a.position.y, dz = p.z - a.position.z;
    const r = this.eyes() * visibility;
    return dx * dx + dy * dy + dz * dz <= r * r && inCone(a.yaw, dx, dz) && this.line(a, p);
  }
  private eyes() { const c = this.game.clock; return sightRange(c.daylight, c.moonAge, c.hour); }

  /** Clear line from his eyes to about a metre above the point. The last answer is kept 0.15 s. */
  private line(a: Agent, p: Vec3): boolean {
    if (this.now - a.losT < 0.15 && Math.abs(p.x - a.losX) + Math.abs(p.y - a.losY) + Math.abs(p.z - a.losZ) < 0.5) return a.los;
    const h = a.looks.age === 'child' ? 1.05 : 1.55;
    const o = { x: a.position.x, y: a.position.y + h, z: a.position.z };
    const d = { x: p.x - o.x, y: p.y + 1 - o.y, z: p.z - o.z }, l = Math.hypot(d.x, d.y, d.z);
    a.losT = this.now; a.losX = p.x; a.losY = p.y; a.losZ = p.z;
    a.los = l < 0.6 || !this.game.physics.raycast(o, d, l - 0.35, 1 /* Layer.World */);
    return a.los;
  }

  seesPlayer(id: NpcId): boolean {
    const a = this.ids.get(id);
    if (!a) return false;
    return a.chase ? this.watchesPlayer(a) : this.canSee(id, this.game.player.position, this.game.player.visibility ?? 1);
  }

  /** A chaser looks round as he runs: no cone, a little farther than a man at his ease. Four times a second. */
  watchesPlayer(a: Agent): boolean {
    const p = this.pl;
    if (this.now - a.seesT < 0.25 && Math.abs(p.x - a.seesX) + Math.abs(p.z - a.seesZ) < 3) return a.sees;
    a.seesT = this.now; a.seesX = p.x; a.seesZ = p.z;
    const d = Math.sqrt(dist2(a.position, p));
    const vis = Math.max(this.game.player.visibility ?? 1, d < 4 ? 0.6 : 0);
    return (a.sees = d <= this.range * 1.25 * vis && a.react?.kind !== 'down' && this.line(a, p));
  }

  /** Someone standing near a searcher who saw the player go by, and does not mind saying so. */
  whoSaw(a: Agent): Agent | null {
    const n = this.hash.query(a.position.x, a.position.z, 16, this.scratch);
    let best: Agent | null = null;
    for (let i = 0; i < n; i++) {
      const b = this.list[this.scratch[i]!]!;
      if (b === a || b.chase || b.indoors || this.now - b.sawPlayerT > 12 || b.regard > 40 || b.react?.kind === 'down') continue;
      if (!best || b.sawPlayerT > best.sawPlayerT) best = b;
    }
    return best;
  }

  // ───────────── voice ─────────────

  say(id: NpcId, text: string, opts: { shout?: boolean; seconds?: number; ambient?: boolean } = {}) {
    const a = this.ids.get(id);
    if (!a) return;
    const d = Math.sqrt(dist2(a.position, this.game.player.position));
    if (d <= (opts.shout ? HEAR_SHOUT : HEAR)) {
      const ui = this.game.ui, secs = opts.seconds ?? 1.6 + text.length * 0.05;
      if (opts.ambient && ui.overhead) ui.overhead(id, this.label(id), text, secs + 0.8); else ui.subtitle(this.label(id), text, secs);
      this.game.audio.voice({ x: a.position.x, y: a.position.y + 1.5, z: a.position.z }, a.looks, opts.shout);
      this.barkAt = this.now; this.barkPri = 5;
    }
    // A man who runs shouts as he runs: the gesture is for those who stand.
    if (opts.shout && !a.once && Math.hypot(a.vx, a.vz) < 0.5 && a.react?.kind !== 'down') this.playOnce(a, 'shout', 1);
    this.game.events.emit('npc-spoke', { npc: id, text });
  }

  /**
   * A line of his own accord. Few get through: the louder business wins, and quiet follows
   * each line. `pri`: 0 street noise, 1 passing remarks, 2 the chase, 3 the hurt, 4 the cry.
   */
  bark(a: Agent, lines: readonly string[], pri = 1, shout = false, gap = 0): boolean {
    if (!lines.length) return false;
    if (gap && this.now < a.callAt) return false;
    const quiet = pri > this.barkPri ? 0.7 : pri >= 3 ? 1.2 : pri === 2 ? 3 : 4;
    if (this.now - this.barkAt < quiet) return false;
    const r = shout ? HEAR_SHOUT : HEAR;
    if (dist2(a.position, this.game.player.position) > r * r) return false;
    if (gap) a.callAt = this.now + gap * (0.7 + a.rand() * 0.6);
    const text = lines[Math.floor(a.rand() * lines.length)]!.replaceAll('{n}', L.PLAYER_NAME);
    // Only he who is after the player means the player.
    this.say(a.id, text, { shout, ambient: !((a.order.kind === 'chase' || a.order.kind === 'fight') && a.order.target === 'player') });
    this.barkPri = pri;
    return true;
  }

  // ───────────── helpers for the behaviours ─────────────

  setReact(a: Agent, kind: ReactKind, secs: number, x: number, z: number, point = false) { setReact(this, a, kind, secs, x, z, point); }
  endReact(a: Agent) { endReact(this, a); }
  follow(a: Agent, speed: number, dt: number) { return followRoute(this, a, speed, dt); }
  straight(a: Agent, p: { x: number; z: number }) { return lineClear(this, a, p.x, p.z); }

  playOnce(a: Agent, name: AnimName, secs: number) { a.once = name; a.onceUntil = this.now + secs; a.onceNew = true; }

  targetPos(t: 'player' | NpcId): Vec3 | null { return t === 'player' ? this.pl : this.ids.get(t)?.position ?? null; }
  playerHeld() { const m = this.game.player.mode; return m === 'seized' || m === 'cutscene' || m === 'sleeping'; }
  playerOut() { return this.playerHeld() || this.game.player.mode === 'down' || this.game.player.health <= 0; }

  /** The floor under him: what is built there when the player is near, the plan's ground when he is not. */
  groundAt(a: Agent, x: number, z: number, force = false): number {
    return this.footing.at(a, x, z, a.onRoof ? this.game.city.topAt(x, z) : this.planGround(a, x, z), this.now, force);
  }
  private planGround(a: Agent, x: number, z: number): number {
    if (a.yard) return a.yard.y;
    const h = this.game.city.heightAt(x, z), r = a.route;
    if (!r || r.done || r.i < 1 || this.game.city.walkable(x, z)) return h;
    const p = r.pts[r.i - 1]!, q = r.pts[r.i]!, dx = q.x - p.x, dz = q.z - p.z, l2 = dx * dx + dz * dz || 1;
    const t = Math.max(0, Math.min(1, ((x - p.x) * dx + (z - p.z) * dz) / l2));
    return Math.max(h, p.y + (q.y - p.y) * t);
  }

  /** Is this step out of a wall, for someone who has got into one? */
  outward(a: Agent, x: number, z: number): boolean {
    const y = a.yard; // toward the middle of his own court
    if (y) return Math.hypot(y.x - x, y.z - z) < Math.hypot(y.x - a.position.x, y.z - a.position.z);
    const n = this.game.city.nearestNode(a.position.x, a.position.z);
    return Math.hypot(n.x - x, n.z - z) < Math.hypot(n.x - a.position.x, n.z - a.position.z);
  }

  touching(a: Agent, r: number): Agent | null {
    const n = this.hash.query(a.position.x, a.position.z, r, this.scratch);
    for (let i = 0; i < n; i++) { const b = this.list[this.scratch[i]!]!; if (b !== a && Math.abs(b.position.y - a.position.y) < 1) return b; }
    return null;
  }

  /** A way through the streets: null when there is none, undefined when others are before him this step. */
  path(from: Vec3, to: { x: number; z: number }, urgent: boolean): Route | null | undefined {
    if (this.paths >= (urgent ? 4 : 1)) return undefined;
    this.paths++;
    const p = this.game.city.findPath(from, to);
    if (!p || p.points.length < 1) return null;
    const pts = p.points.slice();
    if (Math.hypot(pts[0]!.x - from.x, pts[0]!.z - from.z) > 0.3) pts.unshift({ x: from.x, y: from.y, z: from.z });
    const e = pts[pts.length - 1]!;
    if (Math.hypot(e.x - to.x, e.z - to.z) > 0.3) pts.push({ x: to.x, y: this.game.city.heightAt(to.x, to.z), z: to.z });
    // The nearest corner may lie behind him: do not go back to it only to come past again.
    trim(pts); pts.reverse(); trim(pts); pts.reverse();
    return new Route(pts);
  }

  goIn(a: Agent) { a.indoors = true; a.state = 'sleeping'; this.rest(a); }
  comeOut(a: Agent) { a.indoors = false; a.state = 'idle'; a.d2 = dist2(a.position, this.pl); }

  /** The way of the evening procession: some ninety metres of the precinct, up to the Dublamah. */
  processionWay(): Vec3[] {
    if (this.way) return this.way;
    const c = this.game.city, n = c.plan.nodes.filter((q) => q.district === 'precinct');
    this.way = [];
    if (n.length < 2) return this.way;
    const to = c.place('place.dublamah')?.anchor ?? n[0]!;
    let from = n[0]!, best = Infinity;
    for (const q of n) {
      const d = Math.abs((c.findPath(q, to)?.length ?? 1e9) - 90);
      if (d < best) { best = d; from = q; }
    }
    return (this.way = [from, to].map((q) => ({ x: q.x, y: q.y, z: q.z })));
  }

  /** Talk in the lanes: what one saw, his neighbours think of by the next hour. */
  gossip(district: string, weight: number) { this.talk.set(district, Math.min(20, (this.talk.get(district) ?? 0) + weight)); }
  private talk = new Map<string, number>();
  private gossipHour() {
    if (this.talk.size) for (const a of this.list) {
      const w = a.district ? this.talk.get(a.district) : undefined;
      if (w) a.regard = Math.max(-100, a.regard - w * (0.3 + 0.4 * a.brave));
    }
    this.talk.clear();
    // Time wears it down, slowly.
    for (const a of this.list) { a.regard += a.regard < 0 ? Math.min(-a.regard, 0.4) : -Math.min(a.regard, 0.1); if (a.health < 100 && a.state !== 'down') a.health = Math.min(100, a.health + 12); }
  }

  /** A cry in the lane brings one or two to their doors. */
  neighbours(at: Vec3) {
    let n = 0;
    for (const a of this.list) {
      if (n >= 2) return;
      if (!a.indoors || a.order.kind !== 'default' || !a.homeKnown || a.where !== 'home' || absent(this, a) || dist2(a.position, at) > 900) continue;
      if (a.position.x === this.pl.x || dist2(a.position, this.pl) < 9) continue;
      this.comeOut(a); this.wake(a); a.phase = 'go'; a.route = null;
      setReact(this, a, 'gawk', 6 + a.rand() * 5, at.x, at.z);
      n++;
    }
  }

  // ───────────── meeting the player ─────────────

  private talkable(): Agent | null {
    const p = this.pl, f = this.game.player.forward();
    let best: Agent | null = null, bs = 0.55;
    for (const a of this.active) {
      if (a.indoors || a.d2 > 9 || a.chase || (a.react && a.react.kind !== 'talk' && a.react.kind !== 'gawk') || a.order.kind === 'fight') continue;
      const dx = a.position.x - p.x, dz = a.position.z - p.z, d = Math.hypot(dx, dz) || 1;
      if (d > 2.4 || Math.abs(a.position.y - p.y) > 1.5) continue;
      const dot = (dx * f.x + dz * f.z) / (d * (Math.hypot(f.x, f.z) || 1));
      if (dot > bs) { bs = dot; best = a; }
    }
    return best;
  }

  /** He speaks to the player: a greeting, or if asked, what he has on his mind. */
  greet(a: Agent, asked = false) {
    const cold = a.regard <= -20, warm = a.regard >= 30, own = this.lines(a);
    const fresh = a.greetedDay !== this.game.clock.day;
    a.greetedDay = this.game.clock.day;
    let lines: readonly string[];
    if (cold) lines = L.GREET_COLD;
    else if (asked && !fresh && own && own.gossip.length + own.barks.length) lines = (a.leg + this.tick) % 3 && own.gossip.length ? own.gossip : own.barks.length ? own.barks : own.gossip;
    else if (warm) lines = L.GREET_WARM;
    else if (own?.barks.length && a.rand() < 0.5) lines = own.barks;
    else lines = a.met ? L.GREET_KNOWN : L.GREET_STRANGER;
    if (asked) {
      this.say(a.id, lines[Math.floor(a.rand() * lines.length)]!.replaceAll('{n}', a.met ? L.PLAYER_NAME : 'stranger'));
      if (!a.scripted && a.order.kind === 'default' && a.role !== 'vendor') setReact(this, a, 'gawk', 3.5, this.pl.x, this.pl.z);
      if (!cold) a.regard = Math.min(100, a.regard + (fresh ? 2 : 0));
    } else if (!this.bark(a, lines, 1)) { a.greetedDay = -1; return; }
    if (this.facing(a) || asked) a.met = true;
  }

  /** What he has to say these days. */
  private lines(a: Agent): { barks: readonly string[]; gossip: readonly string[] } | undefined {
    return (a.person && this.game.content.person(a.person) && this.game.content.talk?.(a.person, this.game.clock.day)) || a.data;
  }

  private facing(a: Agent): boolean {
    const f = this.game.player.forward(), dx = a.position.x - this.pl.x, dz = a.position.z - this.pl.z, d = Math.hypot(dx, dz) || 1;
    return d < 4 && (dx * f.x + dz * f.z) / d > 0.6;
  }

  /** Twice a second, those near the player: greetings, getting out of the way, gossip, what they saw. */
  private notice(a: Agent) {
    if (a.indoors || a.hop || a.fall) return;
    const free = !a.react && !a.scripted && a.order.kind === 'default';
    if (this.chasing && a.d2 < 1600 && !a.chase && this.canSee(a.id, this.pl, this.game.player.visibility ?? 1)) { a.sawPlayerT = this.now; a.sawX = this.pl.x; a.sawY = this.pl.y; a.sawZ = this.pl.z; }
    if (!free) return;
    if (a.d2 < 16 && this.pl.speed < 6 && a.greetedDay !== this.game.clock.day && this.facing(a)) this.greet(a);
    if (a.d2 < 2500 && this.now > a.chatAt && a.where === 'about' && a.looks.age !== 'child' && a.role !== 'beggar') this.chat(a);
  }

  private chat(a: Agent) {
    const n = this.hash.query(a.position.x, a.position.z, 2.6, this.scratch);
    for (let i = 0; i < n; i++) {
      const b = this.list[this.scratch[i]!]!;
      if (b === a || b.react || b.scripted || b.order.kind !== 'default' || b.where !== 'about' || b.looks.age === 'child' || this.now < b.chatAt || b.onRoof) continue;
      if (a.rand() < 0.5) { a.chatAt = this.now + 4; return; }
      const secs = 10 + a.rand() * 15;
      a.partner = b; b.partner = a;
      setReact(this, a, 'talk', secs, b.position.x, b.position.z); setReact(this, b, 'talk', secs, a.position.x, a.position.z);
      this.chats.push({ a, b, at: this.now + 2, step: 0, until: this.now + secs });
      return;
    }
  }

  private runChats() {
    for (let i = this.chats.length - 1; i >= 0; i--) {
      const c = this.chats[i]!;
      if (c.a.partner !== c.b || this.now > c.until || c.step > 1) { this.chats.splice(i, 1); continue; }
      if (this.now < c.at) continue;
      const w = c.step ? c.b : c.a, own = this.lines(w), lines = own?.gossip.length ? own.gossip : own?.barks ?? [];
      if (w.d2 < 144 && this.bark(w, lines, 1)) { c.step++; c.at = this.now + 4.2; } else c.at = this.now + 1;
    }
  }

  // ───────────── the two tiers ─────────────

  wakeUp(a: Agent) { this.wake(a); }
  private wake(a: Agent) {
    if (a.active || a.indoors) return;
    a.active = true; this.active.push(a);
    a.vx = a.vz = 0; a.stuckT = a.stuckN = 0;
    a.dx = a.position.x; a.dy = a.position.y; a.dz = a.position.z; a.dyaw = a.yaw;
    a.footT = -1e9; a.d2 = dist2(a.position, this.pl);
    if (!a.onRoof) a.position.y = this.groundAt(a, a.position.x, a.position.z, a.d2 < 6400);
    a.dy = a.position.y;
  }

  private rest(a: Agent) {
    if (a.yard) { // out of the player's reach: he is simply at home
      a.yard = null; a.onRoof = false; a.indoors = true; a.state = 'sleeping';
      a.position.x = a.home.x; a.position.y = a.home.y; a.position.z = a.home.z;
    }
    if (!a.active) return;
    a.active = false; a.bodyLast = this.now;
    if (a.partner) endTalk(this, a);
    if (a.react) endReact(this, a);
    a.hop = null; a.kx = a.kz = 0;
    a.body?.setVisible(false);
    const i = this.active.indexOf(a);
    if (i >= 0) { this.active[i] = this.active[this.active.length - 1]!; this.active.pop(); }
  }

  private mustRun(a: Agent) { return a.pinned || (a.order.kind !== 'default' && !(a.order.kind === 'stay' && !a.scripted)) || a.react?.kind === 'down'; }

  private retier() {
    const o = this.order_;
    o.length = 0;
    this.chasing = 0;
    for (const a of this.list) {
      a.d2 = dist2(a.position, this.pl);
      if (a.order.kind === 'chase') this.chasing++;
      if (a.indoors) continue;
      if (this.mustRun(a)) { this.wake(a); continue; }
      if (a.d2 < (a.active ? ACTIVE_OUT * ACTIVE_OUT : ACTIVE_IN * ACTIVE_IN)) o.push(a);
      else if (a.active) this.rest(a);
    }
    let room = this.game.settings.crowd;
    for (const a of this.active) if (this.mustRun(a)) room--;
    // Those already in the street keep their place against those only a little nearer.
    if (o.length > room) o.sort((a, b) => (a.active ? a.d2 * 0.8 : a.d2) - (b.active ? b.d2 * 0.8 : b.d2) || a.id - b.id);
    for (let i = 0; i < o.length; i++) if (i >= room) this.rest(o[i]!);
    for (let i = 0; i < o.length && i < room; i++) this.wake(o[i]!);
    this.active.sort((a, b) => a.id - b.id);
  }

  private look() {
    const p = this.game.player.position, v = this.game.player.velocity, q = this.pl, c = this.game.city;
    q.x = p.x; q.y = p.y; q.z = p.z; q.vx = v.x; q.vz = v.z; q.speed = Math.hypot(v.x, v.z);
    q.away = this.playerHeld();
    q.with = (this.game.system?.('talk') as { state?: { with?: NpcId | null } } | null | undefined)?.state?.with ?? null;
    const w = q.with === null ? null : this.ids.get(q.with);
    if (w) { q.wx = w.position.x; q.wz = w.position.z; } else q.with = null;
    // On a roof or a wall, not merely on a quay or a stair.
    q.high = p.y - c.heightAt(p.x, p.z) > 1.5 && !c.walkable(p.x, p.z);
  }

  fixedUpdate(dt: number) {
    const g = this.game;
    this.now += dt; this.tick++;
    this.paths = 0;
    this.footing.begin();
    this.look();
    const jump = g.clock.elapsed - this.lastElapsed;
    this.lastElapsed = g.clock.elapsed;
    if (jump > 1200 || jump < 0) this.replace();
    if (this.tick % 15 === 0) { this.house.tick(); this.retier(); this.range = this.eyes(); }

    const act = this.active;
    this.hash.clear();
    for (const a of act) this.hash.insert(a.slot, a.position.x, a.position.z);

    // Newly risen, gone in or driven off while we go: walk a stable copy by index from the end.
    for (let i = act.length - 1; i >= 0; i--) {
      const a = act[i];
      if (!a) continue;
      const far = a.d2 > 2500 && !a.chase;
      if (far && ((this.tick + a.id) & 1)) continue;
      this.run(a, far ? dt * 2 : dt);
      if ((this.tick + a.id * 7) % 30 === 0 && a.active) this.notice(a);
      else if (this.pl.speed > 5.2 && a.d2 < 64 && (this.tick + a.id) % 4 === 0 && !a.react && !a.guard && a.order.kind === 'default' && !a.indoors) dodge(this, a);
    }
    // The rest, a sixtieth of them each step.
    const l = this.list;
    for (let i = this.tick % 60; i < l.length; i += 60) {
      const a = l[i]!;
      if (a.active) { a.d2 = dist2(a.position, this.pl); continue; }
      if (a.order.kind === 'default') tickDayFar(this, a, 1);
      // Near by, but one too many to be simulated in full: others still reckon with where he stands.
      if (!a.indoors && !a.active) { a.d2 = dist2(a.position, this.pl); if (a.d2 < 6400) a.position.y = this.groundAt(a, a.position.x, a.position.z); }
      if (a.body && this.now - a.bodyLast > 45) { a.body.dispose(); a.body = null; }
    }
    if (this.tick % 10 === 0) { this.runChats(); this.runMissed(); }
  }

  private run(a: Agent, dt: number) {
    if (a.d2 < 400) a.d2 = dist2(a.position, this.pl);
    if (a.hop) { a.state = a.chase ? 'chasing' : 'walking'; tickHop(a, dt); return; }
    if (tickReact(this, a, dt)) return;
    if (a.order.kind === 'default') tickDay(this, a, dt); else tickOrder(this, a, dt);
  }

  private runMissed() {
    for (let i = this.missed.length - 1; i >= 0; i--) {
      const m = this.missed[i]!;
      if (this.now < m.at) continue;
      this.missed.splice(i, 1);
      const a = this.ids.get(m.id);
      if (!a?.active || a.react || a.order.kind !== 'default') continue;
      this.bark(a, L.NOTICED, 2, true);
      setReact(this, a, 'alert', 5, a.position.x + 1, a.position.z);
    }
  }

  /** The clock was moved (sleep, judgment): everyone is where the new hour has him. */
  private replace() {
    for (const a of this.list) {
      if (a.scripted || a.pinned) continue;
      if (a.order.kind !== 'default') beginOrder(this, a, { kind: 'default' });
      if (a.active) this.rest(a);
      placeByHour(this, a);
      a.health = Math.max(a.health, 60);
    }
    this.chats.length = 0;
    this.retier();
  }

  // ───────────── drawing ─────────────

  update(dt: number) {
    if (!this.bodies) return;
    // A few new bodies a frame, so that a corner turned costs nothing; all of them after a jump (tools, sleep).
    let room = this.tick - this.drawnTick > 20 ? 1000 : 3;
    this.drawnTick = this.tick;
    for (const a of this.active) {
      if (!a.body) {
        if (room <= 0 && !a.pinned) continue;
        a.body = this.bodies.create(a.looks, a.seed);
        a.bodyAnim = null; a.bodyCarry = a.looks.carries ?? 'none'; room--;
      }
      this.draw(a, a.body, dt);
    }
    this.bodies.update(dt);
    this.lamps();
  }

  /** Every fourth man of the evening procession bears a lamp. (Invented: the texts have torches and lamps at night rites, not who held them.) */
  private lit = new Map<Agent, { remove(): void; setPosition(p: Vec3): void }>();
  private lampAt: Vec3 = { x: 0, y: 0, z: 0 };
  private lamps() {
    const look = this.game.look, at = this.lampAt;
    const bears = (a: Agent) => a.active && a.where === 'procession' && a.order.kind === 'default';
    const hold = (a: Agent) => { at.x = a.dx - Math.sin(a.dyaw - 0.6) * 0.42; at.y = a.dy + 1.2; at.z = a.dz - Math.cos(a.dyaw - 0.6) * 0.42; return at; };
    for (const [a, l] of this.lit) if (bears(a)) l.setPosition(hold(a)); else { l.remove(); this.lit.delete(a); }
    if (!look?.addLamp || this.game.clock.hour < MUSTER || this.game.clock.hour > PROCESSION[1]) return;
    for (const a of this.active) if (a.file >= 0 && a.file % 4 === 0 && !this.lit.has(a) && bears(a)) this.lit.set(a, look.addLamp({ ...hold(a) }, { intensity: 1.1, radius: 7, flicker: true }));
  }

  private draw(a: Agent, b: NonNullable<Agent['body']>, dt: number) {
    const p = a.position, k = Math.min(1, 18 * dt);
    if (Math.abs(p.x - a.dx) + Math.abs(p.z - a.dz) > 3) { a.dx = p.x; a.dy = p.y; a.dz = p.z; a.dyaw = a.yaw; }
    a.dx += (p.x - a.dx) * k; a.dy += (p.y - a.dy) * k; a.dz += (p.z - a.dz) * k;
    let t = (a.yaw - a.dyaw) % (2 * Math.PI);
    if (t > Math.PI) t -= 2 * Math.PI; else if (t < -Math.PI) t += 2 * Math.PI;
    a.dyaw += t * k;
    b.setTransform(a.dx, a.dy, a.dz, a.dyaw);
    b.setVisible(true);
    if (a.carry !== a.bodyCarry) { b.setCarry(a.carry); a.bodyCarry = a.carry; }

    if (a.once && this.now >= a.onceUntil) a.once = null;
    const v = Math.hypot(a.vx, a.vz);
    const loaded = a.carry === 'jar' || a.carry === 'sack' || a.carry === 'basket';
    let name: AnimName, speed = 1;
    if (a.once) name = a.once;
    else if (a.hop || a.react?.kind === 'down') name = a.pose;
    else if (v > 5) { name = 'sprint'; speed = v / 6; }
    else if (v > 2.2) { name = 'run'; speed = v / 3.8; }
    else if (v > 0.3) { name = loaded ? 'carry_walk' : 'walk'; speed = v / 1.35; }
    else name = a.pose === 'idle' && loaded ? 'carry_idle' : a.pose;
    if (name !== a.bodyAnim || a.onceNew || Math.abs(speed - a.bodySpeed) > 0.12) {
      b.setAnim(name, { speed, once: !!a.once, fade: a.once ? 0.08 : 0.2 });
      a.bodyAnim = name; a.bodySpeed = speed; a.onceNew = false;
    }
  }

  // ───────────── saving ─────────────

  private toSave() {
    const o: Record<string, [number, number, number]> = {};
    for (const a of this.list) if (!a.scripted && (a.regard || a.met || a.health < 100)) o[a.key] = [Math.round(a.regard), Math.round(a.health), a.met ? 1 : 0];
    return o;
  }
  private fromSave(d: Record<string, [number, number, number]>) {
    this.saved = d;
    for (const a of this.list) {
      const s = this.saved[a.key];
      a.regard = s?.[0] ?? 0; a.health = Math.max(20, s?.[1] ?? 100); a.met = !!s?.[2];
    }
    this.replace();
  }

  dispose() { for (const a of this.list) a.body?.dispose(); }
}

/** Drops the second point when going to it would double back along the stretch that follows. */
function trim(pts: Vec3[]) {
  while (pts.length > 2) {
    const a = pts[0]!, b = pts[1]!, c = pts[2]!;
    const dx = c.x - b.x, dz = c.z - b.z, l2 = dx * dx + dz * dz;
    const t = l2 > 0.01 ? ((a.x - b.x) * dx + (a.z - b.z) * dz) / l2 : 0;
    if (l2 > 0.01 && !(t > 0 && t < 1 && Math.hypot(b.x + dx * t - a.x, b.z + dz * t - a.z) < 1.6)) return;
    pts.splice(1, 1);
  }
}
function dist2(a: Vec3, b: Vec3) { const x = a.x - b.x, y = a.y - b.y, z = a.z - b.z; return x * x + y * y + z * z; }
const lower = (s: string) => s[0]!.toLowerCase() + s.slice(1);
function strip<T extends object>(o: T): T { return Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as T; }
