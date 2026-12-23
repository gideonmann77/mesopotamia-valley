import * as THREE from 'three';
import type { Anchor, Building, CityPlan, Game, System } from '../core/api';
import { farMesh, nearMesh, solids, type Solid } from './build';
import { design, lightWell, mine, type Ctx, type House } from './design';
import { hang, Out, type Layer3 } from './mesh';

const CELL = 64, SIDE = 4, TILE = CELL * SIDE, PARTS = SIDE * SIDE;
/** Within this of the player everything is solid at once; further out it is filled in over time. */
const SURE = 34, SOLID = 60, LET_GO = 100;
const NEAR = { low: 45, medium: 64, high: 88 } as const;
/** No shadow, or drawn by others' light. */
const UNLIT = new Set<Layer3>(['shadow_door', 'flame']);
/** What throws a shadow: the few layers that make up the solid shape. */
const CASTS = new Set<Layer3>(['plaster', 'roof', 'wood', 'mudbrick', 'reed', 'palm_trunk']);

interface Cell {
  key: number; x0: number; z0: number; houses: Building[];
  /** Close-up meshes, once built. */
  near: THREE.Group | null; making: { out: Out; next: number } | null;
  tile: Tile; part: number;
  /** Houses made solid so far, and their colliders. */
  solid: number; held: number[];
  lamps: { remove(): void }[] | null;
}
interface Tile { x: number; z: number; layers: { mesh: THREE.Mesh; full: Uint32Array | Uint16Array; ranges: [number, number][] }[]; hidden: number }

/** Houses, shops, taverns, chapels, ruins and huts: src/houses/README.md. */
export class HousesSystem implements System {
  readonly name = 'houses';
  readonly group = new THREE.Group();
  private game!: Game;
  private ctx!: Ctx;
  private cells: Cell[] = [];
  private byKey = new Map<number, Cell>();
  private tiles: Tile[] = [];
  private designs = new Map<number, House>();
  private last = { x: 1e9, z: 1e9 };
  private at = { x: 0, z: 0 };
  private into: number[] = [];
  /** The world's own way of adding, with a note kept of every handle. */
  private recorder!: Solid;
  private order: Cell[] = [];
  stats = { houses: 0, colliders: 0, nearTris: 0, farTris: 0, initMs: 0, worstSlice: 0 };

  init(game: Game) {
    this.game = game;
    const t0 = performance.now(), { city } = game, { plan } = city;
    this.group.name = 'houses';
    const ph = game.physics, note = (h: number) => { this.into.push(h); return h; };
    this.recorder = { addStaticBox: (...a) => note(ph.addStaticBox(...a)), addStaticBoxQ: (...a) => note(ph.addStaticBoxQ(...a)), addStaticCylinder: (...a) => note(ph.addStaticCylinder(...a)), addStaticTrimesh: (...a) => note(ph.addStaticTrimesh(...a)) };
    this.ctx = contextOf(game.city, plan);
    preparePlan(plan, this.ctx);
    const list = plan.buildings.filter(mine);
    city.releasePlaceholders?.(mine);
    this.addSpots(plan, list);
    this.layCells(list);
    this.buildTiles();
    game.scene.add(this.group);
    this.at.x = plan.start.x; this.at.z = plan.start.z;
    this.sort();
    this.makeSure(plan.start.x, plan.start.z);
    // What one sees first is there from the first frame.
    for (const c of this.order) if (this.far(c) < 26) while (!c.near) this.work(c);
    this.stats.houses = list.length; this.stats.initMs = performance.now() - t0;
    (this.game as unknown as { houses?: unknown }).houses = this;
    console.info(`[houses] ${list.length} houses, far ${(this.stats.farTris / 1000).toFixed(0)}k triangles, ${this.stats.initMs.toFixed(0)} ms`);
  }

  private house(b: Building): House { let h = this.designs.get(b.id); if (!h) this.designs.set(b.id, (h = design(b, this.ctx))); return h; }

  private layCells(list: readonly Building[]) {
    const tiles = new Map<string, Tile>();
    for (const b of list) {
      const i = Math.floor(b.x / CELL), j = Math.floor(b.z / CELL), key = (i + 512) * 1024 + j + 512;
      let c = this.byKey.get(key);
      if (!c) {
        const ti = Math.floor(i / SIDE), tj = Math.floor(j / SIDE), tk = `${ti},${tj}`;
        let t = tiles.get(tk); if (!t) { tiles.set(tk, (t = { x: ti * TILE, z: tj * TILE, layers: [], hidden: 0 })); this.tiles.push(t); }
        c = { key, x0: i * CELL, z0: j * CELL, houses: [], near: null, making: null, tile: t, part: (i - ti * SIDE) + (j - tj * SIDE) * SIDE, solid: 0, held: [], lamps: null };
        this.byKey.set(key, c); this.cells.push(c);
      }
      c.houses.push(b);
    }
  }

