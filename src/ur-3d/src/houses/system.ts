import * as THREE from 'three';
import type { Anchor, Building, CityPlan, Game, MaterialName, System } from '../core/api';
import { farMesh, nearMesh, solids, type Solid } from './build';
import { design, lightWell, mine, type Ctx, type House } from './design';
import { Out, type Layer3 } from './mesh';
import { Pool, type Caster, type Piece } from './pool';

const CELL = 64, SIDE = 4, TILE = CELL * SIDE;
/** Within this of the player everything is solid at once; further out it is filled in over time. */
const SURE = 34, SOLID = 60, LET_GO = 100;
const NEAR = { low: 45, medium: 60, high: 74 } as const;
/** Beams and furniture under a roof are drawn for quarters within this. */
const INDOORS = 26;
/** Quarters whose tile is within this of the start are there from the first frame. */
const ONCE = 160;
/** No shadow, or drawn by others' light. */
const UNLIT = new Set<Layer3>(['shadow_door', 'flame']);
/** What throws a shadow: the few layers that make up the solid shape. */
const CASTS = new Set<Layer3>(['plaster', 'roof', 'wood', 'mudbrick', 'reed', 'palm_trunk']);

interface Cell {
  key: number; x0: number; z0: number; houses: Building[];
  /** Close-up pieces, once built; and those of them that are seen only from close by. */
  near: Piece[] | null; fine: Piece[]; indoors: boolean; shade: Caster[]; making: { outs: Out[]; next: number } | null;
  tile: Tile; far: Piece[];
  /** Houses made solid so far, and their colliders. */
  solid: number; held: number[];
  lamps: { remove(): void }[] | null;
}
/** Sixteen quarters, whose plain shapes throw their shadows as one mesh per material. `left`: quarters still to be made. */
interface Tile { x: number; z: number; casters: Caster[]; /** Quarters now drawn close up. */ hidden: Set<Piece>; left: number }

/** Houses, shops, taverns, chapels, ruins and huts. */
export class HousesSystem implements System {
  readonly name = 'houses';
  readonly group = new THREE.Group();
  private game!: Game;
  private ctx!: Ctx;
  private cells: Cell[] = [];
  private byKey = new Map<number, Cell>();
  private tiles: Tile[] = [];
  /** Every quarter in plain shape, and those near by in full. */
  far!: Pool; near!: Pool; private waiting: Cell[] = [];
  private designs = new Map<number, House>();
  private last = { x: 1e9, z: 1e9 };
  private at = { x: 0, z: 0 };
  private into: number[] = [];
  /** The world's own way of adding, with a note kept of every handle. */
  private recorder!: Solid;
  private order: Cell[] = [];
  private frame = performance.now();
  stats = { houses: 0, colliders: 0, nearTris: 0, farTris: 0, initMs: 0, worstSlice: 0 };

  init(game: Game) {
    this.game = game;
    const t0 = performance.now(), { city } = game, { plan } = city;
    this.group.name = 'houses';
    this.far = new Pool(game.look, 'houses far', () => true); this.near = new Pool(game.look, 'houses near', (m) => !UNLIT.has(m)); this.group.add(this.far.group, this.near.group);
    const ph = game.physics, note = (h: number) => { this.into.push(h); return h; };
    this.recorder = { addStaticBox: (...a) => note(ph.addStaticBox(...a)), addStaticBoxQ: (...a) => note(ph.addStaticBoxQ(...a)), addStaticCylinder: (...a) => note(ph.addStaticCylinder(...a)), addStaticTrimesh: (...a) => note(ph.addStaticTrimesh(...a)) };
    this.ctx = contextOf(game.city, plan);
    preparePlan(plan, this.ctx);
    const list = plan.buildings.filter(mine);
    city.releasePlaceholders?.(mine);
    this.addSpots(plan, list);
    this.layCells(list); this.stats.houses = list.length;
    game.scene.add(this.group);
    this.at.x = plan.start.x; this.at.z = plan.start.z;
    this.buildTiles();
    this.sort();
    this.makeSure(plan.start.x, plan.start.z);
    // What one sees first is there from the first frame.
    for (const c of this.order) if (this.dist(c) < 26) while (!c.near) this.work(c);
    this.stats.initMs = performance.now() - t0;
    (this.game as unknown as { houses?: unknown }).houses = this;
    console.info(`[houses] ${list.length} houses, far ${(this.stats.farTris / 1000).toFixed(0)}k triangles, ${this.stats.initMs.toFixed(0)} ms`);
  }

