import * as THREE from 'three';
import { Layer, type Boat, type BoatsApi, type Game, type NpcId, type System, type Vec3 } from '../core/api';
import { hash32 } from '../core/rng';
import { BoatViews, Wake } from './models';
import { afloat, planBoats } from './placement';
import { bumpBoats, HULLS, landing, newBoat, steerBoat, stepBoat, type Aim, type BoatBody, type BoatKind, type BoatWater } from './sim';

/** Boats on the water, and poling them (docs/v2/play.md §4). */
const LOADS = 6, STROKE = 1.7;
/** Drawn plank by plank out to the first distance, seen at all out to the others (cargo boats, smaller ones). */
const REACH = { low: [22, 240, 140], medium: [38, 340, 200], high: [60, 420, 260] } as const;
const WORTH: Record<BoatKind, number> = { coracle: 360, reed_boat: 900, cargo_boat: 7200 };
const WORD: Record<BoatKind, string> = { coracle: 'coracle', reed_boat: 'reed boat', cargo_boat: 'cargo boat' };

let nextId = 1;
class Hull implements Boat {
  readonly id = nextId++;
  readonly body: BoatBody;
  readonly position: Vec3;
  owner: NpcId | null = null; moored = true; mine = false; beached = false; stolen = false; asked = false;
  readonly loads: string[] = [];
  berth: { x: number; z: number; yaw: number };
  roll = 0; pitch = 0; heave = 0; dist = 1e9;
  /** Under way with its crew: where they mean it to be. */
  aim: Aim | null = null;
  deck: { handles: number[]; x: number; z: number; yaw: number; y: number } | null = null;
  constructor(readonly kind: BoatKind, p: Vec3, yaw: number, readonly variant: number) {
    this.body = newBoat(kind, p.x, p.z, yaw); this.position = { ...p }; this.berth = { x: p.x, z: p.z, yaw };
  }
  get yaw() { return this.body.yaw; }
  get phase() { return this.id * 1.7; }
}

export class BoatsSystem implements System, BoatsApi {
  readonly name = 'boats';
  readonly all: Hull[] = [];
  private byId = new Map<number, Hull>();
  private game!: Game;
  private views: BoatViews | null = null;
  private wake: Wake | null = null;
  /** Wakes of the nearest boats under way. */
  private wakes: { w: Wake; b: Hull | null }[] = [];
  private aboard: Hull | null = null;
  private push = 0; private stroke = 0; private idle = 0; private t = 0;
  private offered = new Set<string>();
  private water!: BoatWater;
  private seat = { position: { x: 0, y: 0, z: 0 }, yaw: 0, speed: 0 };

  init(game: Game) {
    this.game = game; game.boats = this;
    this.water = { at: (x, z) => { if (afloat(game.city, x, z, 0.15) === null) return null; const w = game.city.waterAt(x, z); return w ? { level: w.level, fx: w.flow?.x ?? 0, fz: w.flow?.z ?? 0 } : null; } };
    for (const p of planBoats(game.city)) {
      const lvl = game.city.waterAt(p.x, p.z)?.level;
      const h = this.make(p.kind, { x: p.x, y: lvl ?? game.city.heightAt(p.x, p.z) + 0.18, z: p.z }, p.yaw, p.variant);
      h.beached = p.beached && lvl === undefined;
      if (h.beached) { h.roll = 0.16 * (h.id % 2 ? 1 : -1); h.pitch = 0.05; }
    }
    game.save.register('boats', () => ({ mine: this.all.filter((b) => b.mine).map((b) => ({ kind: b.kind, x: b.body.x, y: b.position.y, z: b.body.z, yaw: b.yaw, loads: [...b.loads] })) }), (d) => {
      for (const b of this.all.filter((q) => q.mine)) this.remove(b.id);
      for (const s of d?.mine ?? []) { const b = this.spawn(s.kind, s, s.yaw, { moored: true }) as Hull; b.mine = true; b.loads.push(...(s.loads ?? []).slice(0, LOADS)); }
    });
    if (typeof document === 'undefined') return;
    const n = (k: BoatKind) => this.all.filter((b) => b.kind === k).length + 14;
    this.views = new BoatViews(game, { coracle: n('coracle'), reed_boat: n('reed_boat'), cargo_boat: n('cargo_boat') });
    this.wake = new Wake(); game.scene.add(this.wake.mesh);
    for (let i = 0; i < 3; i++) { const w = new Wake(); game.scene.add(w.mesh); this.wakes.push({ w, b: null }); }
  }
  private make(kind: BoatKind, p: Vec3, yaw: number, variant: number): Hull {
    const h = new Hull(kind, p, yaw, variant);
    this.all.push(h); this.byId.set(h.id, h);
    return h;
  }

