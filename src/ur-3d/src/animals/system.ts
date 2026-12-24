import * as THREE from 'three';
import { Layer, type Animal, type AnimalKind, type AnimalsApi, type Anchor, type Game, type Npc, type NpcId, type PackKind, type System, type Vec2, type Vec3 } from '../core/api';
import { hash32 } from '../core/rng';
import { Beast, HABITS } from './beast';
import { Doves } from './doves';
import { angleDiff, boltHeading, pickOpenHeading } from './flee';
import { flockStep, slide, type Pressure } from './flock';
import { followStep, newFollow, shorten } from './follow';
import { tint } from './gltf';
import { gearOf, loadViews, type Views } from './models';
import { planAnimals } from './population';
import { newRide, RIDE, stepRide, type RideState, type RideWorld } from './ride';
import { ploughGeometry, postGeometry, ropeGeometry } from './tackle';

/**
 * The animals of the city (docs/v2/play.md §4): where they are, what they do near the player,
 * and riding. Far ones stand still and cost nothing but a place in the draw list.
 */
const ACTIVE = 40, WAKE = 75, SIGHT = 230, SEAT = 1.04, LOADS = 2;
/** What part of the distances at which beasts are drawn, and drawn finely, each quality keeps. */
const REACH = { low: 0.6, medium: 0.8, high: 1 } as const;
/** Along the back (m before the middle) and up: what of a donkey can be looked at to ride him. */
const SPINE = [[-0.6, 0.9], [-0.3, 1], [0, 1], [0, 0.6], [0.3, 1], [0.55, 1.12], [0.75, 1.15]] as const, EYE = 1.6;
const FLOCKING = new Set<AnimalKind>(['sheep', 'goat', 'goose']);

interface Flock { id: string; members: Beast[]; goal: { x: number; z: number } | null; home: { x: number; z: number }; range: number; next: number; herder: NpcId | null; herd: number; wantsHerder: boolean; /** Driven by the caller of flock(). */ driven?: boolean; pace?: number }
interface Yoke { beasts: Beast[]; x: number; z: number; yaw: number; length: number; gone: number; turn: number; row: number; man: NpcId | null; ordered: number }

let nextFlock = 1;
export class AnimalsSystem implements System, AnimalsApi {
  readonly name = 'animals';
  readonly all: Beast[] = [];
  private byId = new Map<number, Beast>();
  private game!: Game;
  private views: Views | null = null;
  doves!: Doves;
  private flocks = new Map<string, Flock>();
  private yokes: Yoke[] = [];
  private awake: Beast[] = [];
  private rideOf: Beast | null = null;
  private ride: RideState | null = null;
  private world!: RideWorld;
  private scares: { x: number; z: number }[] = [];
  private fires: Anchor[] = [];
  private pressures: Pressure[] = [];
  private offered = new Set<string>();
  private shoved = new Map<NpcId, number>();
  private ropes!: THREE.InstancedMesh; private ploughs!: THREE.InstancedMesh;
  private hoof = 0; private barked = 0; private idleRide = 0;
  private kickAt: { b: Beast; t: number } | null = null;
  private walkable = (x: number, z: number) => this.game.city.walkable(x, z);