  private house(b: Building): House { let h = this.designs.get(b.id); if (!h) this.designs.set(b.id, (h = design(b, this.ctx))); return h; }

  /** What was decided for a quarter nobody is near is forgotten: it always comes out the same. */
  private forget(c: Cell) { if (!c.near && !c.making && !c.held.length) for (const b of c.houses) this.designs.delete(b.id); }

  private layCells(list: readonly Building[]) {
    const tiles = new Map<string, Tile>();
    for (const b of list) {
      const i = Math.floor(b.x / CELL), j = Math.floor(b.z / CELL), key = (i + 512) * 1024 + j + 512;
      let c = this.byKey.get(key);
      if (!c) {
        const ti = Math.floor(i / SIDE), tj = Math.floor(j / SIDE), tk = `${ti},${tj}`;
        let t = tiles.get(tk); if (!t) { tiles.set(tk, (t = { x: ti * TILE, z: tj * TILE, casters: [], hidden: new Set(), left: 0 })); this.tiles.push(t); }
        c = { key, x0: i * CELL, z0: j * CELL, houses: [], near: null, fine: [], indoors: true, shade: [], making: null, far: [], tile: t, solid: 0, held: [], lamps: null };
        this.byKey.set(key, c); this.cells.push(c);
      }
      c.houses.push(b);
    }
  }

  /**
   * The whole city in plain shape; the quarters now drawn close up are left out of it. What stands
   * within `ONCE` of the start is there from the first frame, the rest follows a few milliseconds a
   * frame, nearest first (tools, which draw single frames, have it all at once).
   */
  private buildTiles() {
    const d = (t: Tile) => Math.hypot(Math.max(t.x - this.at.x, 0, this.at.x - t.x - TILE), Math.max(t.z - this.at.z, 0, this.at.z - t.z - TILE));
    this.tiles.sort((p, q) => d(p) - d(q));
    this.waiting = this.tiles.flatMap((t) => this.cells.filter((c) => c.tile === t)); for (const c of this.cells) c.tile.left++;
    const all = new URLSearchParams(globalThis.location?.search ?? '').has('tool');
    while (this.waiting.length && (all || d(this.waiting[0]!.tile) < ONCE)) this.plain(this.waiting.shift()!);
  }
  /** One quarter in plain shape. */
  private plain(c: Cell) {
    const out = new Out(1024), t = c.tile;
    for (const b of c.houses) farMesh(this.house(b), out, this.ctx);
    for (const [m, b] of out.bufs) {
      if (!b.ni) continue;
      const p = this.far.add(m, b); c.far.push(p); this.stats.farTris += p.tris;
    }
    // The last one: give back what the batches took ahead.
    if (!this.waiting.length) this.far.trim();
    if (c.near) this.setHidden(c, true);
    this.forget(c);
    if (--t.left === 0) { t.casters = this.far.cast(this.cells.filter((q) => q.tile === t).flatMap((q) => q.far), (m) => m !== 'roof' && !UNLIT.has(m)); this.shade(t); }
  }
  private setHidden(c: Cell, hide: boolean) {
    for (const p of c.far) { this.far.show(p, !hide); if (hide) c.tile.hidden.add(p); else c.tile.hidden.delete(p); }
    this.shade(c.tile);
  }
  /** A tile's shadow is that of its quarters drawn plain. */
  private shade(t: Tile) { for (const k of t.casters) this.far.fill(k, (p) => !t.hidden.has(p)); }