  // ───────────── BoatsApi ─────────────

  near(p: Vec3, radius: number): Boat[] {
    return this.all.filter((b) => !b.beached && this.reach(b, p) <= radius && Math.abs(b.position.y - p.y) < 4);
  }
  /** Distance from a point to the hull's keel line, less half the beam: long boats are boarded anywhere along them. */
  private reach(b: Hull, p: { x: number; z: number }): number { const c = this.closest(b, p); return Math.max(0, Math.hypot(c.x - p.x, c.z - p.z) - HULLS[b.kind].beam / 2); }
  private closest(b: Hull, p: { x: number; z: number }) {
    const h = HULLS[b.kind], l = Math.max(0, (h.length - h.beam) / 2), fx = -Math.sin(b.yaw), fz = -Math.cos(b.yaw);
    const k = Math.max(-l, Math.min(l, (p.x - b.body.x) * fx + (p.z - b.body.z) * fz));
    return { x: b.body.x + fx * k, z: b.body.z + fz * k };
  }
  spawn(kind: BoatKind, position: Vec3, yaw: number, opts: { owner?: NpcId | null; moored?: boolean } = {}): Boat {
    const b = this.make(kind, position, yaw, hash32(this.all.length) % 3);
    b.owner = opts.owner ?? null; b.asked = opts.owner !== undefined; b.moored = opts.moored ?? true;
    return b;
  }
  remove(id: number) {
    const b = this.byId.get(id);
    if (!b) return;
    if (b === this.aboard) this.leave();
    this.dropDeck(b); this.all.splice(this.all.indexOf(b), 1); this.byId.delete(id);
  }
  loads(id: number): readonly string[] { return this.byId.get(id)?.loads ?? []; }
  load(id: number, what: string): boolean { const b = this.byId.get(id); if (!b || b.loads.length >= LOADS) return false; b.loads.push(what); return true; }
  unload(id: number, what?: string): string | null {
    const b = this.byId.get(id);
    if (!b || !b.loads.length) return null;
    const i = what === undefined ? b.loads.length - 1 : b.loads.indexOf(what);
    return i < 0 ? null : b.loads.splice(i, 1)[0]!;
  }

  pilot(id: number, at: Aim | null): boolean {
    const b = this.byId.get(id);
    if (!b || b === this.aboard || b.beached) return false;
    if (!at) { if (b.aim) { b.aim = null; b.berth = { x: b.body.x, z: b.body.z, yaw: b.yaw }; } return true; }
    b.moored = false;
    if (b.aim) { b.aim.x = at.x; b.aim.z = at.z; b.aim.yaw = at.yaw; b.aim.speed = at.speed; } else { b.aim = { ...at }; this.dropDeck(b); }
    return true;
  }
  crewSpot(id: number, who: 'pole' | 'stern' | 'bow' | 'side', out: Vec3): Vec3 {
    const b = this.byId.get(id);
    if (!b) return out;
    const L = HULLS[b.kind].length, c = b.kind === 'coracle';
    const back = who === 'bow' ? (c ? -0.35 : -L * 0.36) : who === 'side' ? -L * 0.1 : c ? 0.05 : b.kind === 'reed_boat' ? (who === 'stern' ? 1.7 : 0.9) : L * 0.42;
    const right = who === 'side' ? HULLS[b.kind].beam * 0.3 : 0;
    out.x = b.body.x + Math.sin(b.yaw) * back + Math.cos(b.yaw) * right; out.z = b.body.z + Math.cos(b.yaw) * back - Math.sin(b.yaw) * right;
    out.y = b.position.y + b.heave + HULLS[b.kind].deck - Math.sin(b.pitch) * back;
    return out;
  }
  castOff(id: number, off: boolean) {
    const b = this.byId.get(id);
    if (!b || b === this.aboard) return;
    b.aim = null; b.moored = !off; b.berth = { x: b.body.x, z: b.body.z, yaw: b.yaw };
  }

