import * as THREE from 'three';
import { Layer, type Anchor, type DynamicBody, type Game, type NpcId, type Prop, type PropDef, type PropKind, type PropsApi, type System, type Vec3 } from '../core/api';
import { hash32, rng } from '../core/rng';
import { AWNING, dress, type Dressing, type Fixture, type Item } from './dress';
import { demoAnchors } from './demo';
import { POLES } from './fixtures';
import { toSaved, type SavedProp } from './keep';
import type { KindSpec, Model, ScatterName } from './models';
import { Blame, DamageReports, takePrompt, TheftLedger, withArticle, type DamageTally } from './rules';
import { Scatter } from './scatter';
import { Grid, RANGE, Visuals, type Drawn, type Shape } from './visuals';
import { WAKE_RADIUS, WakeSet } from './wake';
import type { Slot } from './batch';

/** Above this speed (m/s; he sprints at 7.4) he ploughs through a stall instead of bumping into it. */
const PLOUGH = 5;
/** Most loose things kept in a save. */
const MAX_KEPT = 80;
const G_STEP = (9.81 * 1.6) / 60;
/** What goes into the bag when a small thing without a good id is taken. */
const BAG_ITEM: Partial<Record<PropKind, [string, number]>> = { bread: ['item.bread', 1], fish: ['item.grilled_fish', 1], onions: ['item.onions', 1], dates: ['good.dates', 10], ingot: ['good.copper', 5] };
const PAID_LINES = ['Weighed and good.', 'May Šamaš keep you.', 'The silver is good.', 'Go well.', 'Come again tomorrow.'];
const MENDED_LINES = ['Weighed and right. I never saw it break.', 'Good. The potter will be glad of you. Now mind your elbows!', 'That mends it. Go in peace, and go slowly.'];

export class Rec implements Prop, Drawn {
  // Prop
  owner: NpcId | null = null; good?: string; value = 0; broken = false; held = false; name?: string;
  forSale = false;
  // where
  p = new THREE.Vector3(); q = new THREE.Quaternion(); home = new THREE.Vector3(); cell = -1;
  // drawing
  tint = new THREE.Color(); scale = 1; range: number; slots: Slot[] | null = null; near = false;
  // physics
  body: DynamicBody | null = null; rest = 0; pv = new THREE.Vector3(); woke = 0; breakAt: number;
  // rules
  claimed = false; paid = false; holds?: string; site: Site | null = null; gone = false;
  /** In flight from the player's hand; people it has already hit on the way. */
  thrown = false; hit: NpcId[] = [];
  /** What its colour was drawn from. */
  seed = 1;
  constructor(readonly id: number, readonly kind: PropKind, readonly variant: number, readonly spec: KindSpec, readonly model: Model, public shape: Shape) {
    this.range = RANGE[spec.size];
    this.breakAt = (model.tough ? Infinity : spec.breakAt ?? Infinity) * (0.85 + 0.5 * (hash32(id, 'b') / 2 ** 32));
  }
  get position(): Vec3 { return this.p; }
  get noun() { return this.name ?? this.spec.noun; }
}

/** A stall or cluster in the world. */
interface Site {
  d: Dressing; seller: NpcId | null; recs: Set<Rec>; fixtures: (Drawn & { cell: number; name: Fixture['shape'] })[]; solids: number[];
  awning: { drawn: Drawn; handle: number; down: boolean; fall: number } | null;
  table: Rec | null; stale: boolean; shut: boolean;
}
interface BitData { slot: Slot; tint: THREE.Color }
interface Puddle { drawn: Slot; m: THREE.Matrix4; p: THREE.Vector3; r: number; age: number; oil: boolean; slipped: NpcId[] }

const V = () => new THREE.Vector3();
const UP = new THREE.Vector3(0, 1, 0);

/** Loose things and market stalls (docs/v2/play.md §3, §5, §6; city.md §8). */
/** The point of a man, waist to face, nearest to where he looks (as src/play has it: modules do not import each other). */
function onBody(game: Game, feet: Vec3): Vec3 {
  const e = game.player.eye, f = game.player.forward();
  const y = e.y + (f.y / (Math.hypot(f.x, f.z) || 1e-3)) * Math.hypot(e.x - feet.x, e.z - feet.z);
  return { x: feet.x, y: Math.min(feet.y + 1.65, Math.max(feet.y + 0.95, y)), z: feet.z };
}

export class PropsSystem implements System, PropsApi {
  readonly name = 'props';
  private game!: Game;
  vis!: Visuals;
  private recs = new Map<number, Rec>();
  private nextId = 1;
  private grid = new Grid<Rec>();
  private fixGrid = new Grid<Drawn & { cell: number }>(16);
  private sites: Site[] = [];
  private wakes!: WakeSet<Rec>;
  private ledger = new TheftLedger();
  private bagged = new Map<number, { def: PropDef; item: string; qty: number; noun: string }>();
  private blame = new Blame();
  private reports = new DamageReports();
  private bits!: Scatter<BitData>;
  private puddles: Puddle[] = [];
  private offered = new Set<string>();
  private dirty = new Set<Rec>();
  private ghosts = new Map<Rec, number>();
  private toppling = new Map<Rec, { ticks: number; x: number; y: number; z: number }>();
  private _held: Rec | null = null;
  private heldT = 0;
  private lastEye = V();
  private lastKnock = 0;
  /** Somebody has reported the blow being dealt (the npc module does so itself). */
  private told = false;
  private prevVy = 0;
  private t1 = V(); private t2 = V(); private tq = new THREE.Quaternion(); private tm = new THREE.Matrix4();
  private rand = rng(hash32('props', 1740));
  private jitter = rng(7);

  // ── life ──