  /** Distance from where he is to the cell's square. */
  private dist(c: Cell, x = this.at.x, z = this.at.z): number { return Math.hypot(Math.max(c.x0 - x, 0, x - c.x0 - CELL), Math.max(c.z0 - z, 0, z - c.z0 - CELL)); }
  private sort() { this.order = this.cells.map((c) => ({ c, d: this.dist(c) })).sort((a, b) => a.d - b.d).map((q) => q.c); this.last = { ...this.at }; }

  private solidify(c: Cell, n: number) {
    const had = c.held.length;
    this.into = c.held;
    for (; n > 0 && c.solid < c.houses.length; n--) solids(this.house(c.houses[c.solid++]!), this.recorder);
    this.stats.colliders += c.held.length - had;
  }
  /** Each collider in the world costs every step a little: those far behind are given up. */
  private release(c: Cell) {
    for (const h of c.held) this.game.physics.removeStatic(h);
    this.stats.colliders -= c.held.length; c.held = []; c.solid = 0; this.forget(c);
  }
  /** Whatever happens, nobody falls through a house. */
  private makeSure(x: number, z: number) {
    for (let i = Math.floor((x - SURE) / CELL); i <= Math.floor((x + SURE) / CELL); i++) for (let j = Math.floor((z - SURE) / CELL); j <= Math.floor((z + SURE) / CELL); j++) {
      const c = this.byKey.get((i + 512) * 1024 + j + 512);
      if (c && c.solid < c.houses.length) this.solidify(c, 1e9);
    }
  }

  /** One house of a close-up cell; the last one hangs the meshes. */
  private work(c: Cell) {
    c.making ??= { outs: [0, 1, 2, 3].map(() => { const o = new Out(1024); o.fine = new Out(256); return o; }), next: 0 };
    const m = c.making;
    if (m.next < c.houses.length) { const b = c.houses[m.next++]!; nearMesh(this.house(b), m.outs[(b.x > c.x0 + CELL / 2 ? 1 : 0) + (b.z > c.z0 + CELL / 2 ? 2 : 0)]!, this.ctx); return; }
    // Hung in four pieces, each culled on its own; their shadows are thrown together.
    const hang = (outs: Out[]) => outs.flatMap((o) => [...o.bufs].filter(([, b]) => b.ni).map(([name, b]) => { const p = this.near.add(name, b); this.stats.nearTris += p.tris; return p; })), casts = (n: MaterialName) => CASTS.has(n);
    c.near = hang(m.outs); c.fine = hang(m.outs.map((o) => o.fine)); c.shade = [...this.near.cast(c.near, casts), ...this.near.cast(c.fine, casts)];
    c.indoors = true; c.making = null; this.setHidden(c, true);
    if (!c.lamps) {
      c.lamps = [];
      for (const b of c.houses) { const h = this.house(b); for (const [x, y, z] of h.lamps) c.lamps.push(this.game.look.addLamp({ x: h.f.wx(x, z), y: h.f.y + y, z: h.f.wz(x, z) }, { radius: 3.6 })); for (const [x, y, z] of h.smokes) { const s = this.game.look.addSmoke?.({ x: h.f.wx(x, z), y: h.f.y + y, z: h.f.wz(x, z) }, { size: 0.5, rise: 0.9, density: 0.5 }); if (s) c.lamps.push(s); } }
    }
  }
  private drop(c: Cell) {
    c.making = null;
    if (!c.near) return this.forget(c);
    for (const p of [...c.near, ...c.fine]) { this.stats.nearTris -= p.tris; this.near.remove(p); }
    for (const k of c.shade) this.near.uncast(k);
    c.near = null; c.fine = []; c.shade = []; this.setHidden(c, false);
    for (const l of c.lamps ?? []) l.remove(); c.lamps = null; this.forget(c);
  }

  fixedUpdate() {
    const p = this.game.player?.position; if (!p) return;
    this.makeSure(p.x, p.z);
  }