  board(id: number): boolean {
    const b = this.byId.get(id);
    if (!b || b.beached || this.aboard) return false;
    this.aboard = b; b.aim = null; b.moored = false; this.idle = 0; this.stroke = 0; this.push = 0;
    this.dropDeck(b);
    if (!b.mine && !b.stolen) {
      b.stolen = true; this.findOwner(b);
      this.game.events.emit('crime', { kind: 'boat_theft', at: { ...b.position }, value: WORTH[b.kind], victim: b.owner ?? undefined, what: `a ${WORD[b.kind]}` });
    }
    this.unoffer();
    this.game.events.emit('boat-boarded', { boat: id });
    return true;
  }
  leave(): Vec3 | null {
    const b = this.aboard;
    if (!b) return null;
    const { city } = this.game, me = { x: this.seat.position.x, z: this.seat.position.z };
    this.aboard = null;
    const spot = landing({ x: me.x, z: me.z, yaw: b.yaw, half: HULLS[b.kind].beam / 2 }, (x, z) => city.walkable(x, z) && !city.waterAt(x, z) && city.heightAt(x, z) - b.position.y < 2.8);
    // At the bank he makes fast; in open water the boat is left to the stream.
    b.moored = !!spot; b.berth = { x: b.body.x, z: b.body.z, yaw: b.yaw };
    this.game.events.emit('boat-left', { boat: b.id });
    if (spot) return { x: spot.x, y: city.heightAt(spot.x, spot.z), z: spot.z };
    const s = HULLS[b.kind].beam / 2 + 0.55;
    for (const k of [1, -1]) {
      const x = me.x + Math.cos(b.yaw) * s * k, z = me.z - Math.sin(b.yaw) * s * k;
      if (city.waterAt(x, z)) return { x, y: Math.max(city.heightAt(x, z), b.position.y - 1.3), z };
    }
    return { x: me.x, y: b.position.y + HULLS[b.kind].deck, z: me.z };
  }
  drive(push: number, steer: number, dt: number) {
    const b = this.aboard, out = this.seat;
    if (!b) return out;
    this.idle = 0; this.push = push;
    const { audio, look } = this.game;
    for (const _ of stepBoat(b.body, push, steer, this.water, dt)) { audio.play('thud', { at: b.position }); audio.play('wood_creak', { at: b.position }); look.burst('splash', { x: b.body.x - Math.sin(b.yaw) * HULLS[b.kind].length * 0.45, y: b.position.y, z: b.body.z - Math.cos(b.yaw) * HULLS[b.kind].length * 0.45 }, { count: 8 }); }
    if (Math.abs(push) > 0.1 || Math.abs(steer) > 0.1) {
      const was = this.stroke; this.stroke += dt / STROKE;
      if (Math.floor(this.stroke) !== Math.floor(was) || was === 0) { audio.play('pole', { at: b.position }); const p = this.poleFoot(b); look.burst('splash', { x: p.x, y: b.position.y, z: p.z }, { count: 4 }); }
    }
    this.collide(b);
    const w = this.water.at(b.body.x, b.body.z), rel = Math.hypot(b.body.vx - (w?.fx ?? 0), b.body.vz - (w?.fz ?? 0));
    const fwd = -(b.body.vx * Math.sin(b.yaw) + b.body.vz * Math.cos(b.yaw));
    // A shade nose-up under the push, leaning into the turn.
    b.pitch += (Math.min(0.05, push * 0.018 + rel * 0.005) - b.pitch) * Math.min(1, 2 * dt);
    b.roll += (b.body.spin * (b.kind === 'coracle' ? 0.09 : 0.05) * Math.min(1, 0.3 + rel / 3) - b.roll) * Math.min(1, 2.5 * dt);
    this.settle(b);
    const stand = b.kind === 'reed_boat' ? 0.9 : b.kind === 'cargo_boat' ? -3.7 : 0.05;
    out.position.x = b.body.x + Math.sin(b.yaw) * stand; out.position.z = b.body.z + Math.cos(b.yaw) * stand;
    out.position.y = b.position.y + b.heave + HULLS[b.kind].deck - Math.sin(b.pitch) * stand; out.yaw = b.yaw; out.speed = fwd;
    return out;
  }