  init(game: Game) {
    this.game = game;
    const goods = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.78 });
    goods.name = 'goods';
    this.vis = new Visuals((n) => (n === 'goods' ? goods : game.look.material(n as any)));
    for (const m of this.vis.pool.meshes) { game.scene.add(m); m.castShadow = m.receiveShadow = true; game.look.shadows(m, true, true); }
    this.wakes = new WakeSet<Rec>(() => game.physics, {
      describe: (r) => ({ shape: r.model.shape, mass: r.spec.mass, friction: r.spec.friction, q: r.q }),
      onWake: (r) => { r.woke = game.tick; r.pv.set(0, 0, 0); },
    });
    this.bits = new Scatter<BitData>(260, (p, drop) => this.floorBelow(p, drop), (b) => this.vis.pool.remove(b.slot));
    game.props = this;
    const demo = typeof location !== 'undefined' && new URLSearchParams(location.search).has('props_demo');
    this.dressAnchors(demo ? demoAnchors((x, z) => game.city.heightAt(x, z)) : [...game.city.anchors('stall'), ...game.city.anchors('prop_cluster')]);
    game.events.on('day-started', () => { for (const s of this.sites) s.stale = true; });
    game.events.on('crime', (e) => { if (e.kind === 'assault' && (e.by === undefined || e.by === 'player')) this.told = true; });
    game.events.on('npc-shoved', (e) => this.onStumble(e.npc, e.by));
    game.save.register('props', () => this.toSave(), (d) => this.fromSave(d));
  }

  dressAnchors(anchors: readonly Anchor[] = []) {
    for (const a of anchors) {
      const an = a as Anchor, d = dress(an, this.inCourt(an, an.x, an.z) ? () => an.y : (x, z) => this.game.city.heightAt(x, z), (x, z, r) => this.clearFor(an, x, z, r));
      if (!d) continue;
      const site: Site = { d, seller: null, recs: new Set(), fixtures: [], solids: [], awning: null, table: null, stale: false, shut: false };
      site.shut = this.shutNow(site);
      this.sites.push(site);
      this.stock(site);
    }
  }

  /** Is the point in the open court of the building this anchor belongs to? */
  private inCourt(a: Anchor, x: number, z: number, r = 0): boolean {
    const b = a.building === undefined ? null : this.game.city.plan.buildings[a.building], c = b?.court;
    if (!b || !c) return false;
    const k = Math.cos(b.rot), s = Math.sin(b.rot), dx = x - b.x, dz = z - b.z;
    return Math.abs(dx * k - dz * s - c.ox) <= c.hx - r && Math.abs(dx * s + dz * k - c.oz) <= c.hz - r;
  }
  /** Room for a thing of radius r: in its court, or in the open with a way left past it. */
  private clearFor(a: Anchor, x: number, z: number, r: number): boolean {
    if (this.inCourt(a, a.x, a.z)) return this.inCourt(a, x, z, r);
    const city = this.game.city, open = (px: number, pz: number) => city.buildingAt(px, pz) < 0;
    if (city.waterAt(x, z) || !open(x, z) || !open(x + r, z) || !open(x - r, z) || !open(x, z + r) || !open(x, z - r)) return false;
    // Out from the wall by more than half a metre: only where the lane is wide enough to pass.
    const fx = Math.cos(a.rot), fz = -Math.sin(a.rot), out = (x - a.x) * fx + (z - a.z) * fz;
    return out < 0.3 || open(x + fx * (r + 1.5), z + fz * (r + 1.5));
  }

  /** A stall nobody keeps is shut: its goods are indoors. (By night the kept ones lie as they were left, a thief's hour.) */
  private shutNow(site: Site): boolean { return site.d.stall && this.game.npcs?.keeperOf?.(site.d.anchor.id) === null; }

  private stock(site: Site) {
    const g = this.game, d = site.d;
    for (const f of d.fixtures) {
      const shape = this.vis.fixture(f.shape);
      const dr = { p: V().copy(f.at as THREE.Vector3), q: new THREE.Quaternion().setFromAxisAngle(UP, f.rotY), tint: new THREE.Color(...(f.tint ?? [1, 1, 1])), scale: f.scale ?? 1, shape, range: RANGE.large, slots: null, near: false, cell: -1, name: f.shape };
      site.fixtures.push(dr); this.fixGrid.add(dr);
      if (f.shape === 'awning') site.awning = { drawn: dr, handle: -1, down: false, fall: 0 };
    }
    for (const s of d.solids) {
      const h = g.physics.addStaticBox(s.at, s.half, s.rotY, { layer: Layer.World, surface: s.surface, part: s.part });
      site.solids.push(h);
      if (s.part === 'awning' && site.awning) site.awning.handle = h;
    }
    for (const it of d.items) {
      if (site.shut && it.forSale && it.kind !== 'storage_jar') continue;
      const r = this.make(it.kind, it.variant, hash32(d.anchor.id, site.recs.size));
      this.standAt(r, it);
      const lot = it.good ? g.content.good(it.good) : null;
      r.good = it.good; r.holds = it.holds;
      r.name = it.name ?? (lot?.lotName && !lot.lotName.startsWith('stack') ? lot.lotName : undefined);
      r.value = it.value ?? (lot ? Math.max(1, Math.round(lot.price * (lot.lot ?? 1))) : r.spec.value);
      r.forSale = it.forSale; r.claimed = it.claimed; r.owner = site.seller; r.site = site;
      site.recs.add(r);
      if (it.kind === 'table') site.table = r;
      this.enter(r);
    }
  }

  private standAt(r: Rec, it: Pick<Item, 'at' | 'rotY' | 'lie'>) {
    r.q.setFromAxisAngle(UP, it.rotY);
    if (it.lie) r.q.multiply(this.tq.setFromAxisAngle(this.t1.set(0, 0, 1), Math.PI / 2));
    r.p.set(it.at.x, it.at.y + (it.lie ? r.model.half.x : r.model.half.y), it.at.z);
    r.home.copy(r.p);
  }

  private unstock(site: Site) {
    for (const r of [...site.recs]) if (!r.held) this.drop(r);
    site.recs.clear();
    for (const f of site.fixtures) { this.vis.hide(f); this.fixGrid.remove(f); }
    for (const h of site.solids) this.game.physics.removeStatic(h);
    site.fixtures = []; site.solids = []; site.awning = null; site.table = null;
  }

  // ── records ──

  private make(kind: PropKind, variant: string | number | undefined, seed: number): Rec {
    const spec = this.vis.kinds[kind], n = spec.models.length;
    // Without a wish: any of the plain ones (tagged ones are special).
    const plain = spec.models.map((m, i) => (m.tag && !['empty', 'one', 'loaf', 'lying', 'reeds', 'stick'].includes(m.tag) ? -1 : i)).filter((i) => i >= 0);
    let v = typeof variant === 'number' ? Math.min(n - 1, variant) : typeof variant === 'string' ? spec.models.findIndex((m) => m.tag === variant) : plain.length ? plain[seed % plain.length]! : seed % n;
    if (v < 0) v = 0;
    const r = new Rec(this.nextId++, kind, v, spec, spec.models[v]!, this.vis.shapes[kind]![v]!);
    const t = spec.tints[(seed >>> 8) % spec.tints.length]!, k = 0.94 + 0.12 * (((seed >>> 16) & 255) / 255);
    r.tint.setRGB(t[0]! * k, t[1]! * k, t[2]! * k);
    r.value = spec.value; r.seed = seed;
    return r;
  }
  private enter(r: Rec) { this.recs.set(r.id, r); this.grid.add(r); }
  /** Out of the world, no trace. */
  private drop(r: Rec) {
    r.gone = true;
    this.wakes.sleep(r); this.vis.hide(r); this.dirty.delete(r);
    if (r.cell >= 0) this.grid.remove(r);
    this.recs.delete(r.id); r.site?.recs.delete(r);
    if (r.site?.table === r) r.site.table = null;
    if (this._held === r) this._held = null;
  }

  // ── saving: stalls are laid out afresh, everything else is kept ──

  private toSave(): SavedProp[] {
    const me = this.game.player.position, all = [...this.recs.values()].filter((r) => !r.broken && (r.held || r.site === null));
    // The nearest matter most, should he have littered half the city.
    if (all.length > MAX_KEPT) all.sort((a, b) => Number(b.held) - Number(a.held) || a.p.distanceToSquared(me as THREE.Vector3) - b.p.distanceToSquared(me as THREE.Vector3)).length = MAX_KEPT;
    return all.map((r) => toSaved(r, r.owner === null ? undefined : this.game.npcs.get(r.owner)?.name));
  }
  private fromSave(d: readonly SavedProp[]) {
    const g = this.game;
    if (this._held) this.drop(this._held);
    for (const r of [...this.recs.values()]) if (r.site === null) this.drop(r);
    this.ledger = new TheftLedger(); this.bagged.clear(); this.kept.length = 0; this.keptUntil = g.tick + 600;
    for (const s of d) {
      if (!this.vis.kinds[s.kind]) continue;
      const r = this.make(s.kind, s.variant, s.seed), same = s.owner !== undefined && g.npcs.get(s.owner)?.name === s.ownerName;
      r.p.set(...s.p); r.q.set(...s.q); r.home.copy(r.p);
      r.owner = same ? s.owner! : null; r.good = s.good; r.name = s.name; r.value = s.value; r.holds = s.holds;
      r.forSale = !!s.forSale; r.claimed = !!s.claimed; r.paid = !!s.paid;
      this.enter(r); this.kept.push(r);
      if (s.held) { this.grid.remove(r); r.held = true; this._held = r; this.heldT = 1; this.vis.show(r, true); }
    }
  }
  /** Restored, and for ten seconds given back to whoever lays the same thing out again (a job taken up at its checkpoint). */
  private kept: Rec[] = []; private keptUntil = 0;
  private again(def: PropDef): Rec | null {
    if (!this.kept.length) return null;
    if (this.game.tick > this.keptUntil) { this.kept.length = 0; return null; }
    const name = def.name ?? (def.good ? this.game.content.good(def.good)?.lotName : undefined);
    const i = this.kept.findIndex((r) => !r.gone && r.kind === def.kind && r.good === def.good && r.name === name && r.holds === def.holds);
    return i < 0 ? null : this.kept.splice(i, 1)[0]!;
  }

  // ── PropsApi ──

  spawn(def: PropDef): Prop {
    const have = this.again(def);
    if (have) return have;
    const seed = hash32(def.kind, Math.round(def.position.x * 10), Math.round(def.position.z * 10), this.nextId);
    const lot = def.good ? this.game.content.good(def.good) : null;
    const r = this.make(def.kind, def.variant ?? (def.kind === 'bundle_reeds' && def.good === 'good.reed_mats' ? 'mats' : undefined), seed);
    this.standAt(r, { at: def.position, rotY: def.rotY ?? 0 });
    r.owner = def.owner ?? null; r.good = def.good; r.holds = def.holds; r.forSale = def.forSale ?? false;
    r.claimed = r.owner !== null || r.forSale;
    r.name = def.name ?? lot?.lotName;
    r.value = def.value ?? (lot ? Math.max(1, Math.round(lot.price * (lot.lot ?? 1))) : r.spec.value);
    this.enter(r);
    const e = this.game.player.position;
    if (e && Math.hypot(e.x - r.p.x, e.z - r.p.z) < r.range) this.vis.show(r, true);
    if (def.asleep === false) this.wakes.wake(r, r.p, true);
    return r;
  }
  get(id: number): Prop | null { return this.recs.get(id) ?? null; }
  near(p: Vec3, radius: number): Prop[] {
    const out: Rec[] = [], r2 = radius * radius;
    for (const r of this.grid.around(p.x, p.z, radius)) if (r.p.distanceToSquared(p as THREE.Vector3) <= r2) out.push(r);
    return out.sort((a, b) => a.p.distanceToSquared(p as THREE.Vector3) - b.p.distanceToSquared(p as THREE.Vector3));
  }
  get held(): Prop | null { return this._held; }
  remove(id: number) { const r = this.recs.get(id); if (!r) return; this.ledger.forget(id); this.stirAbove(r); this.drop(r); }
  canHideIn(id: number) { const r = this.recs.get(id); return !!r && r.kind === 'storage_jar' && !r.broken && !r.held && r.q.y * r.q.y + r.q.w * r.q.w > 0.8; }
  pickUp(id: number) { const r = this.recs.get(id); if (r) this.take(r); }

  hold(id: number) {
    const r = this.recs.get(id);
    if (!r || r === this._held || r.broken) return;
    if (this._held) this.release();
    this.stirAbove(r);
    this.wakes.sleep(r); this.grid.remove(r);
    r.held = true; r.thrown = false; this._held = r; this.heldT = 0;
    this.taken(r);
    this.vis.show(r, true);
  }

  release(velocity?: Vec3) {
    const r = this._held, g = this.game;
    if (!r) return;
    this._held = null; r.held = false;
    const eye = g.player.eye, f = g.player.forward(), v = velocity ?? { x: 0, y: 0, z: 0 };
    const speed = Math.hypot(v.x, v.y, v.z), big = Math.max(r.model.half.x, r.model.half.z);
    const fl = Math.hypot(f.x, f.z) || 1, fx = f.x / fl, fz = f.z / fl;
    if (speed > 5) {
      // Thrown: from beside the head, clear of his own body and of the wall in front.
      const want = 0.4 + big;
      const wall = g.physics.spherecast(eye, 0.1, f, want + big, Layer.World);
      const d = wall ? Math.max(0.05, Math.min(want, wall.distance - big)) : want;
      r.p.set(eye.x + f.x * d, eye.y - 0.12 + f.y * d, eye.z + f.z * d);
      r.q.setFromAxisAngle(UP, g.player.yaw);
      this.grid.add(r);
      this.wakes.wake(r, r.p, true);
      r.body?.setLinvel(v); r.pv.set(v.x, v.y, v.z);
      r.body?.setAngvel({ x: -fz * -4 + this.jitter.range(-2, 2), y: this.jitter.range(-2, 2), z: fx * -4 + this.jitter.range(-2, 2) });
      r.thrown = true; r.hit = [];
      return;
    }
    // Put down gently, on whatever is in front: a table, the ground.
    let d = 0.45 + big;
    const wall = g.physics.raycast({ x: eye.x, y: eye.y - 0.7, z: eye.z }, { x: fx, y: 0, z: fz }, d + big, Layer.World);
    if (wall) d = Math.max(0.1, wall.distance - big);
    const x = eye.x + fx * d, z = eye.z + fz * d;
    const under = g.physics.raycast({ x, y: eye.y - 0.35, z }, { x: 0, y: -1, z: 0 }, 6);
    const y = under ? under.point.y : g.player.position.y;
    r.q.setFromAxisAngle(UP, g.player.yaw);
    r.p.set(x, y + r.model.half.y + 0.01, z);
    this.grid.add(r); this.wakes.wake(r, r.p, true); this.vis.move(r);
    g.audio.play('drop', { at: r.p });
    if (this.ledger.putBack(r.id, r.p)) return;
  }

  smash(id: number, impulse?: Vec3) {
    const r = this.recs.get(id);
    if (!r || r.broken) return;
    const pp = this.game.player.position;
    if (r.held || Math.hypot(pp.x - r.p.x, pp.z - r.p.z) < 3) this.blame.mark(r.p);
    this.break(r, impulse ?? { x: 0, y: 0, z: 0 });
  }

  // ── taking and paying ──

  private take(r: Rec) {
    const g = this.game;
    if (!r.spec.bag || (r.kind === 'tablet' && !r.site)) { this.hold(r.id); return; }
    const [item, qty] = r.good ? [r.good, g.content.good(r.good)?.lot ?? 1] : BAG_ITEM[r.kind] ?? [r.kind, 1];
    const n = r.kind === 'bread' && r.model.tag === 'stack' ? 4 : r.kind === 'fish' && r.model.tag === 'string' ? 4 : 1;
    this.stirAbove(r);
    this.taken(r);
    if (this.ledger.has(r.id)) this.bagged.set(r.id, { def: { kind: r.kind, position: { x: r.home.x, y: r.home.y - r.model.half.y, z: r.home.z }, rotY: 0, owner: r.owner, good: r.good, value: r.value, name: r.name, forSale: r.forSale, variant: r.variant }, item, qty: qty * n, noun: r.noun });
    this.drop(r);
    g.wallet.give(item, qty * n);
  }

  private mine(r: Rec) { return r.paid || !(r.claimed || r.owner !== null || r.forSale); }

  private taken(r: Rec) {
    this.game.events.emit('prop-taken', { propId: r.id, kind: r.kind, at: { x: r.p.x, y: r.p.y, z: r.p.z }, owner: r.owner ?? undefined, value: r.value });
    if (!this.mine(r)) this.ledger.take({ propId: r.id, owner: r.owner, value: r.value, what: withArticle(r.noun), home: r.home, forSale: r.forSale });
  }

  private pay(owner: NpcId | null) {
    const g = this.game, { total } = this.ledger.due(owner);
    if (!total) return;
    if (!g.wallet.pay(total, 'goods from a stall')) { g.ui.toast('Not enough silver', 'bad'); return; }
    for (const id of this.ledger.settle(owner)) {
      this.bagged.delete(id);
      const r = this.recs.get(id);
      if (r) { r.paid = true; r.owner = null; r.forSale = false; r.claimed = false; r.site?.recs.delete(r); r.site = null; }
    }
    const n = owner === null ? null : g.npcs.get(owner);
    g.audio.play('coins', { at: n ? n.position : g.player.position });
    if (n) g.npcs.say(n.id, this.rand.pick(PAID_LINES));
  }

  private putBack(id: number) {
    const b = this.bagged.get(id), g = this.game;
    if (!b || !g.wallet.take(b.item, b.qty)) return;
    this.bagged.delete(id); this.ledger.forget(id);
    this.spawn(b.def);
    g.audio.play('drop', { at: b.def.position });
  }

  private ownerName(o: NpcId | null) { return o === null ? null : this.game.npcs.label?.(o) ?? this.game.npcs.get(o)?.name ?? null; }

  /** Keep a handful of prompts registered: what is in reach, whom to pay, where to put back. */
  private offer(eye: Vec3) {
    const g = this.game, want = new Set<string>(), feet = g.player.position;
    const reach = (r: Rec) => Math.hypot(r.p.x - eye.x, r.p.z - eye.z);
    const f = g.player.forward();
    const near = [...this.grid.around(feet.x, feet.z, 2.6)].filter((r) => r.spec.carry !== 'no' && !r.thrown && reach(r) < 2.2 && r.p.y > feet.y - 0.8 && r.p.y < eye.y + 0.6 && (!this._held || r.spec.bag));
    const score = (r: Rec) => { const dx = r.p.x - eye.x, dy = r.p.y - eye.y, dz = r.p.z - eye.z, l = Math.hypot(dx, dy, dz) || 1; return (dx * f.x + dy * f.y + dz * f.z) / l - l * 0.12; };
    near.sort((a, b) => score(b) - score(a));
    for (const r of near.slice(0, 8)) {
      const id = `prop:${r.id}`; want.add(id);
      if (this.offered.has(id)) continue;
      g.interact.add({
        id, radius: 2.2, position: () => r.p, size: Math.min(0.5, Math.max(r.model.half.x, r.model.half.y, r.model.half.z)),
        prompt: () => (r.gone || r.held || r.broken || (this._held && !r.spec.bag) ? null
          : takePrompt(r.noun, r.paid ? null : this.ownerName(r.owner), r.forSale && r.value ? g.wallet.format(r.value) : null)),
        onUse: () => this.take(r),
      });
    }
    for (const o of this.ledger.owners()) {
      const id = `pay:${o}`; want.add(id);
      if (this.offered.has(id)) continue;
      const home = { ...[...this.ledger.all()].find((e) => e.owner === o)!.home }; home.y += 0.5;
      g.interact.add({
        id, radius: 3.2, priority: 6, size: 0.3,
        position: () => { const n = o === null ? null : g.npcs.get(o)?.position; return n ? onBody(g, n) : home; },
        prompt: () => { const { total } = this.ledger.due(o); return total ? `${o === null ? 'Leave payment' : `Pay ${this.ownerName(o) ?? 'the seller'}`} — ${g.wallet.format(total)}` : null; },
        onUse: () => this.pay(o),
      });
    }
    for (const [o, d] of this.debts) {
      const n = g.npcs.get(o);
      if (!n || g.tick > d.until) { this.debts.delete(o); continue; }
      const id = `owe:${o}`; want.add(id);
      if (!this.offered.has(id)) g.interact.add({
        id, radius: 3.2, priority: 5, size: 0.3, position: () => onBody(g, g.npcs.get(o)?.position ?? n.position),
        prompt: () => { const q = this.debts.get(o); return q && g.npcs.get(o) ? `Pay for the damage — ${g.wallet.format(q.value)}` : null; },
        onUse: () => this.makeGood(o),
      });
    }
    for (const [pid, b] of this.bagged) {
      const id = `back:${pid}`; want.add(id);
      if (!this.offered.has(id)) g.interact.add({ id, radius: 2, priority: -1, position: b.def.position, prompt: () => (this.bagged.has(pid) ? `Put back ${b.noun}` : null), onUse: () => this.putBack(pid) });
    }
    for (const id of this.offered) if (!want.has(id)) g.interact.remove(id);
    this.offered = want;
  }

  // ── the fixed step ──

  fixedUpdate(dt: number) {
    const g = this.game, tick = g.tick, me = g.player.position, vel = g.player.velocity;
    this.blame.step(dt);
    for (const d of this.reports.step(dt)) this.reportDamage(d);
    for (const e of this.ledger.step(dt, me)) {
      this.bagged.delete(e.propId);
      g.events.emit('crime', { kind: 'theft', at: { x: me.x, y: me.y, z: me.z }, value: e.value, victim: e.owner ?? undefined, what: e.what });
      const r = this.recs.get(e.propId);
      if (r) { r.forSale = false; r.claimed = false; r.owner = null; r.site?.recs.delete(r); r.site = null; } // now simply in his hands: not stolen twice
    }
    this.contact(me, vel);
    if (this.ghosts.size) this.solidAgain(me);
    for (const [r, t] of this.toppling) { if (!r.body || --t.ticks < 0) this.toppling.delete(r); else r.body.setAngvel(t); }
    this.stepBodies(tick);
    if (tick % 6 === 0) { this.wakes.manage(me, this.grid.around(me.x, me.z, WAKE_RADIUS)); this.offer(g.player.eye); }
    this.watchAwnings(me, vel, dt);
    this.bits.step(dt);
    if (this.puddles.length) this.stepPuddles(dt, tick);
    if (tick % 15 === 0 || this.lastEye.distanceToSquared(me as THREE.Vector3) > 36) {
      this.lastEye.set(me.x, me.y, me.z);
      this.vis.sweep(me, this.grid.around(me.x, me.z, RANGE.large));
      this.vis.sweep(me, this.fixGrid.around(me.x, me.z, RANGE.large));
      this.tendSites(me);
    }
    this.prevVy = vel.y;
  }

  /** The player's body among the goods: at a run he sends them flying. */
  private contact(me: Vec3, vel: Vec3) {
    const speed = Math.hypot(vel.x, vel.z);
    if (speed < 0.6) return;
    const h = this.game.player.crouching ? 1.1 : 1.75, dx = vel.x / speed, dz = vel.z / speed;
    for (const r of [...this.wakes.awake.values()]) {
      const half = r.model.half, wide = r.kind === 'table';
      const rx = r.p.x - me.x, rz = r.p.z - me.z;
      if (Math.abs(rx) > 2 || Math.abs(rz) > 2) continue;
      const lift = r.p.y - me.y;
      if (lift - half.y > h || lift + half.y < 0.05) continue;
      let gap: number;
      if (wide) { // distance to the box, in its own frame
        const l = this.t1.set(-rx, 0, -rz).applyQuaternion(this.tq.copy(r.q).invert());
        gap = Math.hypot(Math.max(0, Math.abs(l.x) - half.x), Math.max(0, Math.abs(l.z) - half.z));
      } else gap = Math.hypot(rx, rz) - Math.min(half.x, half.z);
      // At a run things are met a step early, so that they are already flying when he gets there.
      const run = speed > PLOUGH;
      if (gap > 0.3 + 0.07 + (run ? speed * 0.05 : 0) || rx * dx + rz * dz < -0.15) continue;
      this.blame.mark(r.p);
      if (!run || this.ghosts.has(r)) continue; // each thing is bowled over once
      this.passThrough(r, true);
      const v = r.body!.linvel(), heavy = Math.min(1, 7 / r.spec.mass);
      const want = speed * (0.35 + 0.6 * heavy) * (heavy < 0.5 ? 0.8 : 1);
      if (!wide && v.x * dx + v.z * dz >= want * 0.9) continue;
      const len = Math.hypot(rx, rz) || 1, side = wide ? 0.1 : 0.45, j = this.jitter;
      const nv = { x: dx * want + (rx / len) * want * side, y: Math.max(v.y, 0) + (0.9 + j() * 1.3) * Math.min(1, heavy * 1.3), z: dz * want + (rz / len) * want * side };
      r.body!.setLinvel(nv); r.pv.set(nv.x, nv.y, nv.z); r.rest = 0; r.woke = this.game.tick;
      // Over it goes: spin about the axis across the way he runs.
      if (wide) {
        // A table goes over about its long side, away from him; caught on its end, either way.
        const L = this.t1.set(1, 0, 0).applyQuaternion(r.q), along = dz * L.x - dx * L.z;
        const turn = (Math.abs(along) > 0.4 ? Math.sign(along) : j.pick([-1, 1])) * 6.5;
        nv.y = 2.6; r.body!.setLinvel(nv); r.pv.y = nv.y;
        this.toppling.set(r, { ticks: 15, x: L.x * turn, y: L.y * turn, z: L.z * turn });
      } else {
        const s = 5 + j() * 5;
        r.body!.setAngvel({ x: dz * s, y: j.range(-2, 2), z: -dx * s });
      }
      if (wide) for (const o of this.onTopOf(r)) { const k = 0.25 + j() * 0.5; o.body?.setLinvel({ x: nv.x * k, y: 3 + j() * 1.2, z: nv.z * k }); o.pv.set(nv.x * k, 3, nv.z * k); o.rest = 0; o.woke = this.game.tick; this.passThrough(o, true); }
      if (this.game.tick - this.lastKnock > 8) {
        this.lastKnock = this.game.tick;
        this.game.audio.play('thud', { at: r.p, volume: Math.min(1, 0.35 + r.spec.mass * 0.03), pitch: 1.3 - Math.min(0.5, r.spec.mass * 0.02) });
        this.game.events.emit('noise', { at: { x: r.p.x, y: r.p.y, z: r.p.z }, radius: 12, kind: 'crash' });
      }
    }
  }

  /**
   * What a running man bowls over does not stop him: for a moment it touches everything but
   * him.
   */
  private passThrough(r: Rec, on: boolean) {
    r.body?.setBlocksPlayer?.(!on);
    if (on) this.ghosts.set(r, this.game.tick); else this.ghosts.delete(r);
  }
  private solidAgain(me: Vec3) {
    for (const [r, t] of this.ghosts) {
      if (!r.body) { this.ghosts.delete(r); continue; }
      const clear = Math.hypot(r.p.x - me.x, r.p.z - me.z) > 0.42 + Math.hypot(r.model.half.x, r.model.half.z);
      if (this.game.tick - t > 25 && clear) this.passThrough(r, false);
    }
  }

  private onTopOf(r: Rec): Rec[] {
    const out: Rec[] = [], reach = Math.hypot(r.model.half.x, r.model.half.z), top = r.p.y + r.model.half.y;
    for (const o of this.grid.around(r.p.x, r.p.z, reach)) if (o !== r && o.p.y > r.p.y && o.p.y - o.model.half.y < top + 0.45 && Math.hypot(o.p.x - r.p.x, o.p.z - r.p.z) < reach) { if (this.wakes.wake(o, r.p, true)) out.push(o); }
    return out;
  }
  /** Something is about to go from under or beside these: let them fall. */
  private stirAbove(r: Rec) { for (const o of this.onTopOf(r)) { o.rest = 0; o.body?.applyImpulse({ x: 0, y: 0.001, z: 0 }); } }

  private stepBodies(tick: number) {
    const g = this.game, me = g.player.position;
    for (const r of [...this.wakes.awake.values()]) {
      const b = r.body;
      if (!b) continue;                       // broken or taken earlier in this pass
      if (b.sleeping) { r.rest++; r.thrown = false; continue; }
      const p = b.position, v = b.linvel(), q = b.quaternion;
      const sp = Math.hypot(v.x, v.y, v.z);
      const dv = Math.hypot(v.x - r.pv.x, v.y - r.pv.y + G_STEP, v.z - r.pv.z);
      const from = Math.hypot(r.pv.x, r.pv.y, r.pv.z);
      r.pv.set(v.x, v.y, v.z);
      if (Math.abs(p.x - r.p.x) + Math.abs(p.y - r.p.y) + Math.abs(p.z - r.p.z) > 2e-4 || Math.abs(q.w - r.q.w) + Math.abs(q.x - r.q.x) > 1e-3) {
        r.p.set(p.x, p.y, p.z); r.q.set(q.x, q.y, q.z, q.w); this.grid.move(r); this.dirty.add(r);
      }
      r.rest = sp < 0.06 ? r.rest + 1 : 0;
      if (r.rest > 45) r.thrown = false;
      if (r.p.y < me.y - 60 || r.p.y < g.city.heightAt(r.p.x, r.p.z) - 4) { // through the floor
        r.p.y = g.city.heightAt(r.p.x, r.p.z) + r.model.half.y; this.wakes.sleep(r); this.dirty.add(r); continue;
      }
      if (r.thrown && sp > 2.5 && this.hitPeople(r, v, sp)) continue;
      const settled = tick - r.woke > 6;
      if (settled && dv > r.breakAt) { this.break(r, { x: r.pv.x * 0.4 + v.x * 0.3, y: 0.5, z: r.pv.z * 0.4 + v.z * 0.3 }, from); continue; }
      if (dv > 1.8 && settled) {
        if (r.thrown || dv > 3) { this.blameOn(r.p); }
        if (tick - this.lastKnock > 5) {
          this.lastKnock = tick;
          g.audio.play('thud', { at: r.p, volume: Math.min(0.9, dv * 0.09 + r.spec.mass * 0.012), pitch: 1.35 - Math.min(0.55, r.spec.mass * 0.025) });
          if (dv > 3) { g.look.burst('dust', { x: r.p.x, y: r.p.y - r.model.half.y, z: r.p.z }, { count: 5, spread: 0.3 }); g.events.emit('noise', { at: { x: r.p.x, y: r.p.y, z: r.p.z }, radius: 9, kind: 'crash' }); }
        }
        if (r.thrown && r.spec.mass > 0.8) this.poleHit(r.p, r.spec.mass * sp);
      }
      // A moving thing needs the sleeping things in its way to be there.
      if (sp > 0.7 && (tick + r.id) % 2 === 0) {
        const reach = 0.55 + Math.max(r.model.half.x, r.model.half.y, r.model.half.z) + sp * 0.06;
        for (const o of this.grid.around(r.p.x, r.p.z, reach)) {
          if (o.body || Math.abs(o.p.x - r.p.x) > reach + o.model.half.x || Math.abs(o.p.z - r.p.z) > reach + o.model.half.z || Math.abs(o.p.y - r.p.y) > 1.4) continue;
          this.wakes.wake(o, r.p, true);
        }
        if (r.thrown || this.blame.guilty(r.p)) this.blameOn(r.p);
      }
    }
  }
  private blameOn(p: Vec3) { this.blame.mark(p); }

  /** A thrown thing meets a person. True if it broke on them. */
  private hitPeople(r: Rec, v: Vec3, speed: number): boolean {
    const g = this.game, size = Math.min(0.35, Math.max(r.model.half.x, r.model.half.z) * 0.8);
    for (const n of g.npcs.near({ x: r.p.x, y: r.p.y - 0.9, z: r.p.z }, 1.8)) {
      if (r.hit.includes(n.id)) continue;
      const up = r.p.y - n.position.y;
      if (up < -0.05 || up > 1.9 || Math.hypot(n.position.x - r.p.x, n.position.z - r.p.z) > 0.3 + size) continue;
      r.hit.push(n.id);
      const dir = { x: v.x / speed, y: 0, z: v.z / speed }, damage = Math.round(Math.min(35, Math.sqrt(r.spec.mass) * speed * 0.8));
      if (damage >= 5) {
        this.told = false;
        g.npcs.strike(n.id, damage, dir);
        if (!this.told) g.events.emit('crime', { kind: 'assault', at: { ...n.position }, victim: n.id, what: `${withArticle(r.noun)} thrown at him` });
      } else g.npcs.shove(n.id, dir, 1.2);
      this.blame.mark(r.p);
      if (r.breakAt < speed * 1.6) { this.break(r, { x: v.x * 0.25, y: 1, z: v.z * 0.25 }, speed); return true; }
      const nv = { x: -v.x * 0.15, y: 1, z: -v.z * 0.15 };
      r.body?.setLinvel(nv); r.pv.set(nv.x, nv.y, nv.z);
    }
    return false;
  }

  /** Someone shoved goes into whatever stands by him. */
  private onStumble(id: NpcId, by: 'player' | NpcId) {
    const g = this.game, n = g.npcs.get(id);
    if (!n) return;
    const from = by === 'player' ? g.player.position : g.npcs.get(by)?.position ?? n.position;
    let dx = n.position.x - from.x, dz = n.position.z - from.z; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l;
    const c = { x: n.position.x + dx * 0.7, y: n.position.y, z: n.position.z + dz * 0.7 };
    if (by === 'player') this.blame.mark(c);
    for (const r of [...this.grid.around(c.x, c.z, 1.2)]) {
      const reach = 0.8 + Math.min(0.9, r.model.half.x);
      if (r.held || Math.hypot(r.p.x - c.x, r.p.z - c.z) > reach || Math.abs(r.p.y - c.y) > 1.6 || !this.wakes.wake(r, c, true)) continue;
      const s = Math.min(3.2, 14 / (r.spec.mass + 3)), v = { x: dx * s, y: 0.8, z: dz * s };
      r.body!.setLinvel(v); r.pv.set(v.x, v.y, v.z); r.body!.setAngvel({ x: dz * 4, y: 0, z: -dx * 4 }); r.woke = g.tick; r.rest = 0;
    }
    this.poleHit(c, 30);
  }

  // ── breaking ──

  private break(r: Rec, impulse: Vec3, speed = 4) {
    const g = this.game, at = { x: r.p.x, y: r.p.y, z: r.p.z }, j = this.jitter;
    if (r.held) { const h = this.heldAt(); r.p.copy(h.p); r.q.copy(h.q); at.x = r.p.x; at.y = r.p.y; at.z = r.p.z; }
    const guilty = r.held || r.thrown || this.blame.guilty(r.p), owner = r.owner;
    const theirs = !this.mine(r);
    if (guilty) this.blame.mark(r.p);
    r.broken = true;
    this.ledger.forget(r.id); this.bagged.delete(r.id);
    this.stirAbove(r);
    const pop = Math.min(3.2, 0.8 + speed * 0.28), big = r.model.half.y;
    for (const s of this.vis.shards.get(`${r.kind}:${r.variant}`) ?? []) {
      const p = s.at.clone().applyQuaternion(r.q), out = p.clone().normalize().multiplyScalar(pop * (0.5 + j() * 0.7)); p.add(r.p);
      this.fling(s.ref, p, out.add(this.t2.set(impulse.x + j.range(-0.4, 0.4), 0.6 + j() * 1.6, impulse.z + j.range(-0.4, 0.4))), s.r, r.tint, { q: r.q.clone(), life: 18 + j() * 6 });
    }
    const spill = (name: ScatterName, n: number, round: boolean, life = 16) => {
      for (let i = 0; i < n; i++) this.fling(this.vis.scatter[name], V().set(r.p.x + j.range(-0.12, 0.12), r.p.y + j.range(-0.05, big), r.p.z + j.range(-0.12, 0.12)), V().set(impulse.x * 0.7 + j.range(-1.5, 1.5), 0.8 + j() * 2, impulse.z * 0.7 + j.range(-1.5, 1.5)), name === 'loaf' ? 0.016 : 0.012, WHITE, { life: life + j() * 6, round });
    };
    if (r.kind === 'basket') { spill('reedbit', 6, false); const t = r.model.tag; if (t === 'dates') spill('date', 26, true); else if (t === 'onions') spill('onion', 14, true); else if (t === 'barley') { spill('grain', 24, false); g.look.burst('flour', at, { count: 10 }); } else if (t === 'bread') spill('loaf', 7, false); else if (t === 'fish') spill('fishlet', 9, false); }
    else if (r.holds === 'barley' || r.holds === 'dates') spill(r.holds === 'dates' ? 'date' : 'grain', 22, r.holds === 'dates');
    else if (r.holds) this.puddle(r.p, r.holds as 'oil', r.kind === 'storage_jar' ? 1.25 : 0.6);
    else if (r.spec.spills && !r.model.shards) spill(r.spec.spills, 9, false);
    if (r.kind === 'chicken_cage') {
      g.look.burst('feathers', at, { count: 26, spread: 0.6 });
      g.events.emit('noise', { at, radius: 18, kind: 'animal' });
      g.animals.spawn?.('duck', { x: at.x, y: at.y - big, z: at.z }, { owner });
    }
    if (r.model.shards) g.look.burst('shards', at, { count: r.kind === 'storage_jar' ? 22 : 9, color: 0xb97a4e, velocity: { x: impulse.x, y: 1, z: impulse.z } });
    g.look.burst('dust', at, { count: r.kind === 'storage_jar' ? 16 : 7, spread: big + 0.15 });
    if (this._held === r) { this._held = null; r.held = false; }
    this.drop(r);
    g.events.emit('prop-broken', { propId: r.id, kind: r.kind, at, owner: owner ?? undefined, value: r.value });
    g.events.emit('noise', { at, radius: r.kind === 'storage_jar' ? 20 : 13, kind: 'crash' });
    if (guilty && theirs) { if (owner !== null) this.owe(owner, r.value); const now = this.reports.add({ owner, value: r.value, at, what: withArticle(r.noun) }); if (now) this.reportDamage(now); }
  }
  /** What he has broken of each man's in the last half minute, and may still make good. */
  private debts = new Map<NpcId, { value: number; until: number }>();
  private owe(o: NpcId, value: number) {
    const d = this.debts.get(o) ?? { value: 0, until: 0 };
    d.value += Math.max(1, Math.round(value)); d.until = this.game.tick + 30 * 60; this.debts.set(o, d);
  }
  private makeGood(o: NpcId) {
    const g = this.game, d = this.debts.get(o), n = g.npcs.get(o);
    if (!d || !n) return;
    if (!g.wallet.pay(d.value, 'for what was broken')) { g.ui.toast('Not enough silver', 'bad'); return; }
    this.debts.delete(o); this.reports.forget(o);
    g.npcs.appease?.(o);
    g.events.emit('damage-paid', { owner: o, value: d.value });
    g.audio.play('coins', { at: n.position });
    g.npcs.say(o, this.rand.pick(MENDED_LINES));
  }
  private reportDamage(d: DamageTally) {
    this.game.events.emit('crime', { kind: 'damage', at: d.at, value: d.value, victim: d.owner ?? undefined, what: d.count > 1 ? `${d.count} things broken` : d.what });
  }

  private fling(ref: { batch: number; geom: number }, p: THREE.Vector3, v: THREE.Vector3, r: number, tint: THREE.Color, o: { q?: THREE.Quaternion; life?: number; round?: boolean }) {
    const j = this.jitter, q = o.q ?? new THREE.Quaternion().setFromEuler(new THREE.Euler(j() * 6, j() * 6, j() * 6));
    const slot = this.vis.pool.add(ref, this.tm.compose(p, q, ONE), tint);
    this.bits.add({ p, v, r, q, spin: V().set(j.range(-9, 9), j.range(-9, 9), j.range(-9, 9)), life: o.life ?? 18, round: o.round ?? false }, { slot, tint });
  }
  private floorBelow(p: THREE.Vector3, drop: number): number | null {
    const h = this.game.physics.raycast({ x: p.x, y: p.y + 0.05, z: p.z }, { x: 0, y: -1, z: 0 }, drop + 0.05, Layer.World);
    return h ? h.point.y : null;
  }

  private puddle(at: THREE.Vector3, what: 'oil' | 'beer' | 'water', r: number) {
    const y = this.floorBelow(at, 3);
    if (y === null) return;
    const p = V().set(at.x, y + 0.012 + (this.puddles.length % 5) * 0.0015, at.z), m = new THREE.Matrix4().compose(p, this.tq.identity(), this.t1.setScalar(0.05));
    if (this.puddles.length >= 24) this.vis.pool.remove(this.puddles.shift()!.drawn);
    this.puddles.push({ drawn: this.vis.pool.add(this.vis.puddles[what] ?? this.vis.puddles.water, m, WHITE), m, p, r, age: 0, oil: what === 'oil', slipped: [] });
    this.game.look.burst('splash', { x: p.x, y: p.y + 0.1, z: p.z }, { count: 10 });
  }
  private stepPuddles(dt: number, tick: number) {
    const g = this.game;
    for (let i = this.puddles.length - 1; i >= 0; i--) {
      const u = this.puddles[i]!; u.age += dt;
      if (u.age > 60) { this.vis.pool.remove(u.drawn); this.puddles.splice(i, 1); continue; }
      if (u.age < 1.2 || u.age > 50) { const s = u.r * Math.min(1, Math.sqrt(u.age / 1.2)) * Math.min(1, (60 - u.age) / 10); u.m.compose(u.p, this.tq.identity(), this.t1.set(s, 1, s)); this.vis.pool.move(u.drawn, u.m); }
      if (!u.oil || tick % 6 !== i % 6) continue;
      // Oil: whoever runs through it goes over.
      for (const n of g.npcs.near(u.p, u.r * 0.9)) if (!u.slipped.includes(n.id) && ['chasing', 'fleeing'].includes(n.state)) { u.slipped.push(n.id); g.npcs.shoveFrom?.(n.id, { x: -Math.sin(n.yaw), y: 0, z: -Math.cos(n.yaw) }, 5, n.id); } // he slipped: nobody pushed him
      const me = g.player.position, v = g.player.velocity, sp = Math.hypot(v.x, v.z);
      if (sp > 5 && g.player.grounded && Math.hypot(me.x - u.p.x, me.z - u.p.z) < u.r * 0.8) { const s = this.jitter.pick([-1, 1]) * 0.45; g.player.impulse({ x: (v.z / sp) * s * 3 + v.x * 0.06, y: 0, z: (-v.x / sp) * s * 3 + v.z * 0.06 }); }
    }
  }

  // ── stalls ──

  private poleHit(p: Vec3, force: number) {
    if (force < 12) return;
    for (const s of this.sites) {
      const a = s.awning;
      if (!a || a.down || Math.abs(a.drawn.p.x - p.x) > 3 || Math.abs(a.drawn.p.z - p.z) > 3) continue;
      for (const k of POLES) { this.t1.set(k.x, 0, k.z).applyQuaternion(a.drawn.q).add(a.drawn.p); if (Math.hypot(this.t1.x - p.x, this.t1.z - p.z) < 0.55 && p.y - this.t1.y < 2.3) { this.collapse(s); break; } }
    }
  }
  private watchAwnings(me: Vec3, vel: Vec3, dt: number) {
    const g = this.game, speed = Math.hypot(vel.x, vel.z);
    for (const s of this.sites) {
      const a = s.awning;
      if (!a || a.down) continue;
      const dx = me.x - a.drawn.p.x, dz = me.z - a.drawn.p.z;
      if (a.fall > 0) { a.fall -= dt; if (a.fall <= 0) this.collapse(s); continue; }
      if (dx * dx + dz * dz > 9) continue;
      const up = me.y - a.drawn.p.y;
      if (up > 1.8 && up < 2.7) { // on the mat: a hard landing brings it down under him, gently
        const l = this.t1.set(dx, 0, dz).applyQuaternion(this.tq.copy(a.drawn.q).invert());
        if (Math.abs(l.x) < AWNING.w / 2 && Math.abs(l.z) < AWNING.d / 2 && this.prevVy < -6.5 && vel.y > -3) { a.fall = 0.45; g.look.burst('dust', me, { count: 14 }); g.audio.play('wood_creak', { at: me }); }
      } else if (speed > 5.5 && up > -1) this.poleHit({ x: me.x, y: me.y + 0.5, z: me.z }, 40);
    }
  }
  /** The poles go and the mat comes down on the goods. */
  collapse(s: Site) {
    const a = s.awning, g = this.game;
    if (!a || a.down) return;
    a.down = true;
    const p = a.drawn.p;
    this.vis.reshape(a.drawn, this.vis.fixture('awning_down'));
    if (a.handle >= 0) { g.physics.removeStatic(a.handle); s.solids = s.solids.filter((h) => h !== a.handle); }
    for (const f of s.fixtures) if (['cloth_line', 'fish_line', 'scales'].includes(f.name)) this.vis.hide(f), this.fixGrid.remove(f);
    s.fixtures = s.fixtures.filter((f) => f.cell >= 0);
    for (const r of [...this.grid.around(p.x, p.z, 1.8)]) {
      if (r.held || Math.hypot(r.p.x - p.x, r.p.z - p.z) > 1.6 || r.p.y > p.y + 1.6 || !this.wakes.wake(r, p, true)) continue;
      const j = this.jitter, k = Math.min(1, 6 / r.spec.mass), v = { x: j.range(-1.4, 1.4) * k, y: j() * 1.2 * k, z: j.range(-0.6, 1.8) * k };
      r.body!.setLinvel(v); r.pv.set(v.x, v.y, v.z); r.woke = g.tick; r.rest = 0;
    }
    g.look.burst('dust', { x: p.x, y: p.y + 0.6, z: p.z }, { count: 30, spread: 1.2 });
    g.audio.play('wood_creak', { at: p }); g.audio.play('thud', { at: p, volume: 1, pitch: 0.7 });
    g.events.emit('noise', { at: { x: p.x, y: p.y + 1, z: p.z }, radius: 22, kind: 'crash' });
    if (this.blame.guilty(p) || Math.hypot(p.x - g.player.position.x, p.z - g.player.position.z) < 3) {
      this.blame.mark(p);
      if (s.seller !== null) this.owe(s.seller, 15);
      const now = this.reports.add({ owner: s.seller, value: 15, at: { x: p.x, y: p.y, z: p.z }, what: 'an awning' });
      if (now) this.reportDamage(now);
    }
  }

  /** Who keeps this stall; its goods put out or taken in, and dawn's fresh ones, when the player is not looking on. */
  private tendSites(me: Vec3) {
    const g = this.game;
    let hands = 6; // so many stalls are packed up or laid out at a time
    for (const s of this.sites) {
      const a = s.d.anchor, d = Math.hypot(a.x - me.x, a.z - me.z);
      if (hands > 0 && d > 30) {
        const shut = this.shutNow(s);
        if (s.stale || shut !== s.shut) { hands--; s.stale = false; s.shut = shut; this.unstock(s); this.stock(s); }
      }
      if (d > 45 || s.seller !== null && g.npcs.get(s.seller)) continue;
      let best: NpcId | null = null, bd = s.d.stall ? 1.9 : 3.5;
      for (const n of g.npcs.near(a, bd)) {
        if (!(s.d.stall ? ['vendor', 'merchant', 'alewife', 'fisher', 'farmer'] : ['vendor', 'merchant', 'alewife']).includes(n.role)) continue;
        const k = Math.hypot(n.position.x - a.x, n.position.z - a.z);
        if (k < bd) { bd = k; best = n.id; }
      }
      if (best === null) continue;
      s.seller = best;
      for (const r of s.recs) if (r.claimed && r.owner === null) r.owner = best;
    }
  }

  // ── each frame ──

  private heldAt(): { p: THREE.Vector3; q: THREE.Quaternion } {
    const r = this._held!, g = this.game, h = r.model.half, arms = r.spec.carry === 'arms', long = h.x > 0.45 || h.y > 0.6;
    const pl = g.player, sp = Math.hypot(pl.velocity.x, pl.velocity.z), k = Math.min(1, sp / 7), t = this.heldT;
    const bobY = Math.sin(t * (6 + 6 * k)) * 0.016 * k + Math.sin(t * 1.7) * 0.004, bobX = Math.cos(t * (3 + 3 * k)) * 0.014 * k;
    const rise = Math.max(0, 1 - this.heldT / 0.18), p = V(), q = new THREE.Quaternion();
    const yaw = this.tq.setFromAxisAngle(UP, pl.yaw).clone();
    if (pl.thirdPerson) {
      p.set(0.05 + (arms ? 0 : 0.22), 1.02 + bobY, -0.32 - h.z).applyQuaternion(yaw).add(pl.position as THREE.Vector3);
      q.copy(yaw); if (long) q.multiply(new THREE.Quaternion().setFromAxisAngle(UP, h.y > 0.6 ? 0 : 0.2));
      return { p, q };
    }
    const cam = g.camera;
    if (long && h.y > 0.6) { // a sheaf under the arm, pointing ahead
      p.set(0.36 + bobX, -0.36 + bobY - rise * 0.3, -0.75); q.setFromEuler(new THREE.Euler(-Math.PI / 2 + 0.12, 0, 0.1));
    } else if (long) { // a stick, an oar: gripped near the end
      p.set(0.33 + bobX, -0.3 + bobY - rise * 0.3, -0.3 - h.x * 0.42); q.setFromEuler(new THREE.Euler(0, Math.PI / 2 + 0.12, 0.42));
    } else if (arms) p.set(bobX, -0.34 - h.y * 0.72 + bobY - rise * 0.35, -0.42 - Math.max(h.x, h.z) * 0.95);
    else p.set(0.27 + bobX, -0.2 - h.y * 0.75 + bobY - rise * 0.25, -0.5 - h.z * 0.4);
    // Heavy things stay low when he looks up; small ones follow the eye.
    const look = arms ? new THREE.Quaternion().setFromEuler(new THREE.Euler(pl.pitch * 0.55, 0, 0)) : new THREE.Quaternion().setFromEuler(new THREE.Euler(pl.pitch, 0, 0));
    if (!long) q.setFromEuler(new THREE.Euler(arms ? 0 : 0.12, 0.5, arms ? 0 : -0.08));
    q.premultiply(look).premultiply(yaw);
    p.applyQuaternion(look).applyQuaternion(yaw).add(cam.position);
    return { p, q };
  }

  update(dt: number) {
    for (const r of this.dirty) if (!r.held) this.vis.move(r);
    this.dirty.clear();
    for (const b of this.bits.bits) if (!b.still || b.scale < 1 || b.age < 7) this.vis.pool.move(b.data.slot, this.tm.compose(b.p, b.q, this.t1.setScalar(Math.max(1e-3, b.scale))));
    const r = this._held;
    if (r) { this.heldT += dt; const h = this.heldAt(); r.p.copy(h.p); r.q.copy(h.q); this.vis.show(r, true); this.vis.move(r); }
  }

  /** For tools and the debug console. */
  stats() {
    return { props: this.recs.size, sites: this.sites.length, awake: this.wakes.awake.size, moving: [...this.wakes.awake.values()].filter((r) => r.rest === 0).length, shown: this.vis.shown, bits: this.bits.bits.length, puddles: this.puddles.length, batches: this.vis.pool.meshes.length, unpaid: this.ledger.size, offered: [...this.offered], sellers: this.sites.filter((s) => s.seller !== null).length };
  }
  dispose() { for (const m of this.vis.pool.meshes) { m.removeFromParent(); m.dispose(); } }
}
const ONE = new THREE.Vector3(1, 1, 1);
const WHITE = new THREE.Color(1, 1, 1);
