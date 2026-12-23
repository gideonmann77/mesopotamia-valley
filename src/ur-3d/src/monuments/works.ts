import * as THREE from 'three';
import { Layer, type Game, type MaterialName } from '../core/api';
import type { Part, Shape } from './shape';

/** One thing built: how it looks from near and from far, and how near is near. */
export interface Work { near: Shape; far?: Shape; reach: number }
interface Placed { /** What throws its shadow (see `seal`). */ mesh: THREE.Group; pieces: { batch: THREE.BatchedMesh; inst: number }[]; x: number; z: number; r: number; reach: number; on: boolean; slot: number }

const NO_CAST = new Set<MaterialName>(['foliage', 'shadow_door', 'flame', 'reed']);

/** Normals in bytes, and colours too unless some are brighter than white: a third less to keep and to send. */
function geometry(p: Part, bright = p.col.some((v) => v > 1)): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), n = p.pos.length / 3, nor = new Int8Array(n * 4);
  for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) nor[i * 4 + k] = Math.round(p.nor[i * 3 + k]! * 127);
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true));
  if (bright) g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.col), 3));
  else { const col = new Uint8Array(n * 4).fill(255); for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) col[i * 4 + k] = Math.round(p.col[i * 3 + k]! * 255); g.setAttribute('color', new THREE.BufferAttribute(col, 4, true)); }
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(p.ix) : new Uint16Array(p.ix), 1));
  return g;
}

/**
 * Near versions are pieces of one batch per material, each culled on its own, so however many works
 * are near they cost a draw per material. All far versions together are one mesh per material whose
 * index list is rewritten when a work comes near or goes: the skyline of the whole city's walls and
 * temples costs a handful of draws.
 */
export class Works {
  readonly group = new THREE.Group();
  readonly placed: Placed[] = [];
  private far = new Map<MaterialName, { mesh: THREE.Mesh; index: Uint32Array; spans: { slot: number; from: number; to: number }[] }>();
  private farParts = new Map<MaterialName, { part: Part; spans: { slot: number; from: number; to: number }[] }>();
  private nearParts = new Map<MaterialName, { part: Part; placed: Placed }[]>();
  colliders = 0; nearTriangles = 0;

  constructor(private game: Game) { this.group.name = 'monuments'; game.scene.add(this.group); }