  // ───────────── the step ─────────────

  fixedUpdate(dt: number) {
    const { player, tick } = this.game, me = player.position;
    this.t += dt;
    if (this.aboard && ++this.idle > 30) this.leave();
    if (tick % 10 === 1) for (const b of this.all) b.dist = Math.hypot(b.body.x - me.x, b.body.z - me.z);
    for (const b of this.all) {
      if (b.beached || b === this.aboard) continue;
      const o = b.body;
      if (b.dist > 140) {
        if (b.aim) { o.x = b.position.x = b.aim.x; o.z = b.position.z = b.aim.z; o.yaw = b.aim.yaw; o.vx = o.vz = o.spin = 0; }
        continue;
      }
      if (b.aim) {
        steerBoat(o, b.aim, this.water, dt);
        if (b.dist < 60 && tick % 2 === b.id % 2) this.collide(b);
      } else if (b.moored) {
        // On its rope: pushed off, it swings back.
        const dx = b.berth.x - o.x, dz = b.berth.z - o.z;
        if (Math.abs(dx) + Math.abs(dz) + Math.abs(o.vx) + Math.abs(o.vz) > 0.004) {
          o.vx += dx * 0.9 * dt; o.vz += dz * 0.9 * dt; const k = Math.exp(-0.9 * dt); o.vx *= k; o.vz *= k; o.x += o.vx * dt; o.z += o.vz * dt;
        }
        o.yaw += (b.berth.yaw - o.yaw) * Math.min(1, 0.3 * dt);
      } else { stepBoat(o, 0, 0, this.water, dt); }
      const calm = b.kind === 'cargo_boat' ? 0.3 : 1;
      b.roll = Math.sin(this.t * 0.9 + b.phase) * 0.028 * calm; b.pitch = Math.sin(this.t * 0.7 + b.phase * 2) * 0.012 * calm;
      this.settle(b);
      if (!b.aim && tick % 20 === b.id % 20) this.keepDeck(b);
    }
    this.trails(dt);
    if (tick % 12 === 5) this.offer(me);
    const a = this.aboard;
    if (a) {
      const st = HULLS[a.kind].length * 0.42, w = this.water.at(a.body.x, a.body.z);
      this.wake?.step(dt, { x: a.body.x + Math.sin(a.yaw) * st, z: a.body.z + Math.cos(a.yaw) * st, y: w?.level ?? a.position.y, yaw: a.yaw, speed: Math.hypot(a.body.vx - (w?.fx ?? 0), a.body.vz - (w?.fz ?? 0)) });
    } else if (this.wake?.mesh.visible) this.wake.step(dt, null);
  }
  /** The three nearest boats under way draw a wake too. */
  private trails(dt: number) {
    if (!this.wakes.length) return;
    if (this.game.tick % 30 === 11) {
      const near = this.all.filter((b) => b.aim && b.dist < 70).sort((a, b) => a.dist - b.dist).slice(0, this.wakes.length);
      for (const k of this.wakes) if (k.b && !near.includes(k.b)) k.b = null;
      for (const b of near) if (!this.wakes.some((k) => k.b === b)) { const free = this.wakes.find((k) => !k.b && !k.w.mesh.visible); if (free) free.b = b; }
    }
    for (const k of this.wakes) {
      const b = k.b;
      if (!b) { if (k.w.mesh.visible) k.w.step(dt, null); continue; }
      const st = HULLS[b.kind].length * 0.42;
      k.w.step(dt, { x: b.body.x + Math.sin(b.yaw) * st, z: b.body.z + Math.cos(b.yaw) * st, y: b.position.y, yaw: b.yaw, speed: Math.hypot(b.body.vx, b.body.vz) });
    }
  }
  private settle(b: Hull) {
    const w = this.water.at(b.body.x, b.body.z);
    b.position.x = b.body.x; b.position.z = b.body.z; if (w) b.position.y = w.level;
    b.heave = (Math.sin(this.t * 1.1 + b.phase) * 0.018 + Math.sin(this.t * 0.63 + b.phase * 3) * 0.014) * (b.kind === 'cargo_boat' ? 0.6 : 1);
  }
  private collide(a: Hull) {
    for (const b of this.all) {
      if (b === a || b.beached || b.dist > 30) continue;
      const hit = bumpBoats(a.body, b.body);
      if (!hit) continue;
      const ma = HULLS[a.kind].length * HULLS[a.kind].beam, mb = HULLS[b.kind].length * HULLS[b.kind].beam, share = mb / (ma + mb);
      const nx = a.body.x + hit.x * hit.depth * share, nz = a.body.z + hit.z * hit.depth * share;
      if (this.water.at(nx, nz)) { a.body.x = nx; a.body.z = nz; }
      const ox = b.body.x - hit.x * hit.depth * (1 - share), oz = b.body.z - hit.z * hit.depth * (1 - share);
      if (this.water.at(ox, oz)) { b.body.x = ox; b.body.z = oz; }
      const into = (a.body.vx - b.body.vx) * hit.x + (a.body.vz - b.body.vz) * hit.z;
      if (into >= 0) continue;
      const j = -into * 1.25;
      a.body.vx += hit.x * j * share; a.body.vz += hit.z * j * share; b.body.vx -= hit.x * j * (1 - share); b.body.vz -= hit.z * j * (1 - share);
      if (into < -0.8) { this.game.audio.play('thud', { at: a.position }); this.game.audio.play('wood_creak', { at: b.position }); this.game.events.emit('noise', { at: { ...a.position }, radius: 12, kind: 'crash' }); }
    }
  }