  /** The whole city in plain shape, by tiles; a tile leaves out the quarters now drawn close up. */
  private buildTiles() {
    for (const t of this.tiles) {
      const out = new Out(), marks = new Map<Layer3, [number, number][]>();
      for (let p = 0; p < PARTS; p++) {
        const c = this.cells.find((q) => q.tile === t && q.part === p), from = new Map([...out.bufs].map(([m, b]) => [m, b.ni]));
        if (c) for (const b of c.houses) farMesh(this.house(b), out, this.ctx);
        for (const [m, b] of out.bufs) { let l = marks.get(m); if (!l) marks.set(m, (l = Array.from({ length: p }, () => [0, 0] as [number, number]))); l.push([from.get(m) ?? 0, b.ni]); }
      }
      for (const [m, b] of out.bufs) {
        const mesh = hang(m, b, (n) => this.game.look.material(n)), g = mesh.geometry;
        mesh.name = `houses far ${m}`;
        this.game.look.shadows(mesh, m !== 'roof', true);
        const ranges = marks.get(m)!; while (ranges.length < PARTS) ranges.push([b.ni, b.ni]);
        t.layers.push({ mesh, full: (g.index!.array as Uint16Array | Uint32Array).slice(), ranges });
        this.group.add(mesh); this.stats.farTris += b.ni / 3;
      }
    }
  }
  private setHidden(t: Tile, part: number, hide: boolean) {
    const h = hide ? t.hidden | (1 << part) : t.hidden & ~(1 << part);
    if (h === t.hidden) return;
    t.hidden = h;
    for (const l of t.layers) {
      const ix = l.mesh.geometry.index!, a = ix.array as Uint16Array | Uint32Array; let n = 0;
      l.ranges.forEach(([p, q], i) => { if (!(h & (1 << i)) && q > p) { a.set(l.full.subarray(p, q), n); n += q - p; } });
      ix.needsUpdate = true; l.mesh.geometry.setDrawRange(0, n); l.mesh.visible = n > 0;
    }
  }

  /** Distance from where he is to the cell's square. */
  private far(c: Cell, x = this.at.x, z = this.at.z): number { return Math.hypot(Math.max(c.x0 - x, 0, x - c.x0 - CELL), Math.max(c.z0 - z, 0, z - c.z0 - CELL)); }
  private sort() { this.order = this.cells.map((c) => ({ c, d: this.far(c) })).sort((a, b) => a.d - b.d).map((q) => q.c); this.last = { ...this.at }; }

  private solidify(c: Cell, n: number) {
    const had = c.held.length;
    this.into = c.held;
    for (; n > 0 && c.solid < c.houses.length; n--) solids(this.house(c.houses[c.solid++]!), this.recorder);
    this.stats.colliders += c.held.length - had;
  }
  /** Each collider in the world costs every step a little: those far behind are given up. */
  private release(c: Cell) {
    for (const h of c.held) this.game.physics.removeStatic(h);
    this.stats.colliders -= c.held.length; c.held = []; c.solid = 0;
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
    const m = (c.making ??= { out: new Out(), next: 0 });
    if (m.next < c.houses.length) { nearMesh(this.house(c.houses[m.next++]!), m.out, this.ctx); return; }
    const g = new THREE.Group(); g.name = `houses ${c.x0},${c.z0}`;
    for (const [name, b] of m.out.bufs) {
      if (!b.ni) continue;
      const mesh = hang(name, b, (n) => this.game.look.material(n));
      if (!UNLIT.has(name)) this.game.look.shadows(mesh, CASTS.has(name), true);
      g.add(mesh); this.stats.nearTris += b.ni / 3;
    }
    c.making = null; c.near = g; this.group.add(g); this.setHidden(c.tile, c.part, true);
    if (!c.lamps) {
      c.lamps = [];
      for (const b of c.houses) { const h = this.house(b); for (const [x, y, z] of h.lamps) c.lamps.push(this.game.look.addLamp({ x: h.f.wx(x, z), y: h.f.y + y, z: h.f.wz(x, z) }, { radius: 3.6 })); for (const [x, y, z] of h.smokes) { const s = this.game.look.addSmoke?.({ x: h.f.wx(x, z), y: h.f.y + y, z: h.f.wz(x, z) }, { size: 0.5, rise: 0.9, density: 0.5 }); if (s) c.lamps.push(s); } }
    }
  }
  private drop(c: Cell) {
    c.making = null;
    if (!c.near) return;
    for (const m of c.near.children as THREE.Mesh[]) { this.stats.nearTris -= m.geometry.index!.count / 3; m.geometry.dispose(); }
    c.near.removeFromParent(); c.near = null; this.setHidden(c.tile, c.part, false);
    for (const l of c.lamps ?? []) l.remove(); c.lamps = null;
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
    if (jump) for (const c of this.order) { if (this.far(c) > 30) break; while (!c.near) this.work(c); }
    for (const c of this.order) {
      const d = this.far(c);
      if (d > R + 24) { if (c.near || c.making) this.drop(c); if (d > R + 90) break; continue; }
      if (d < R) while (!c.near && spent() < 3) this.work(c);
      if (spent() >= 3) break;
    }
    // Then the ground underfoot of places further off.
    for (const c of this.order) { if (this.far(c) > SOLID || spent() >= 4) break; while (c.solid < c.houses.length && spent() < 4) this.solidify(c, 1); }
    // One quarter at a time.
    const gone = this.cells.find((c) => c.held.length > 0 && this.far(c) > LET_GO);
    if (gone) this.release(gone);
    if (!jump) this.stats.worstSlice = Math.max(this.stats.worstSlice, spent());
  }

  /** What was decided for a building (tools). */
  designOf(id: number): House | null { const b = this.game.city.plan.buildings[id]; return b && mine(b) ? this.house(b) : null; }
  /** Build everything near a point now (tools). */
  settle() { const R = NEAR[this.game.settings.quality]; for (const c of this.cells) { const p = this.game.camera.position; if (this.far(c, p.x, p.z) < R) while (!c.near) this.work(c); } }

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