  add(w: Work, building?: number): void {
    const g = new THREE.Group(), slot = this.placed.length; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity;
    g.name = w.near.name; g.visible = false; g.matrixAutoUpdate = false; this.group.add(g);
    const placed: Placed = { mesh: g, pieces: [], x: 0, z: 0, r: 0, reach: w.reach, on: false, slot };
    for (const [m, p] of w.near.parts) {
      if (!p.ix.length) continue;
      for (let i = 0; i < p.pos.length; i += 3) { const x = p.pos[i]!, z = p.pos[i + 2]!; if (x < x0) x0 = x; if (x > x1) x1 = x; if (z < z0) z0 = z; if (z > z1) z1 = z; }
      let l = this.nearParts.get(m); if (!l) this.nearParts.set(m, (l = [])); l.push({ part: p, placed }); this.nearTriangles += p.ix.length / 3;
    }
    placed.x = (x0 + x1) / 2; placed.z = (z0 + z1) / 2; placed.r = Math.hypot(x1 - x0, z1 - z0) / 2;
    this.placed.push(placed);
    if (w.far) for (const [m, p] of w.far.parts) {
      let f = this.farParts.get(m); if (!f) this.farParts.set(m, (f = { part: { pos: [], nor: [], col: [], ix: [] }, spans: [] }));
      const o = f.part.pos.length / 3, from = f.part.ix.length;
      for (const k of ['pos', 'nor', 'col'] as const) for (const v of p[k]) f.part[k].push(v);
      for (const i of p.ix) f.part.ix.push(i + o);
      f.spans.push({ slot, from, to: f.part.ix.length });
    }
    this.solids(w.near, building);
  }
  /** A shape on its own, shown and hidden by whoever asked for it. */
  loose(s: Shape): THREE.Group {
    const g = new THREE.Group(); g.name = s.name;
    for (const [m, p] of s.parts) { const mesh = new THREE.Mesh(geometry(p), this.game.look.material(m)); mesh.matrixAutoUpdate = false; this.game.look.shadows(mesh, true, true); g.add(mesh); }
    return g;
  }
  farTriangles = 0;
  solids(s: Shape, building?: number): number[] {
    const ph = this.game.physics, out: number[] = [];
    for (const q of s.solids) {
      const tag = { layer: q.layer ?? Layer.World, surface: q.surface, part: q.part, ...(building === undefined ? {} : { building }) };
      out.push(q.kind === 'box' ? ph.addStaticBox(q.c, q.h, q.rot, tag) : q.kind === 'mesh' ? ph.addStaticTrimesh(new Float32Array(q.v), new Uint32Array(q.i), tag) : ph.addStaticCylinder(q.c, q.half, q.r, tag));
      this.colliders++;
    }
    return out;
  }
  /**
   * Once all works are in: put the near versions into their batches and the far ones together.
   * A batch throws no shadow: render sorts batches into the nearer shadow maps only, and a temple
   * belongs in the widest. So beside each piece stands a plain mesh the camera does not see (off
   * layer 0), without vertices of its own: it draws the piece's stretch of the batch's buffers.
   */
  seal() {
    const { look } = this.game;
    for (const [m, list] of this.nearParts) {
      const nv = list.reduce((a, q) => a + q.part.pos.length / 3, 0), ni = list.reduce((a, q) => a + q.part.ix.length, 0), bright = list.some((q) => q.part.col.some((v) => v > 1));
      const batch = new THREE.BatchedMesh(list.length, nv, ni, look.material(m)); batch.name = `monuments near:${m}`; batch.frustumCulled = false; batch.matrixAutoUpdate = false;
      look.shadows(batch, false, true); this.group.add(batch);
      for (const { part, placed } of list) {
        const g = geometry(part, bright); g.computeBoundingSphere();
        const id = batch.addGeometry(g), inst = batch.addInstance(id); batch.setVisibleAt(inst, false); placed.pieces.push({ batch, inst });
        if (NO_CAST.has(m)) continue;
        const r = batch.getGeometryRangeAt(id)!, c = new THREE.BufferGeometry(); c.setAttribute('position', batch.geometry.getAttribute('position')); c.setIndex(batch.geometry.getIndex()); c.setDrawRange(r.start, r.count); c.boundingSphere = g.boundingSphere;
        const caster = new THREE.Mesh(c, batch.material); caster.name = `${placed.mesh.name}:${m}`; caster.matrixAutoUpdate = false; caster.raycast = () => {};
        look.shadows(caster, true, false); caster.layers.disable(0); placed.mesh.add(caster);
      }
    }
    this.nearParts.clear();
    for (const [m, f] of this.farParts) {
      const g = geometry(f.part), index = new Uint32Array(f.part.ix); g.setIndex(new THREE.BufferAttribute(index.slice(), 1));
      const mesh = new THREE.Mesh(g, this.game.look.material(m)); mesh.name = `monuments far:${m}`; mesh.matrixAutoUpdate = false; g.computeBoundingSphere();
      this.game.look.shadows(mesh, true, true); this.group.add(mesh);
      this.far.set(m, { mesh, index, spans: f.spans }); this.farTriangles += index.length / 3;
    }
    this.farParts.clear();
  }
  /** Near things in full, the rest in outline. */
  update(x: number, z: number, scale = 1, force = false) {
    let changed = force;
    for (const p of this.placed) {
      const d = Math.hypot(p.x - x, p.z - z) - p.r, on = d < p.reach * scale + (p.on ? 14 : 0);
      if (on !== p.on) { p.on = on; p.mesh.visible = on; for (const q of p.pieces) q.batch.setVisibleAt(q.inst, on); changed = true; }
    }
    if (!changed) return;
    for (const { mesh, index, spans } of this.far.values()) {
      const a = mesh.geometry.index!, out = a.array as Uint32Array; let n = 0;
      for (const s of spans) if (!this.placed[s.slot]!.on) { out.set(index.subarray(s.from, s.to), n); n += s.to - s.from; }
      a.needsUpdate = true; mesh.geometry.setDrawRange(0, n); mesh.visible = n > 0;
    }
  }
}
