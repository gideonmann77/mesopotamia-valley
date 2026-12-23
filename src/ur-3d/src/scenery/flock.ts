import * as THREE from 'three';
import type { Game, MaterialName } from '../core/api';

/**
 * Plants by the ten thousand. The ground is cut into blocks, and blocks near the eye into
 * cells; each piece is drawn at the level its distance asks for. A level is one draw call per
 * part, refilled from ready-made matrices when the eye has moved or turned. Pieces are sown the
 * first time they are needed and always come out the same.
 */
export class Sow {
  readonly m: number[] = []; readonly c: number[] = [];
  /** Upright thing at a point, turned by `yaw`, leaning `lx`, `lz` metres per metre of height. */
  add(x: number, y: number, z: number, yaw: number, sx: number, sy: number, sz: number, r = 1, g = r, b = r, lx = 0, lz = 0) {
    const c = Math.cos(yaw), s = Math.sin(yaw);
    this.m.push(c * sx, 0, -s * sx, 0, lx * sy, sy, lz * sy, 0, s * sz, 0, c * sz, 0, x, y, z, 1); this.c.push(r, g, b);
  }
}
export interface Part { geo: THREE.BufferGeometry; mat: MaterialName; cast?: boolean }
export interface Level {
  /** Drawn out to this distance (metres). */
  to: number;
  parts: Part[];
  sow(x0: number, z0: number, size: number, out: Sow): void;
  /** Thin out toward the far edge rather than stop. Needs the sowing to be in no order. */
  fade?: boolean;
  /** Past this distance ever fewer are drawn (they hide one another). Needs the same. */
  thin?: number;
}
export interface FlockDef { name: string; cell: number; /** Cells along a block. */ block: number; levels: Level[] ; /** Levels drawn for whole blocks beyond the cells' reach, nearest first. */ far?: Level[]; /** No `far`, but another flock takes over beyond the reach, block by block: end with the block. */ whole?: boolean; /** Highest thing, for culling. */ tall: number }

interface Bag { n: number; m: Float32Array; c: Float32Array; used: number; y: number }
interface Draw { meshes: THREE.InstancedMesh[]; m: THREE.InstancedBufferAttribute; c: THREE.InstancedBufferAttribute; cap: number; n: number }

const sphere = new THREE.Sphere();
export interface View { x: number; y: number; z: number; frustum: THREE.Frustum; quality: number; budget: number; stamp: number }

export class Flock {
  readonly group = new THREE.Group();
  private bags = new Map<number, Bag>(); private draws: Draw[] = [];
  /** Some piece in view was not sown yet: come again next frame. */
  hungry = false;
  constructor(private game: Game, readonly def: FlockDef, private ground: (x: number, z: number) => number) {
    this.group.name = 'scenery:' + def.name;
    for (const l of this.levels()) this.draws.push(this.makeDraw(l, 64));
  }
  private levels() { return [...this.def.levels, ...(this.def.far ?? [])]; }
  private makeDraw(l: Level, cap: number): Draw {
    const m = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute, c = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute;
    const meshes = l.parts.map((p) => {
      const mesh = new THREE.InstancedMesh(p.geo, this.game.look.material(p.mat), 0);
      mesh.instanceMatrix = m; mesh.instanceColor = c; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.visible = false; mesh.name = `${this.def.name}:${p.mat}`;
      this.game.look.shadows(mesh, !!p.cast, true);
      this.group.add(mesh); return mesh;
    });
    return { meshes, m, c, cap, n: 0 };
  }
  private grow(d: Draw, need: number) {
    let cap = d.cap; while (cap < need) cap *= 2;
    const old = d.m.array as Float32Array, oldC = d.c.array as Float32Array;
    d.m = new THREE.InstancedBufferAttribute(new Float32Array(cap * 16), 16).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; (d.m.array as Float32Array).set(old);
    d.c = new THREE.InstancedBufferAttribute(new Float32Array(cap * 3), 3).setUsage(THREE.DynamicDrawUsage) as THREE.InstancedBufferAttribute; (d.c.array as Float32Array).set(oldC);
    d.cap = cap; for (const m of d.meshes) { m.dispose(); m.instanceMatrix = d.m; m.instanceColor = d.c; }
  }