  /** A floor to jump onto, only for boats near the player and only while they lie still. */
  private keepDeck(b: Hull) {
    if (b.dist > 45) { this.dropDeck(b); return; }
    const d = b.deck, h = HULLS[b.kind], y = b.position.y + h.deck;
    if (d && Math.hypot(d.x - b.body.x, d.z - b.body.z) < 0.25 && Math.abs(d.yaw - b.yaw) < 0.06 && Math.abs(d.y - y) < 0.1) return;
    this.dropDeck(b);
    const ph = this.game.physics, tag = (part: string, surface: 'reed' | 'wood') => ({ layer: Layer.World, surface, part, ref: b.id } as const), c = { x: b.body.x, y: y - 0.2, z: b.body.z };
    const handles: number[] = [];
    if (b.kind === 'coracle') handles.push(ph.addStaticCylinder(c, 0.2, h.beam * 0.44, tag('deck', 'reed')));
    else handles.push(ph.addStaticBox(c, { x: h.beam * 0.42, y: 0.2, z: h.length * (b.kind === 'cargo_boat' ? 0.4 : 0.34) }, b.yaw, tag('deck', b.kind === 'cargo_boat' ? 'wood' : 'reed')));
    if (b.kind === 'cargo_boat') { // the cabin roof will bear a man
      const k = 2.15; handles.push(ph.addStaticBox({ x: b.body.x + Math.sin(b.yaw) * k, y: y + 0.68, z: b.body.z + Math.cos(b.yaw) * k }, { x: 0.95, y: 0.68, z: 1.35 }, b.yaw, tag('cabin', 'reed')));
    }
    b.deck = { handles, x: b.body.x, z: b.body.z, yaw: b.yaw, y };
  }
  private dropDeck(b: Hull) { if (b.deck) { for (const h of b.deck.handles) this.game.physics.removeStatic(h); b.deck = null; } }