  update() {
    const p = this.game.camera.position, jump = Math.hypot(p.x - this.at.x, p.z - this.at.z) > 40;
    this.at.x = p.x; this.at.z = p.z;
    if (Math.hypot(p.x - this.last.x, p.z - this.last.z) > 8) this.sort();
    const R = NEAR[this.game.settings.quality] ?? NEAR.high, t0 = performance.now(), spent = () => performance.now() - t0;
    // However far off: after a jump the quarter he left may be anywhere.
    for (const c of this.cells) if ((c.near || c.making) && this.dist(c) > R + 24) this.drop(c);
    if (jump) for (const c of this.order) { if (this.dist(c) > 30) break; while (!c.near) this.work(c); }
    for (const c of this.order) {
      const d = this.dist(c);
      if (d > R + 24) break;
      if (d < R) while (!c.near && spent() < 3) this.work(c);
      const indoors = d < INDOORS + (c.indoors ? 4 : 0); if (c.near && c.indoors !== indoors) { c.indoors = indoors; for (const q of c.fine) this.near.show(q, indoors); }
      if (spent() >= 3) break;
    }
    // A fifth of a frame where frames are long: else a slow machine would look at half a city for minutes.
    const share = Math.min(40, Math.max(4, (t0 - this.frame) / 5)); this.frame = t0;
    while (this.waiting.length && spent() < share) this.plain(this.waiting.shift()!);
    // Then the ground underfoot of places further off.
    for (const c of this.order) { if (this.dist(c) > SOLID || spent() >= 4) break; while (c.solid < c.houses.length && spent() < 4) this.solidify(c, 1); }
    // One quarter at a time.
    const gone = this.cells.find((c) => c.held.length > 0 && this.dist(c) > LET_GO);
    if (gone) this.release(gone);
    if (!jump) this.stats.worstSlice = Math.max(this.stats.worstSlice, spent());
  }

  /** What was decided for a building (tools). */
  designOf(id: number): House | null { const b = this.game.city.plan.buildings[id]; return b && mine(b) ? this.house(b) : null; }
  /** Build everything near a point now (tools). */
  settle() { const R = NEAR[this.game.settings.quality]; for (const c of this.cells) { const p = this.game.camera.position; if (this.dist(c, p.x, p.z) < R) while (!c.near) this.work(c); } }

  /** Places inside houses for people and things, told to the plan as anchors. */
  private addSpots(plan: CityPlan, list: readonly Building[]) {
    const { city } = this.game, home = plan.home; let n = 0;
    for (const b of list) {
      if (!(b.enterable || b.place)) continue;
      const h = this.house(b);
      for (const s of h.spots) {
        const a: Anchor = { id: `house.${s.kind}.${++n}`, kind: s.kind, x: h.f.wx(s.x, s.z), y: b.baseY, z: h.f.wz(s.x, s.z), rot: h.f.rot + s.rot, district: b.district, building: b.id, what: s.what, ...(b.place && b.id === home ? { place: b.place } : {}) };
        plan.anchors.push(a);
        // The city's index was made before us.
        for (const l of new Set([city.anchors(a.kind), city.anchors(a.kind, a.district), city.anchors(undefined, a.district)])) if (l !== plan.anchors && l.length && !l.includes(a)) l.push(a);
      }
    }
  }
}

export function contextOf(city: Pick<Game['city'], 'heightAt' | 'buildingAt' | 'neighbours'>, plan: CityPlan): Ctx {
  const up = new Map<number, Anchor[]>();
  for (const a of plan.anchors) if (a.kind === 'ladder' && a.building !== undefined) { const l = up.get(a.building); if (l) l.push(a); else up.set(a.building, [a]); }
  return {
    ground: (x, z) => city.heightAt(x, z), neighbours: (id) => (city.neighbours?.(id) ?? []).map((i) => plan.buildings[i]!),
    ladders: (id) => up.get(id) ?? [], open: (x, z) => city.buildingAt(x, z) < 0,
    keep: { building: plan.home, x: plan.start.x, z: plan.start.z },
  };
}
/** Light wells become courts of the plan, so that topAt and the rest know of them. */
export function preparePlan(plan: CityPlan, ctx: Ctx) { for (const b of plan.buildings) if (mine(b)) { const c = lightWell(b, ctx.keep); if (c) b.court = c; } }