  private bag(li: number, l: Level, ix: number, iz: number, size: number, v: View): Bag | null {
    const k = ((ix + 2048) * 4096 + (iz + 2048)) * 8 + li, b = this.bags.get(k);
    if (b) { b.used = v.stamp; return b; }
    if (v.budget <= 0) { this.hungry = true; return null; }
    const s = new Sow(); l.sow(ix * size, iz * size, size, s);
    const n = s.c.length / 3, bag = { n, m: new Float32Array(s.m), c: new Float32Array(s.c), used: v.stamp, y: this.ground((ix + 0.5) * size, (iz + 0.5) * size) };
    this.bags.set(k, bag); v.budget -= 1 + n * 0.02; return bag;
  }
  private put(li: number, l: Level, ix: number, iz: number, size: number, d: number, reach: number, v: View) {
    const b = this.bag(li, l, ix, iz, size, v); if (!b || !b.n) return;
    if (d > (l.parts[0]!.cast ? 42 : size)) { sphere.center.set((ix + 0.5) * size, b.y + this.def.tall / 2, (iz + 0.5) * size); sphere.radius = size * 0.71 + this.def.tall / 2 + 2; if (!v.frustum.intersectsSphere(sphere)) return; }
    let n = b.n; if (l.fade) n = Math.ceil(n * v.quality * Math.min(1, Math.max(0.12, (reach - d) / (reach * 0.55))));
    if (l.thin && d > l.thin) n = Math.ceil(n * Math.max(0.3, (l.thin / d) * (0.4 + 0.6 * v.quality)));
    const w = this.draws[li]!; if (w.n + n > w.cap) this.grow(w, w.n + n);
    if (n === b.n) { (w.m.array as Float32Array).set(b.m, w.n * 16); (w.c.array as Float32Array).set(b.c, w.n * 3); }
    else { const M = w.m.array as Float32Array, C = w.c.array as Float32Array, o = w.n * 16, oc = w.n * 3; for (let i = 0; i < n * 16; i++) M[o + i] = b.m[i]!; for (let i = 0; i < n * 3; i++) C[oc + i] = b.c[i]!; }
    w.n += n;
  }

  refresh(v: View, scale: number) {
    this.hungry = false;
    const { cell, block, levels, far = [], whole } = this.def, B = cell * block, last = levels.length - 1, reach = levels[last]!.to * scale;
    // The last of all reaches out to the horizon on every machine, or nearly.
    const ends = far.map((l, i) => l.to * (i === far.length - 1 ? 0.35 + 0.65 * scale : scale)), max = ends[ends.length - 1] ?? reach;
    for (const d of this.draws) d.n = 0;
    for (let bx = Math.floor((v.x - max) / B); bx <= Math.floor((v.x + max) / B); bx++) for (let bz = Math.floor((v.z - max) / B); bz <= Math.floor((v.z + max) / B); bz++) {
      const cx = (bx + 0.5) * B, cz = (bz + 0.5) * B, D = Math.hypot(cx - v.x, cz - v.z);
      if (D > max + B * 0.71) continue;
      if (D > reach && (whole || far.length)) { if (whole) continue; let k = 0; while (k < far.length - 1 && D > ends[k]!) k++; this.put(last + 1 + k, far[k]!, bx, bz, B, D, max, v); continue; }
      for (let i = 0; i < block; i++) for (let j = 0; j < block; j++) {
        const ix = bx * block + i, iz = bz * block + j, d = Math.hypot((ix + 0.5) * cell - v.x, (iz + 0.5) * cell - v.z);
        let li = 0; while (li < last && d > levels[li]!.to * scale) li++;
        if (!far.length && !whole && d > reach) continue;
        this.put(li, levels[li]!, ix, iz, cell, d, reach, v);
      }
    }
    for (const d of this.draws) {
      for (const m of d.meshes) { m.count = d.n; m.visible = d.n > 0; }
      if (d.n) { d.m.clearUpdateRanges(); d.m.addUpdateRange(0, d.n * 16); d.m.needsUpdate = true; d.c.clearUpdateRanges(); d.c.addUpdateRange(0, d.n * 3); d.c.needsUpdate = true; }
    }
    if (this.bags.size > 1600) for (const [k, b] of this.bags) if (b.used < v.stamp - 60) this.bags.delete(k);
  }
  get drawn() { return this.draws.map((d) => d.n); }
}