  async init(game: Game) {
    this.game = game;
    this.doves = new Doves(game);
    game.animals = this;
    this.world = this.rideWorld();
    const t0 = performance.now();
    this.populate();
    const t1 = performance.now();
    game.save.register('animals', () => ({
      mine: this.all.filter((a) => a.mine).map((a) => ({ x: a.position.x, y: a.position.y, z: a.position.z, yaw: a.yaw, loads: [...a.loads] })),
    }), (d) => {
      for (const a of this.all.filter((q) => q.mine)) this.remove(a.id);
      for (const s of d?.mine ?? []) { const a = this.spawn('donkey', s, { mine: true }) as Beast; a.yaw = s.yaw ?? 0; a.loads.push(...(s.loads ?? []).slice(0, LOADS)); }
    });
    game.events.on('prop-broken', (e) => this.startle(e.at, 5));
    game.events.on('npc-struck', (e) => { const n = this.game.npcs.get(e.npc); if (n) this.doves.startle(n.position, 6); });
    game.events.on('noise', (e) => { if (e.radius >= 18 && e.kind !== 'dog_bark' && e.kind !== 'gallop') this.doves.startle(e.at, Math.min(14, e.radius * 0.4)); });
    game.events.on('hour', () => { for (const f of this.flocks.values()) if (!f.driven) f.next = 0; });
    if (typeof document === 'undefined') return;
    this.views = await loadViews();
    console.info(`[animals] ${this.all.length} beasts placed in ${(t1 - t0).toFixed(0)} ms, models ${(performance.now() - t1).toFixed(0)} ms`);
    const add = (o: THREE.Object3D, cast = true) => { o.userData.module = 'animals'; game.scene.add(o); game.look.shadows?.(o, cast, true); };
    for (const k of Object.values(this.views.kinds)) { add(k.near.mesh); if (k.far) add(k.far.mesh, false); }
    const far = new Set([this.views.farBlanket, this.views.farPacks, ...Object.values(this.views.farLoads)]); for (const h of gearOf(this.views)) add(h.mesh, !far.has(h));
    const tackle = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 });
    this.ropes = new THREE.InstancedMesh(tint(ropeGeometry(), 0x9a8258), tackle, 48);
    this.ploughs = new THREE.InstancedMesh(ploughGeometry(), tackle, 8);
    // A post at every tether (they stay put when the donkey is gone).
    const posts = this.all.filter((b) => b.tether && b.kind === 'donkey').map((b) => b.tether!);
    const post = new THREE.InstancedMesh(postGeometry(), tackle, Math.max(1, posts.length));
    posts.forEach((t, i) => post.setMatrixAt(i, this.m.makeTranslation(t.x, t.y, t.z))); post.count = posts.length; post.computeBoundingSphere();
    add(post);
    this.ropes.name = 'animals:ropes'; this.ploughs.name = 'animals:ploughs'; post.name = 'animals:posts';
    for (const m of [this.ropes, this.ploughs]) { m.frustumCulled = false; m.count = 0; add(m); }
  }

  private populate() {
    const { city } = this.game, plan = planAnimals(city), seed = city.plan.seed;
    for (const f of plan.flocks) this.flocks.set(f.id, { id: f.id, members: [], goal: null, home: { x: f.x, z: f.z }, range: f.range, next: 0, herder: null, herd: 0, wantsHerder: f.herder });
    plan.animals.forEach((p, i) => {
      const roof = p.kind === 'cat', water = p.kind === 'duck' ? city.waterAt(p.x, p.z) : null;
      const y = roof ? city.topAt(p.x, p.z) : water ? water.level : city.heightAt(p.x, p.z);
      const b = this.make(p.kind, { x: p.x, y, z: p.z }, p.yaw, hash32(seed, 'beast', i));
      b.roof = roof;
      if (p.tether) { b.tethered = true; b.tether = { x: p.tether.x, y: city.heightAt(p.tether.x, p.tether.z), z: p.tether.z }; b.packed = p.kind === 'donkey' && b.rand() < 0.35; }
      if (p.group) {
        b.group = p.group;
        if (p.kind !== 'ox' && p.kind !== 'duck') {
          let f = this.flocks.get(p.group);
          if (!f) this.flocks.set(p.group, (f = { id: p.group, members: [], goal: null, home: { x: p.x, z: p.z }, range: 9, next: 0, herder: null, herd: 0, wantsHerder: false }));
          f.members.push(b);
        }
      }
    });
    for (const p of plan.ploughs) {
      const beasts = this.all.filter((b) => b.group === p.id);
      if (beasts.length === 2) { this.yokes.push({ beasts, x: p.x, z: p.z, yaw: p.yaw, length: p.length, gone: 0, turn: 0, row: 0, man: null, ordered: 0 }); for (const b of beasts) b.doing = 'plough'; }
    }
    plan.birds.forEach((b, i) => this.doves.add({ x: b.x, y: b.y, z: b.z }, b.count, hash32(seed, 'doves', i), b.roof));
    this.fires = city.anchors('fire');
  }

  private make(kind: AnimalKind, p: Vec3, yaw: number, seed: number): Beast {
    const b = new Beast(kind, p, yaw, seed);
    this.all.push(b); this.byId.set(b.id, b);
    return b;
  }

  // ───────────── AnimalsApi ─────────────

  near(p: Vec3, radius: number, kind?: AnimalKind): Animal[] {
    const out: Animal[] = [], r2 = radius * radius;
    for (const a of this.all) {
      if (kind && a.kind !== kind) continue;
      const dx = a.position.x - p.x, dz = a.position.z - p.z;
      if (dx * dx + dz * dz <= r2 && Math.abs(a.position.y - p.y) < 4 + radius) out.push(a);
    }
    return out;
  }
  spawn(kind: AnimalKind, position: Vec3, opts: { owner?: NpcId | null; tethered?: boolean; mine?: boolean; yaw?: number } = {}): Animal {
    const b = this.make(kind, position, opts.yaw ?? 0, hash32(this.game.city.plan.seed, 'spawn', this.all.length, Math.round(position.x * 10), Math.round(position.z * 10)));
    b.owner = opts.owner ?? null; b.mine = !!opts.mine; b.tethered = !!opts.tethered;
    b.asked = opts.owner !== undefined;
    if (b.tethered) b.tether = { x: position.x, y: position.y, z: position.z - 1.7 };
    return b;
  }
  get(id: number): Animal | null { return this.byId.get(id) ?? null; }
  /** Take one out of the world (sold, handed over). */
  remove(id: number) {
    const b = this.byId.get(id);
    if (!b) return;
    if (b === this.rideOf) this.dismount();
    this.all.splice(this.all.indexOf(b), 1); this.byId.delete(id);
    this.awake = this.awake.filter((a) => a !== b);
    for (const f of this.flocks.values()) { const i = f.members.indexOf(b); if (i >= 0) { f.members.splice(i, 1); if (f.driven && !f.members.length) this.flocks.delete(f.id); } }
  }
  loads(id: number): readonly string[] { return this.byId.get(id)?.loads ?? []; }
  load(id: number, what: string): boolean {
    const b = this.byId.get(id);
    if (!b || b.kind !== 'donkey' || b.loads.length >= LOADS) return false;
    b.loads.push(what); return true;
  }
  unload(id: number, what?: string): string | null {
    const b = this.byId.get(id);
    if (!b || !b.loads.length) return null;
    const i = what === undefined ? b.loads.length - 1 : b.loads.indexOf(what);
    return i < 0 ? null : b.loads.splice(i, 1)[0]!;
  }

  // ── in other people's hands: trains, herds, runaways ──

  lead(id: number, at: { x: number; z: number; yaw: number; speed: number } | null): boolean {
    const b = this.byId.get(id);
    if (!b || b.ridden) return false;
    if (!at) {
      if (b.doing === 'led') { b.doing = 'stand'; b.left = 2; }
      b.speed = 0; b.loose = false; b.home.x = b.position.x; b.home.y = b.position.y; b.home.z = b.position.z;
      return true;
    }
    if (b.loose) return false;
    b.doing = 'led'; b.path = null; b.to = null; b.tethered = false; b.tether = null;
    const p = b.position, dx = at.x - p.x, dz = at.z - p.z, d = Math.hypot(dx, dz), step = Math.max(2.4, at.speed * 1.4) / 60;
    // Taken in hand a little way off, it comes to its place; it is not set there.
    const near = d <= step + 0.05, k = near ? 1 : step / d;
    p.x += dx * k; p.z += dz * k; p.y += (this.floor(b) - p.y) * Math.min(1, 0.2);
    b.speed = near ? at.speed : step * 60;
    b.yaw += angleDiff(near ? at.yaw : Math.atan2(-dx, -dz), b.yaw) * 0.16; b.heading = b.yaw;
    return true;
  }
  pack(id: number, what: PackKind | null) { const b = this.byId.get(id); if (b) b.pack = what; }
  bolt(id: number, heading: number, seconds: number) {
    const b = this.byId.get(id);
    if (!b || b.ridden) return;
    if (b.doing === 'led') this.breakAway(b);
    b.tethered = false; b.tether = null; b.path = null; b.to = null;
    b.doing = 'bolt'; b.left = seconds; b.heading = heading; b.alone = 0;
    if (!this.awake.includes(b)) { b.active = true; this.awake.push(b); }
  }
  send(id: number, to: Vec3, pace = 1.7) {
    const b = this.byId.get(id);
    if (!b || b.ridden) return;
    if (b.doing === 'led') this.breakAway(b);
    const p = this.clearLine(b.position, to) ? null : this.game.city.findPath(b.position, to);
    b.path = newFollow(p && p.points.length ? shorten(p.points, b.position, to, this.clearLine) : [{ ...to }]);
    b.pace = pace; b.doing = 'follow'; b.alone = 0;
    if (!this.awake.includes(b)) { b.active = true; this.awake.push(b); }
  }
  flock(ids: readonly number[]) {
    const members = ids.map((id) => this.byId.get(id)).filter((b): b is Beast => !!b), id = `driven${nextFlock++}`;
    const f: Flock = { id, members, goal: null, home: { x: members[0]?.position.x ?? 0, z: members[0]?.position.z ?? 0 }, range: 0, next: Infinity, herder: null, herd: 0, wantsHerder: false, driven: true };
    for (const b of members) { b.group = id; b.path = null; }
    if (members.length) this.flocks.set(id, f);
    return {
      drive: (goal: Vec2 | null, pace?: number): Vec2 | null => {
        if (!f.members.length) return null;
        f.goal = goal; f.pace = pace;
        let x = 0, z = 0;
        for (const b of f.members) { x += b.x; z += b.z; }
        return { x: x / f.members.length, z: z / f.members.length };
      },
    };
  }
  private breakAway(b: Beast) { b.loose = true; b.home.x = b.position.x; b.home.y = b.position.y; b.home.z = b.position.z; }

  startle(from: Vec3, radius: number) {
    this.doves?.startle(from, radius);
    for (const b of this.all) {
      const d = Math.hypot(b.position.x - from.x, b.position.z - from.z);
      if (d > radius || Math.abs(b.position.y - from.y) > 4 || b.ridden) continue;
      this.fright(b, from, 1 - (d / radius) * 0.4);
    }
  }
  private fright(b: Beast, from: Vec3, much = 1) {
    if (b.doing === 'plough') return;
    if (b.doing === 'led') this.breakAway(b);
    const voice = HABITS[b.kind].voice;
    if (voice && b.voiceIn < 30) { this.game.audio.play(voice, { at: b.position }); b.voiceIn = 40 + b.rand() * 20; }
    if (b.tethered) { b.anim.play('call', true); b.left = 1.4; b.doing = 'stand'; return; }
    const heading = boltHeading(b.position, from, (b.rand() - 0.5) * 0.7);
    if (b.group && FLOCKING.has(b.kind)) { b.fear = Math.max(b.fear, much); b.vx = -Math.sin(heading) * 3; b.vz = -Math.cos(heading) * 3; return; }
    b.doing = 'bolt'; b.left = 2.2 + b.rand() * 2.4; b.heading = heading; b.path = null;
    if (b.dist < 40) this.game.look.burst('dust', b.position, { count: 4 });
  }

  loose(id: number) {
    const b = this.byId.get(id);
    if (!b || !b.tethered) return;
    b.tethered = false; b.tether = null; b.doing = 'wander'; b.left = 0; b.alone = 0;
    if (!b.mine) this.crime(b, 'loosed');
  }
  private crime(b: Beast, how: 'rode off' | 'loosed') {
    if (b.stolen) return;
    b.stolen = true;
    this.findOwner(b);
    this.game.events.emit('crime', {
      kind: 'animal_theft', at: { ...b.position }, victim: b.owner ?? undefined,
      value: this.game.content.good(`good.${b.kind}`)?.price ?? (b.kind === 'donkey' ? 5400 : 60),
      what: how === 'loosed' ? `a ${b.kind} let loose` : `a ${b.kind}`,
    });
  }
  /** The likeliest man about the post, the first time it matters. */
  private findOwner(b: Beast) {
    if (b.owner !== null || b.asked || b.mine) return;
    const roles = new Set(['porter', 'merchant', 'farmer', 'vendor', 'herder', 'townsperson']);
    let best: Npc | null = null, bd = 1e9;
    for (const n of this.game.npcs.near(b.position, 14, (q) => roles.has(q.role)) ?? []) {
      const d = Math.hypot(n.position.x - b.position.x, n.position.z - b.position.z) + (n.role === 'townsperson' ? 5 : 0);
      if (d < bd) { bd = d; best = n; }
    }
    if (best) { b.owner = best.id; b.asked = true; }
  }

  mount(id: number): boolean {
    const b = this.byId.get(id);
    if (!b || b.kind !== 'donkey' || b.ridden || this.rideOf) return false;
    if (b.doing === 'led') this.breakAway(b);
    b.tethered = false; b.tether = null; b.ridden = true; b.path = null; b.doing = 'ridden'; b.speed = 0; b.roof = false;
    this.rideOf = b;
    this.ride = newRide(b.position.x, b.position.y, b.position.z, b.yaw);
    this.idleRide = 0;
    if (!b.mine) this.crime(b, 'rode off');
    this.unoffer();
    this.game.events.emit('animal-mounted', { animal: id });
    return true;
  }
  dismount() {
    const b = this.rideOf;
    if (!b) return;
    b.ridden = false; b.doing = 'wait'; b.left = b.mine ? 60 : 15; b.alone = 0; b.speed = 0; b.pitch = b.roll = 0;
    if (this.ride && this.ride.airborne) b.position.y = this.world.ground(b.position.x, b.position.z, b.position.y) ?? b.position.y;
    this.rideOf = null; this.ride = null;
    this.game.events.emit('animal-dismounted', { animal: b.id });
  }

  private seat = { position: { x: 0, y: 0, z: 0 }, yaw: 0, speed: 0 };
  drive(throttle: number, steer: number, gallop: boolean, dt: number) {
    const b = this.rideOf, s = this.ride, out = this.seat;
    if (!b || !s) return out;
    this.idleRide = 0;
    for (const e of stepRide(s, { throttle, steer, gallop }, this.world, dt)) this.rideEvent(b, e);
    b.position.x = s.x; b.position.y = s.y; b.position.z = s.z; b.yaw = s.yaw; b.speed = s.speed; b.pitch = s.pitch;
    b.roll += (Math.max(-0.16, Math.min(0.16, s.turning * s.speed * 0.022)) - b.roll) * Math.min(1, 6 * dt);
    if (s.speed > 4.5) this.trample(b, s, dt);
    this.hoofs(b, s, dt);
    const back = 0.38; // men sat a donkey well back, on the rump
    out.position.x = s.x + Math.sin(s.yaw) * back; out.position.z = s.z + Math.cos(s.yaw) * back;
    out.position.y = s.y + SEAT * b.scale + s.pitch * back * -1; out.yaw = s.yaw; out.speed = s.speed;
    return out;
  }
  /** Breath left in the ridden donkey, 0..1, for the screen. */
  get wind(): number { return this.ride?.wind ?? 1; }

  private rideEvent(b: Beast, e: string) {
    const { audio, look, events } = this.game, at = b.position;
    if (e === 'bump') { audio.play('thud', { at }); audio.play('donkey_bray', { at, volume: 0.8 }); look.burst('dust', { x: at.x - Math.sin(b.yaw), y: at.y + 0.8, z: at.z - Math.cos(b.yaw) }, { count: 12 }); events.emit('noise', { at: { ...at }, radius: 14, kind: 'crash' }); }
    else if (e === 'shy') { audio.play('donkey_bray', { at }); b.anim.play('call', true); events.emit('noise', { at: { ...at }, radius: 18, kind: 'bray' }); }
    else if (e === 'hop') { b.anim.play('jump', true); audio.play('jump', { at }); look.burst('dust', at, { count: 6 }); }
    else if (e === 'land') { audio.play('land', { at }); look.burst('dust', at, { count: 10 }); }
    else if (e === 'blown') audio.play('donkey_bray', { at, volume: 0.6, pitch: 0.85 });
    else if (e === 'splash') { audio.play('splash_big', { at }); look.burst('splash', { x: at.x, y: this.world.waterLevel(at.x, at.z), z: at.z }, { count: 24 }); }
  }
  private hoofs(b: Beast, s: RideState, dt: number) {
    const v = Math.abs(s.speed);
    if (v < 0.4 || s.airborne || s.swimming) return;
    this.hoof += dt * (v > 5 ? 7.5 : 1.6 + v * 1.1);
    if (this.hoof < 1) return;
    this.hoof = 0;
    const { city, look, events } = this.game, surface = city.surfaceAt(s.x, s.z);
    events.emit('footstep', { at: { ...b.position }, surface, loud: v > 5 ? 1 : 0.5 });
    if (this.world.waterDepth(s.x, s.z) > 0.2 && s.y < this.world.waterLevel(s.x, s.z)) look.burst('splash', b.position, { count: 5 });
    else if (v > 5) look.burst('dust', { x: s.x + Math.sin(s.yaw) * 0.7, y: s.y + 0.05, z: s.z + Math.cos(s.yaw) * 0.7 }, { count: 3 });
  }
  /** A donkey at full tilt: people jump or fall, stock scatters, pots go over. */
  private trample(b: Beast, s: RideState, dt: number) {
    for (const [k, t] of this.shoved) if (t - dt <= 0) this.shoved.delete(k); else this.shoved.set(k, t - dt);
    if (this.game.tick % 4) return;
    const { npcs, props, events } = this.game;
    const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw), nose = { x: s.x + fx * 0.9, y: s.y, z: s.z + fz * 0.9 };
    for (const n of npcs.near(nose, 1.15) ?? []) {
      if (this.shoved.has(n.id) || Math.abs(n.position.y - s.y) > 1.2) continue;
      this.shoved.set(n.id, 3);
      const side = Math.sign((n.position.x - s.x) * -fz + (n.position.z - s.z) * fx) || 1;
      npcs.shove(n.id, { x: fx * 0.7 - fz * side * 0.7, y: 0, z: fz * 0.7 + fx * side * 0.7 }, 4.5);
      s.speed *= 0.82;
      this.game.audio.play('thud', { at: n.position });
    }
    for (const p of props.near(nose, 0.95) ?? []) if (/jar|pot|bowl|jug/.test(p.kind) && !p.broken && !p.held && Math.abs(p.position.y - s.y) < 1) props.smash(p.id, { x: fx * 4, y: 1.5, z: fz * 4 });
    if (this.game.tick % 28 === 0) events.emit('noise', { at: { ...b.position }, radius: 13, kind: 'gallop' });
    this.doves.startle(nose, 6);
  }

  private rideWorld(): RideWorld {
    const g = this.game, down = { x: 0, y: -1, z: 0 }, o = { x: 0, y: 0, z: 0 };
    return {
      ground: (x, z, y) => {
        o.x = x; o.y = y + 1.1; o.z = z;
        const h = g.physics.raycast(o, down, 6, Layer.World);
        return h ? h.point.y : null;
      },
      blocked: (x, z, y) => { o.x = x; o.y = y + 0.62; o.z = z; return g.physics.capsuleBlocked(o, 0.24, 0.75, Layer.World); },
      waterDepth: (x, z) => { const w = g.city.waterAt(x, z); return w ? Math.max(0, w.level - g.city.heightAt(x, z)) : 0; },
      waterLevel: (x, z) => g.city.waterAt(x, z)?.level ?? -99,
      scare: (x, z) => { for (const s of this.scares) if ((s.x - x) ** 2 + (s.z - z) ** 2 < RIDE.shyRange ** 2) return s; return null; },
    };
  }

  // ───────────── the step ─────────────

  fixedUpdate(dt: number) {
    const { player, input, tick } = this.game, me = player.position;
    if (tick % 15 === 0) this.wake(me);
    if (tick % 12 === 3) this.offer(me);
    if (tick % 30 === 7) this.findScares(me);
    if (tick % 4 === 1) this.keepSolid(me);
    // If nobody drives him (the player module is a stand-in, or was knocked off) let him go.
    if (this.rideOf && ++this.idleRide > 30) this.dismount();
    if (input.pressed('whistle')) this.whistle(me);
    if (input.pressed('strike') && player.mode === 'foot') this.slap(me);
    if (this.kickAt && (this.kickAt.t -= dt) <= 0) { this.kick(this.kickAt.b, me); this.kickAt = null; }
    this.barked = Math.max(0, this.barked - dt);

    // Who presses on the flocks: the player, more the faster he comes.
    const v = Math.hypot(player.velocity.x, player.velocity.z), riding = !!this.rideOf;
    this.pressures.length = 0;
    this.pressures.push({ x: me.x, z: me.z, radius: v > 6 ? 7 : v > 1 ? 4.5 : 1.8, strength: riding && v > 5 ? 1.6 : v > 6 ? 1.2 : v > 1 ? 0.75 : 0.5 });
    if (v > 1.5 && tick % 6 === 0) this.doves.startle(me, v > 6 ? 5 : v > 3.5 ? 2.2 : 0);

    for (const f of this.flocks.values()) this.stepFlock(f, dt, me);
    for (const y of this.yokes) if (y.beasts[0]!.dist < 160) this.stepYoke(y, dt);
    for (const b of this.awake) if (!b.ridden && b.doing !== 'plough' && b.doing !== 'led' && !(b.group && FLOCKING.has(b.kind))) this.stepBeast(b, dt, me, v);
    this.doves.step(dt, me);
  }

  /** The nearest few dozen are alive; the rest stand where they are. */
  private wake(me: Vec3) {
    for (const b of this.all) b.dist = Math.hypot(b.position.x - me.x, b.position.z - me.z);
    const was = this.awake;
    const near = this.all.filter((b) => b.dist < WAKE || b.path || b.ridden).sort((p, q) => (p.path || p.ridden ? -1 : p.dist) - (q.path || q.ridden ? -1 : q.dist)).slice(0, ACTIVE);
    for (const b of was) b.active = false;
    for (const b of near) b.active = true;
    for (const b of was) if (!b.active) { b.speed = 0; if (b.doing === 'bolt') b.doing = 'stand'; }
    this.awake = near;
  }
  private findScares(me: Vec3) {
    this.scares.length = 0;
    if (!this.rideOf) return;
    for (const f of this.fires) if (Math.abs(f.x - me.x) < 14 && Math.abs(f.z - me.z) < 14) this.scares.push({ x: f.x, z: f.z });
    for (const n of this.game.npcs.near(me, 14, (q) => q.role === 'soldier') ?? []) this.scares.push(n.position);
  }

  /** Height of the ground for an animal nobody rides; over water there may be a bridge. */
  private floor(b: Beast): number {
    const { city } = this.game, p = b.position;
    if (b.roof) { const t = city.topAt(p.x, p.z); return Math.abs(t - p.y) < 0.8 ? t : p.y; }
    const h = city.heightAt(p.x, p.z);
    if (b.doing !== 'led' && (b.kind === 'donkey' || b.kind === 'dog') && city.waterAt(p.x, p.z)) return this.world.ground(p.x, p.z, p.y) ?? h;
    return h;
  }
  private open(b: Beast) {
    const { city } = this.game;
    if (b.roof) return (x: number, z: number) => Math.abs(city.topAt(x, z) - b.position.y) < 0.35;
    if (b.kind === 'duck') return (x: number, z: number) => !!city.waterAt(x, z);
    return this.walkable;
  }

  private go(b: Beast, speed: number, dt: number): boolean {
    b.speed += (speed - b.speed) * Math.min(1, 5 * dt);
    const off = angleDiff(b.heading, b.yaw);
    b.yaw += Math.max(-5 * dt, Math.min(5 * dt, off * Math.min(1, 9 * dt) + Math.sign(off) * Math.min(Math.abs(off), 0.6 * dt)));
    const v = b.speed * Math.max(0.2, Math.cos(Math.min(1.4, Math.abs(off))));
    b.vx = -Math.sin(b.yaw) * v; b.vz = -Math.cos(b.yaw) * v;
    const ok = slide(b, this.open(b), dt);
    if (b.kind !== 'duck') b.position.y += (this.floor(b) - b.position.y) * Math.min(1, 12 * dt);
    return ok;
  }

  private stepBeast(b: Beast, dt: number, me: Vec3, v: number) {
    const h = HABITS[b.kind], { player } = this.game;
    b.left -= dt; b.alone += dt; b.voiceIn -= dt;
    if (b.voiceIn <= 0) { b.voiceIn = 25 + b.rand() * 70; if (h.voice && b.kind !== 'dog' && b.dist < 45) { this.game.audio.play(h.voice, { at: b.position, volume: 0.6 }); if (b.kind === 'donkey') b.anim.play('low'); } }

    if (b.tethered) {
      b.speed = 0;
      if (b.left <= 0) {
        const r = b.rand();
        b.left = 3 + b.rand() * 6;
        b.anim.play(b.kind === 'donkey' ? (r < 0.4 ? 'idle' : r < 0.65 ? 'idle2' : r < 0.85 ? 'low' : 'graze') : r < 0.6 ? 'idle' : r < 0.8 ? 'idle2' : 'graze');
        // Shift the feet a little about the post.
        if (b.tether) b.heading = Math.atan2(-(b.tether.x - b.position.x), -(b.tether.z - b.position.z)) + (b.rand() - 0.5) * 0.5;
      }
      b.yaw += angleDiff(b.heading, b.yaw) * Math.min(1, 0.8 * dt);
      return;
    }

    const dx = b.position.x - me.x, dz = b.position.z - me.z, d = Math.hypot(dx, dz), level = Math.abs(b.position.y - me.y) < 2.5;
    // Small stock gives way to whoever walks at it.
    if (h.shy > 0 && level && d < h.shy * (v > 6 ? 2 : v > 1 ? 1 : 0.6) && b.doing !== 'bolt') {
      b.doing = 'bolt'; b.left = 0.7 + b.rand() * 0.7 + (v > 6 ? 1 : 0); b.heading = boltHeading(b.position, me, (b.rand() - 0.5) * 0.6);
      if (b.kind === 'duck') this.game.audio.play('wings', { at: b.position, volume: 0.4 });
    }
    if (b.kind === 'dog') this.dog(b, d, level, v, dt);

    switch (b.doing) {
      case 'bolt': {
        if (this.game.tick % 10 === b.id % 10) {
          const y = pickOpenHeading(b.position, b.heading, this.open(b), 3);
          if (y === null) { b.left = Math.min(b.left, 0.3); } else b.heading = y;
        }
        this.go(b, h.run, dt);
        if (b.left <= 0) { b.doing = 'wander'; b.left = 1 + b.rand() * 2; b.to = null; b.alone = 0; }
        break;
      }
      case 'follow': {
        const f = b.path;
        if (!f) { b.doing = 'wander'; break; }
        if (b.mine && this.game.tick % 45 === 0) this.retarget(b, me);
        if (b.speed < 0.2) b.speed = 0.2;
        const want = b.mine ? (d > 9 ? 6.8 : 3) : b.pace;
        b.speed += (want - b.speed) * Math.min(1, 3 * dt);
        followStep(b, f, b.speed, b.mine ? 2.3 : 1, dt); b.heading = b.yaw;
        b.position.y += (this.floor(b) - b.position.y) * Math.min(1, 12 * dt);
        if (b.mine && level && d < 2.4 && player.mode === 'foot') f.done = true;
        if (f.done) { b.path = null; b.doing = 'wait'; b.left = b.mine ? 45 : 20; b.speed = 0; b.pace = 1.7; if (b.mine) this.game.audio.play('donkey_bray', { at: b.position, volume: 0.4 }); else { b.home.x = b.position.x; b.home.z = b.position.z; } }
        break;
      }
      case 'wait':
        b.speed = 0;
        if (b.anim.clip !== 'idle' && b.anim.clip !== 'low' && b.anim.clip !== 'idle2') b.anim.play('idle');
        if (b.left <= 0) { b.doing = 'wander'; b.to = null; b.alone = 0; }
        break;
      case 'lie': b.speed = 0; if (b.left <= 0) { b.doing = 'stand'; b.left = 1; } break;
      case 'bark': break;
      case 'wander': {
        if (b.to) {
          const tx = b.to.x - b.position.x, tz = b.to.z - b.position.z;
          b.heading = Math.atan2(-tx, -tz);
          if (Math.hypot(tx, tz) < 0.4 || b.left <= 0 || !this.go(b, h.walk, dt)) { b.to = null; b.doing = 'stand'; b.left = 3 + b.rand() * 7; b.anim.play(b.rand() < 0.6 && b.kind !== 'dog' && b.kind !== 'cat' ? 'graze' : 'idle'); }
          break;
        }
        // Loosed or left somewhere: home by the streets once nobody has troubled him for a while.
        const far = Math.hypot(b.position.x - b.home.x, b.position.z - b.home.z);
        if (b.kind === 'donkey' && !b.mine && far > 14 && b.alone > 14) {
          const p = this.game.city.findPath(b.position, b.home);
          if (p && p.points.length) { b.path = newFollow(shorten(p.points, b.position, b.home, this.clearLine)); b.doing = 'follow'; b.speed = 0.5; break; }
        }
        const a = b.rand() * 6.28, r = 1.5 + b.rand() * h.stray, cx = far > h.stray * 1.5 ? b.home.x : b.position.x, cz = far > h.stray * 1.5 ? b.home.z : b.position.z;
        const x = far > h.stray * 1.5 && b.kind === 'donkey' ? b.position.x + Math.cos(a) * 3 : cx + Math.cos(a) * r, z = far > h.stray * 1.5 && b.kind === 'donkey' ? b.position.z + Math.sin(a) * 3 : cz + Math.sin(a) * r;
        if (this.open(b)(x, z)) { b.to = { x, z }; b.left = 14; } else { b.doing = 'stand'; b.left = 1; }
        break;
      }
      default: { // stand
        b.speed = 0;
        if (b.left <= 0) {
          const r = b.rand();
          if ((b.kind === 'dog' || b.kind === 'cat' || b.kind === 'pig') && r < 0.4) { b.doing = 'lie'; b.left = 12 + b.rand() * 25; }
          else { b.doing = 'wander'; b.to = null; b.left = 1; }
        }
      }
    }
  }

  /** Dogs bark at runners and at whoever walks by night (docs/v2/play.md §4), and go for them a little way. */
  private dog(b: Beast, d: number, level: boolean, v: number, dt: number) {
    const night = this.game.clock.isNight(), provoked = level && ((v > 5.5 && d < 13) || (night && v > 0.8 && d < 10));
    if (provoked && b.doing !== 'bolt') { if (b.doing !== 'bark') { b.doing = 'bark'; b.anim.play('call'); } b.left = 2.2; }
    if (b.doing !== 'bark') return;
    if (b.left <= 0) { b.doing = 'wander'; b.to = null; b.left = 1; b.speed = 0; return; }
    const me = this.game.player.position;
    b.heading = Math.atan2(-(me.x - b.position.x), -(me.z - b.position.z));
    const tied = Math.hypot(b.position.x - b.home.x, b.position.z - b.home.z);
    if (d > 2.4 && d < 11 && tied < 13 && v > 4) this.go(b, 5.6, dt);
    else { b.speed = 0; b.yaw += angleDiff(b.heading, b.yaw) * Math.min(1, 7 * dt); }
    if (this.barked <= 0) { this.barked = 0.9 + b.rand() * 0.5; this.game.events.emit('noise', { at: { ...b.position }, radius: 24, kind: 'dog_bark' }); }
  }

  private stepFlock(f: Flock, dt: number, me: Vec3) {
    const lead = f.members[0];
    if (!lead || lead.dist > 110) return;
    f.next -= dt;
    if (f.next <= 0) {
      f.next = 25 + lead.rand() * 35;
      const a = lead.rand() * 6.28, r = lead.rand() * f.range, x = f.home.x + Math.cos(a) * r, z = f.home.z + Math.sin(a) * r;
      f.goal = this.walkable(x, z) ? { x, z } : { ...f.home };
    }
    flockStep(f.members, { goal: f.goal, pressure: this.pressures, walkable: this.walkable, pace: f.pace }, dt);
    let cx = 0, cz = 0;
    for (const b of f.members) {
      cx += b.x; cz += b.z;
      const v = Math.hypot(b.vx, b.vz);
      b.speed = v;
      if (v > 0.18) b.yaw += angleDiff(Math.atan2(-b.vx, -b.vz), b.yaw) * Math.min(1, (v > 1.5 ? 8 : 3) * dt);
      b.position.y += (this.game.city.heightAt(b.x, b.z) - b.position.y) * Math.min(1, 10 * dt);
      b.left -= dt; b.voiceIn -= dt;
      if (v < 0.18 && b.left <= 0) { b.left = 3 + b.rand() * 8; b.anim.play(b.rand() < 0.68 ? 'graze' : 'idle'); }
      if (b.voiceIn <= 0) { b.voiceIn = 14 + b.rand() * 50; if (b.dist < 50) { this.game.audio.play(HABITS[b.kind].voice ?? 'sheep', { at: b.position, volume: 0.6 }); if (v < 0.18) { b.anim.play('call'); b.left = 0.6; } } }
    }
    cx /= f.members.length; cz /= f.members.length;
    this.herder(f, cx, cz, dt, me);
  }
  /** The herd-boy keeps to the edge of his flock, and it is his. */
  private herder(f: Flock, cx: number, cz: number, dt: number, _me: Vec3) {
    if (!f.wantsHerder) return;
    const { npcs, city } = this.game;
    f.herd -= dt;
    if (f.herd > 0) return;
    f.herd = 5;
    const r = 2.5 + Math.sqrt(f.members.length), a = hash32(f.id, Math.floor(this.game.tick / 1200)) % 628 / 100;
    let x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r;
    if (!city.walkable(x, z)) { x = cx; z = cz; }
    const to = { x, y: city.heightAt(x, z), z };
    if (f.herder === null) {
      const n = npcs.spawn({ role: 'herder', position: to, scripted: true, looks: { sex: 'm', age: hash32(f.id) % 3 ? 'young' : 'old', carries: 'staff', dress: 'kilt' } });
      if (!n) { f.wantsHerder = false; return; }
      f.herder = n.id;
      for (const b of f.members) { b.owner = n.id; b.asked = true; }
      return;
    }
    const n = npcs.get(f.herder);
    if (!n) { f.herder = null; f.herd = 60; return; }
    if (n.state !== 'idle' && n.state !== 'walking' && n.state !== 'working') return;
    if (Math.hypot(n.position.x - x, n.position.z - z) > 3.5) npcs.order(n.id, { kind: 'goto', to, then: { kind: 'stay' } });
  }

  /** Two oxen and a plough going up and down the strip. */
  private stepYoke(y: Yoke, dt: number) {
    const [a, b] = y.beasts as [Beast, Beast], v = 0.62;
    let turning = 0;
    if (y.turn > 0) { const k = Math.min(y.turn, dt * 0.45); y.turn -= k; turning = (y.row % 2 ? 1 : -1) * k; y.yaw += turning; }
    else { y.gone += v * dt; if (y.gone > y.length * 2) { y.gone = 0; y.turn = Math.PI; y.row++; } }
    const nx = y.x - Math.sin(y.yaw) * v * dt, nz = y.z - Math.cos(y.yaw) * v * dt;
    if (this.walkable(nx - Math.sin(y.yaw) * 1.4, nz - Math.cos(y.yaw) * 1.4) || y.turn > 0) { if (this.walkable(nx, nz)) { y.x = nx; y.z = nz; } } else if (y.turn <= 0) { y.gone = 0; y.turn = Math.PI; y.row++; }
    const rx = Math.cos(y.yaw), rz = -Math.sin(y.yaw);
    for (const [o, s] of [[a, -0.62], [b, 0.62]] as const) {
      o.position.x = y.x + rx * s; o.position.z = y.z + rz * s; o.position.y = this.game.city.heightAt(o.position.x, o.position.z);
      o.yaw = y.yaw; o.speed = v;
    }
    y.ordered -= dt;
    if (y.ordered > 0 || a.dist > 110) return;
    y.ordered = 2;
    const { npcs, city } = this.game, bx = y.x + Math.sin(y.yaw) * 3.9, bz = y.z + Math.cos(y.yaw) * 3.9, to = { x: bx, y: city.heightAt(bx, bz), z: bz };
    if (y.man === null) { const n = npcs.spawn({ role: 'farmer', position: to, scripted: true, looks: { sex: 'm', age: 'adult', dress: 'kilt' } }); y.man = n ? n.id : -1; if (n) for (const o of y.beasts) { o.owner = n.id; o.asked = true; } }
    else if (y.man >= 0) { const n = npcs.get(y.man); if (n && (n.state === 'idle' || n.state === 'walking' || n.state === 'working')) npcs.order(n.id, { kind: 'goto', to, then: { kind: 'stay' } }); }
  }

  // ───────────── the player's hand ─────────────

  private whistle(me: Vec3) {
    const mine = this.all.filter((b) => b.mine && !b.ridden);
    let best: Beast | null = null, bd = 1e9;
    for (const b of mine) { const d = Math.hypot(b.position.x - me.x, b.position.z - me.z); if (d < bd) { bd = d; best = b; } }
    if (!best) return;
    best.tethered = false; best.tether = null;
    best.path = null; this.retarget(best, me);
    best.doing = 'follow'; best.active = true;
    if (!this.awake.includes(best)) this.awake.push(best);
    this.game.audio.play('donkey_bray', { at: best.position });
  }
  /** Aim the called donkey at where his master now is. */
  private retarget(b: Beast, me: Vec3) {
    const { city } = this.game;
    if (b.path && b.calledTo && Math.hypot(b.calledTo.x - me.x, b.calledTo.z - me.z) < 4) return;
    b.calledTo = { x: me.x, z: me.z };
    const d = Math.hypot(b.position.x - me.x, b.position.z - me.z);
    const p = d < 30 && this.clearLine(b.position, me) ? null : city.findPath(b.position, me);
    b.path = newFollow(p && p.points.length ? shorten(p.points, b.position, me, this.clearLine) : [{ ...me }]);
  }
  private clearLine = (a: { x: number; z: number }, b: { x: number; z: number }): boolean => {
    const d = Math.hypot(b.x - a.x, b.z - a.z), n = Math.ceil(d);
    for (let i = 1; i <= n; i++) if (!this.game.city.walkable(a.x + ((b.x - a.x) * i) / n, a.z + ((b.z - a.z) * i) / n)) return false;
    return true;
  };
  /** A blow at an animal: it bolts, unless he is standing behind a donkey. */
  private slap(me: Vec3) {
    const f = this.game.player.forward();
    let best: Beast | null = null, bd = 1.9;
    for (const b of this.awake) {
      const dx = b.position.x - me.x, dz = b.position.z - me.z, d = Math.hypot(dx, dz);
      if (d < bd + HABITS[b.kind].size * 0.5 && Math.abs(b.position.y - me.y) < 1.5 && (dx * f.x + dz * f.z) / (d || 1) > 0.6) { bd = d; best = b; }
    }
    if (!best) return;
    // In a fight the blow is meant for the man, and the donkey beside him is wanted in a moment.
    if (this.game.npcs.near(me, 2.4).some((n) => (n.position.x - me.x) * f.x + (n.position.z - me.z) * f.z > 0.3)) return;
    this.game.audio.play('punch', { at: best.position, volume: 0.5 });
    const behind = (best.position.x - me.x) * -Math.sin(best.yaw) + (best.position.z - me.z) * -Math.cos(best.yaw) > 0.55 * bd;
    if (best.kind === 'donkey' && behind) { best.anim.play('call', true); best.left = 1.2; this.kickAt = { b: best, t: 0.22 }; this.game.audio.play('donkey_bray', { at: best.position }); }
    else this.fright(best, me);
  }
  private kick(b: Beast, me: Vec3) {
    const dx = me.x - b.position.x, dz = me.z - b.position.z, d = Math.hypot(dx, dz) || 1;
    if (d < 2.2 && this.game.player.mode === 'foot') {
      this.game.player.impulse({ x: (dx / d) * 7, y: 3, z: (dz / d) * 7 });
      this.game.player.damage(8, "a donkey's kick");
      this.game.audio.play('thud', { at: me });
    }
    if (!b.tethered) this.fright(b, me);
  }

  // ── something to walk into ──

  private solid = new Map<number, { h: number; x: number; z: number; yaw: number }>();
  /** Donkeys and oxen by the player stand in his way: he squeezes past or vaults over. */
  private keepSolid(me: Vec3) {
    const ph = this.game.physics;
    for (const [id, s] of this.solid) { const b = this.byId.get(id); if (!b || b.ridden || b.doing === 'bolt' || Math.hypot(b.position.x - me.x, b.position.z - me.z) > 6.5) { ph.removeStatic(s.h); this.solid.delete(id); } }
    for (const b of this.awake) {
      if ((b.kind !== 'donkey' && b.kind !== 'ox') || b.ridden || b.doing === 'bolt') continue;
      const p = b.position, dx = me.x - p.x, dz = me.z - p.z;
      if (dx * dx + dz * dz > 36 || Math.abs(me.y - p.y) > 3) continue;
      const was = this.solid.get(b.id);
      if (was && Math.abs(was.x - p.x) + Math.abs(was.z - p.z) < 0.1 && Math.abs(angleDiff(was.yaw, b.yaw)) < 0.12) continue;
      const hx = b.pack || b.packed || b.loads.length ? 0.4 : 0.25, hz = b.kind === 'ox' ? 0.85 : 0.62;
      if (was) { ph.removeStatic(was.h); this.solid.delete(b.id); }
      // Never closed on him: he would be shut in it.
      const c = Math.cos(b.yaw), s = Math.sin(b.yaw);
      if (Math.abs(dx * c - dz * s) < hx + 0.34 && Math.abs(dx * s + dz * c) < hz + 0.34 && me.y < p.y + 1.02) continue;
      this.solid.set(b.id, { h: ph.addStaticBox({ x: p.x, y: p.y + 0.52, z: p.z }, { x: hx, y: 0.5, z: hz }, b.yaw, { layer: Layer.World, surface: 'dust', part: 'beast', ref: b.id }), x: p.x, z: p.z, yaw: b.yaw });
    }
  }

  private offer(me: Vec3) {
    const { interact, npcs, player } = this.game, want = new Set<string>();
    if (!this.rideOf && player.mode === 'foot') for (const b of this.awake) {
      if (b.kind !== 'donkey' || b.dist > 9) continue;
      const ride = `ride:${b.id}`, untie = `untie:${b.id}`;
      want.add(ride);
      if (!this.offered.has(ride)) {
        this.findOwner(b);
        const whose = () => { const n = b.owner !== null ? npcs.get(b.owner) : null; return n ? `${n.name}'s donkey` : "another man's donkey"; };
        interact.add({ id: ride, position: () => this.lookedAt(b), radius: 2.3, size: 0.38, prompt: () => (b.ridden ? null : b.mine ? 'Ride your donkey' : `Ride ${whose()}`), onUse: () => { this.mount(b.id); } });
      }
      if (b.tethered) {
        want.add(untie);
        if (!this.offered.has(untie)) interact.add({ id: untie, position: () => (b.tether ? { x: b.tether.x, y: b.tether.y + 0.8, z: b.tether.z } : b.position), radius: 1.8, hold: 0.8, aim: 9, prompt: () => (b.tethered ? 'Untie donkey' : null), onUse: () => { this.loose(b.id); this.game.audio.play('cloth', { at: b.position }); } });
      }
    }
    for (const id of this.offered) if (!want.has(id)) interact.remove(id);
    this.offered = want;
  }
  /** Of his back, from rump to brow, the point that the player's eye rests on: a donkey is ridden by looking at any of him. */
  private lookedAt(b: Beast): Vec3 {
    const { position: p, forward } = this.game.player, f = forward.call(this.game.player), out = this.spot; let best = -2;
    for (const [along, up] of SPINE) {
      const x = b.position.x - Math.sin(b.yaw) * along * b.scale, y = b.position.y + up * b.scale, z = b.position.z - Math.cos(b.yaw) * along * b.scale;
      const dx = x - p.x, dy = y - p.y - EYE, dz = z - p.z, c = (dx * f.x + dy * f.y + dz * f.z) / (Math.hypot(dx, dy, dz) || 1);
      if (c > best) { best = c; out.x = x; out.y = y; out.z = z; }
    }
    return out;
  }
  private spot: Vec3 = { x: 0, y: 0, z: 0 };
  private unoffer() { for (const id of this.offered) this.game.interact.remove(id); this.offered.clear(); }

  // ───────────── drawing ─────────────

  private frustum = new THREE.Frustum(); private pv = new THREE.Matrix4(); private sph = new THREE.Sphere();
  private m = new THREE.Matrix4(); private q = new THREE.Quaternion(); private e = new THREE.Euler(0, 0, 0, 'YXZ');
  private p = new THREE.Vector3(); private s = new THREE.Vector3(); private a = new THREE.Vector3(); private u = new THREE.Vector3(); private r = new THREE.Vector3();
  private grey = new THREE.Color(1, 1, 1); private gear: ReturnType<typeof gearOf> | null = null;
  private seen = (x: number, y: number, z: number, r: number) => { this.sph.center.set(x, y, z); this.sph.radius = r; return this.frustum.intersectsSphere(this.sph); };

  update(dt: number) {
    const V = this.views;
    if (!V) return;
    const cam = this.game.camera;
    cam.updateMatrixWorld();
    this.frustum.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const c = cam.position;
    for (const k of Object.values(V.kinds)) { k.near.begin(); k.far?.begin(); }
    const gear = (this.gear ??= gearOf(V)); for (const h of gear) h.begin();
    const reach = REACH[this.game.settings?.quality ?? 'high'], sight = SIGHT * reach;
    let ropes = 0;
    for (const b of this.all) {
      const p = b.position, d = Math.hypot(p.x - c.x, p.z - c.z), h = HABITS[b.kind];
      if (d > sight * (h.size < 0.35 ? 0.4 : 1)) continue;
      // Just outside the view a shadow may still fall into it.
      if (!this.seen(p.x, p.y + 0.7, p.z, d < 18 ? 5 : 1.6)) { if (b.active) b.anim.advance(dt); continue; }
      const K = V.kinds[b.kind];
      this.gait(b, K.near.model.clips, dt);
      this.e.set(b.pitch, b.yaw, b.roll);
      this.m.compose(this.p.set(p.x, p.y, p.z), this.q.setFromEuler(this.e), this.s.setScalar(b.scale));
      const plain = d > (26 + h.size * 14) * reach && !b.ridden && !!K.far;
      (plain ? K.far! : K.near).put(this.m, b.anim, b.tint);
      if (b.kind !== 'donkey' || d > 90) continue;
      if (b.ridden || b.mine || b.packed || b.pack || b.loads.length || b.id % 3) (plain ? V.farBlanket : V.blanket).put(this.m, b.anim, this.grey);
      if (b.pack && b.pack !== 'panniers') (plain ? V.farLoads : V.loads)[b.pack].put(this.m, b.anim, this.grey);
      else if (b.pack || b.loads.length || (b.packed && !b.stolen)) (plain ? V.farPacks : V.packs).put(this.m, b.anim, this.grey);
      if (b.tethered && b.tether && d < 45 && ropes < 48) {
        const neck = this.a.set(0, 0.98, -0.62).applyMatrix4(this.m), post = this.p.set(b.tether.x, b.tether.y + 0.85, b.tether.z);
        const z = this.u.subVectors(post, neck), sag = Math.max(0.08, 0.55 - z.length() * 0.2);
        this.r.set(z.z, 0, -z.x).normalize().multiplyScalar(1);
        this.m.makeBasis(this.r, this.s.set(0, sag, 0), z).setPosition(neck);
        this.ropes.setMatrixAt(ropes++, this.m);
      }
    }
    this.doves.draw(dt, V.kinds.pigeon, c, this.seen);
    for (const k of Object.values(V.kinds)) { k.near.end(); k.far?.end(); }
    for (const h of gear) h.end();
    this.ropes.count = ropes; this.ropes.visible = ropes > 0; this.ropes.instanceMatrix.needsUpdate = true;
    let n = 0;
    for (const y of this.yokes) {
      if (y.beasts[0]!.dist > sight) continue;
      const gy = this.game.city.heightAt(y.x, y.z);
      this.m.compose(this.p.set(y.x, gy, y.z), this.q.setFromEuler(this.e.set(0, y.yaw, 0)), this.s.setScalar(1));
      this.ploughs.setMatrixAt(n++, this.m);
    }
    this.ploughs.count = n; this.ploughs.visible = n > 0; this.ploughs.instanceMatrix.needsUpdate = true;
  }

  /** Choose the clip by what it is doing and how fast, and match the feet to the ground. */
  private gait(b: Beast, clips: Record<string, { speed: number; duration: number }>, dt: number) {
    const v = Math.abs(b.speed), a = b.anim;
    let rate = 1;
    if (b.kind === 'duck') { a.play('swim'); a.advance(dt); return; }
    if (b.doing === 'ridden' && this.ride?.airborne && a.clip === 'jump') { a.advance(dt, 1.5); return; }
    const big = b.kind === 'donkey';
    const runAt = big ? 4.2 : Math.max(1.4, HABITS[b.kind].walk * 1.7);
    if (v > runAt) { a.play('run'); rate = Math.max(0.6, Math.min(1.7, (v / Math.max(0.5, clips.run!.speed * b.scale)) * (big ? 0.78 : 1))); }
    else if (v > 0.15) { a.play('walk'); rate = Math.max(0.5, Math.min(2.4, v / Math.max(0.25, clips.walk!.speed * b.scale))) * (b.speed < 0 ? -1 : 1); }
    else if (b.doing === 'lie') a.play('lie');
    else if (a.clip === 'walk' || a.clip === 'run' || a.clip === 'jump' || (a.clip === 'lie')) a.play('idle');
    else if (big && a.clip === 'call' && a.t > clips.call!.duration) a.play('idle');
    a.advance(dt, rate);
  }
}