  private findOwner(b: Hull) {
    if (b.owner !== null || b.asked || b.mine) return;
    let bd = 1e9;
    for (const n of this.game.npcs.near(b.position, 16, (q) => q.role === 'boatman' || q.role === 'fisher' || q.role === 'merchant') ?? []) {
      const d = Math.hypot(n.position.x - b.body.x, n.position.z - b.body.z);
      if (d < bd) { bd = d; b.owner = n.id; b.asked = true; }
    }
  }
  private offer(me: Vec3) {
    const { interact, npcs, player } = this.game, want = new Set<string>();
    if (!this.aboard && (player.mode === 'foot' || player.mode === 'swimming')) for (const b of this.all) {
      if (b.beached || b.dist > 14 || Math.abs(b.position.y - me.y) > 4) continue;
      const id = `board:${b.id}`;
      want.add(id);
      if (this.offered.has(id)) continue;
      this.findOwner(b);
      const word = WORD[b.kind];
      interact.add({
        id, radius: 2.8, prompt: () => { const n = b.owner !== null ? npcs.get(b.owner) : null; return b === this.aboard ? null : b.mine || b.stolen ? `Board the ${word}` : n ? `Take ${n.name}'s ${word}` : `Take the ${word}`; },
        position: () => { const p = this.closest(b, player.position), dx = player.position.x - p.x, dz = player.position.z - p.z, d = Math.hypot(dx, dz) || 1, r = Math.min(d, HULLS[b.kind].beam * 0.35); return { x: p.x + (dx / d) * r, y: b.position.y + 0.5, z: p.z + (dz / d) * r }; },
        onUse: () => { this.board(b.id); },
      });
    }
    for (const id of this.offered) if (!want.has(id)) interact.remove(id);
    this.offered = want;
  }
  private unoffer() { for (const id of this.offered) this.game.interact.remove(id); this.offered.clear(); }

  // ───────────── drawing ─────────────

  private poleFoot(b: Hull) { const k = b.kind === 'coracle' ? 0.75 : HULLS[b.kind].beam * 0.5 + 0.12, p = this.seat.position; return { x: p.x + Math.cos(b.yaw) * k, z: p.z - Math.sin(b.yaw) * k }; }
  private frustum = new THREE.Frustum(); private pv = new THREE.Matrix4(); private sph = new THREE.Sphere(); private m = new THREE.Matrix4(); private q = new THREE.Quaternion();
  private e = new THREE.Euler(0, 0, 0, 'YXZ'); private p = new THREE.Vector3(); private one = new THREE.Vector3(1, 1, 1);
  update() {
    const v = this.views;
    if (!v) return;
    const cam = this.game.camera;
    cam.updateMatrixWorld(); this.frustum.setFromProjectionMatrix(this.pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    v.begin(); const [whole, big, small] = REACH[this.game.settings?.quality ?? 'high'];
    for (const b of this.all) {
      const o = b.body, d = Math.hypot(o.x - cam.position.x, o.z - cam.position.z), L = HULLS[b.kind].length;
      if (d > (b.kind === 'cargo_boat' ? big : small)) continue;
      this.sph.center.set(o.x, b.position.y + 0.8, o.z); this.sph.radius = L * 0.6 + (d < 30 ? 4 : 0);
      if (b !== this.aboard && !this.frustum.intersectsSphere(this.sph)) continue;
      this.m.compose(this.p.set(o.x, b.position.y + b.heave, o.z), this.q.setFromEuler(this.e.set(b.pitch, b.yaw, b.roll)), this.one);
      if (d - L / 2 > whole && b !== this.aboard) { v.put(b.kind + ' far', this.m); continue; }
      v.put(b.kind, this.m); if (b.kind === 'cargo_boat') v.put('cargo' + b.variant, this.m);
    }
    v.end();
    const a = this.aboard, pole = v.pole;
    pole.visible = !!a;
    if (!a) return;
    // Plant forward, walk it aft, lift: a stroke in time with the push.
    const k = this.stroke % 1, work = Math.abs(this.push) > 0.1, f = k < 0.62 ? k / 0.62 : 1 - (k - 0.62) / 0.38, lift = k < 0.62 ? 0 : Math.sin(((k - 0.62) / 0.38) * Math.PI) * 0.9;
    const foot = this.poleFoot(a), lean = work ? (f - 0.5) * 0.85 * Math.sign(this.push) : 0.12, y = this.seat.position.y + 0.95 + (work ? lift : 0.25), ahead = 0.45;
    pole.position.set(foot.x - Math.sin(a.yaw) * ahead, y, foot.z - Math.cos(a.yaw) * ahead);
    pole.rotation.set(-lean, a.yaw, 0.07, 'YXZ');
  }
}
