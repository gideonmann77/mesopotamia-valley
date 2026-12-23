import * as THREE from 'three';
import { Layer, type Game, type MaterialName } from '../core/api';
import { Cells } from './site';

/**
 * Built things: one BatchedMesh per material holds every shape, and every placed thing is a slot
 * in it. Things are kept by square of ground; squares near the eye show their fine shapes, further
 * ones the plain shapes, and beyond a thing's own range nothing. Colliders come and go the same way.
 */
export interface Shape { mat: MaterialName; hi: THREE.BufferGeometry; lo?: THREE.BufferGeometry | null }
export interface Model { parts: Shape[]; /** Seen out to this far, metres. */ range: number; cast?: boolean }
export interface Put { model: string; x: number; y: number; z: number; rot: number; sx?: number; sy?: number; sz?: number; pitch?: number; roll?: number; tint?: readonly [number, number, number] }
export interface Solid { x: number; y: number; z: number; hx: number; hy: number; hz: number; rot: number; pitch?: number; part: string; surface: 'wood' | 'reed' | 'plaster' | 'mudbrick' | 'bakedbrick' | 'dust' | 'stone' | 'bitumen'; /** A round post of radius hx. */ round?: boolean; climb?: boolean }

const CELL = 32, FINE = 40;
interface Slot { batch: THREE.BatchedMesh; id: number; hi: number; lo: number }
interface Thing { slots: Slot[]; range: number; state: 0 | 1 | 2 }
interface Square { x: number; z: number; things: Thing[]; reach: number; live: boolean }

export class Stage {
  readonly group = new THREE.Group();
  private squares = new Map<number, Square>(); private list: Square[] = [];
  constructor(game: Game, models: Record<string, Model>, puts: readonly Put[]) {
    this.group.name = 'scenery:built';
    const used = new Set(puts.map((p) => p.model)), by = new Map<MaterialName, { v: number; i: number; n: number; cast: boolean }>();
    const count = new Map<string, number>(); for (const p of puts) count.set(p.model, (count.get(p.model) ?? 0) + 1);
    for (const name of used) { const m = models[name]; if (!m) throw new Error('scenery: no model ' + name); for (const s of m.parts) { const b = by.get(s.mat) ?? { v: 0, i: 0, n: 0, cast: false }; for (const g of [s.hi, s.lo]) if (g) { b.v += g.getAttribute('position').count; b.i += g.index!.count; } b.n += count.get(name)!; b.cast ||= m.cast !== false; by.set(s.mat, b); } }
    const batch = new Map<MaterialName, THREE.BatchedMesh>();
    for (const [mat, b] of by) {
      const mesh = new THREE.BatchedMesh(b.n, b.v, b.i, game.look.material(mat)); mesh.name = 'scenery:' + mat; mesh.frustumCulled = false; mesh.sortObjects = false; mesh.matrixAutoUpdate = false;
      game.look.shadows(mesh, b.cast, true); batch.set(mat, mesh); this.group.add(mesh);
    }
    const ids = new Map<string, { mat: MaterialName; hi: number; lo: number }[]>();
    for (const name of used) ids.set(name, models[name]!.parts.map((s) => { const b = batch.get(s.mat)!, hi = b.addGeometry(s.hi); return { mat: s.mat, hi, lo: s.lo === null ? -1 : s.lo ? b.addGeometry(s.lo) : hi }; }));
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), t = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
    for (const p of puts) {
      m.compose(t.set(p.x, p.y, p.z), q.setFromEuler(e.set(p.pitch ?? 0, p.rot, p.roll ?? 0, 'YXZ')), s.set(p.sx ?? 1, p.sy ?? p.sx ?? 1, p.sz ?? p.sx ?? 1));
      const slots = ids.get(p.model)!.map((g) => { const b = batch.get(g.mat)!, id = b.addInstance(g.hi); b.setMatrixAt(id, m); b.setVisibleAt(id, false); if (p.tint) b.setColorAt(id, col.setRGB(p.tint[0], p.tint[1], p.tint[2])); return { batch: b, id, hi: g.hi, lo: g.lo }; });
      const ix = Math.floor(p.x / CELL), iz = Math.floor(p.z / CELL), k = Cells.key(ix, iz); let sq = this.squares.get(k);
      if (!sq) { this.squares.set(k, (sq = { x: (ix + 0.5) * CELL, z: (iz + 0.5) * CELL, things: [], reach: 0, live: false })); this.list.push(sq); }
      const range = models[p.model]!.range; sq.things.push({ slots, range, state: 0 }); sq.reach = Math.max(sq.reach, range);
    }
  }
  get batches() { return this.group.children.length; }
  refresh(x: number, z: number, scale: number) {
    for (const s of this.list) {
      const d = Math.hypot(s.x - x, s.z - z), on = d < s.reach * scale + CELL;
      if (!on && !s.live) continue;
      s.live = on;
      for (const t of s.things) {
        const want = !on || d > t.range * scale ? 0 : d < FINE * scale ? 2 : 1;
        if (want === t.state) continue;
        for (const k of t.slots) { const g = want === 2 ? k.hi : k.lo, show = want > 0 && g >= 0; k.batch.setVisibleAt(k.id, show); if (show) k.batch.setGeometryIdAt(k.id, g); }
        t.state = want;
      }
    }
  }
}

/** Colliders that exist only while someone is near enough to touch them. */
export class Solids {
  private squares = new Map<number, { x: number; z: number; list: Solid[]; handles: number[] | null }>();
  constructor(private game: Game, list: readonly Solid[]) {
    for (const s of list) { const ix = Math.floor(s.x / CELL), iz = Math.floor(s.z / CELL), k = Cells.key(ix, iz); let q = this.squares.get(k); if (!q) this.squares.set(k, (q = { x: (ix + 0.5) * CELL, z: (iz + 0.5) * CELL, list: [], handles: null })); q.list.push(s); }
  }
  refresh(x: number, z: number) {
    const ph = this.game.physics;
    for (const q of this.squares.values()) {
      const d = Math.hypot(q.x - x, q.z - z);
      if (!q.handles && d < 72) q.handles = q.list.map((s) => {
        const tag = { layer: s.climb ? Layer.World | Layer.Climbable : Layer.World, surface: s.surface, part: s.part } as const, at = { x: s.x, y: s.y, z: s.z };
        if (s.round) return ph.addStaticCylinder(at, s.hy, s.hx, tag);
        if (!s.pitch) return ph.addStaticBox(at, { x: s.hx, y: s.hy, z: s.hz }, s.rot, tag);
        const a = s.rot / 2, b = s.pitch / 2, sa = Math.sin(a), ca = Math.cos(a), sb = Math.sin(b), cb = Math.cos(b); // yaw then pitch about local x
        return ph.addStaticBoxQ(at, { x: s.hx, y: s.hy, z: s.hz }, { x: ca * sb, y: sa * cb, z: -sa * sb, w: ca * cb }, tag);
      });
      else if (q.handles && d > 100) { for (const h of q.handles) ph.removeStatic(h); q.handles = null; }
    }
  }
}
