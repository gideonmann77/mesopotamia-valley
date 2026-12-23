import * as THREE from 'three';
import { Layer, type Game, type MaterialName } from '../core/api';
import type { Part, Shape } from './shape';

/** One thing built: how it looks from near and from far, and how near is near. */
export interface Work { near: Shape; far?: Shape; reach: number }
interface Placed { mesh: THREE.Group; x: number; z: number; r: number; reach: number; on: boolean; slot: number }

const NO_CAST = new Set<MaterialName>(['foliage', 'shadow_door', 'flame', 'reed']);

function geometry(p: Part): THREE.BufferGeometry {
  const g = new THREE.BufferGeometry(), n = p.pos.length / 3;
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(p.pos), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(p.nor), 3));
  g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(p.col), 3));
  g.setIndex(new THREE.BufferAttribute(n > 65535 ? new Uint32Array(p.ix) : new Uint16Array(p.ix), 1));
  return g;
}

/**
 * Near versions are a mesh per material per work. All far versions together are one mesh per
 * material whose index list is rewritten when a work comes near or goes: the skyline of the
 * whole city's walls and temples costs a handful of draws.
 */
export class Works {
  readonly group = new THREE.Group();
  readonly placed: Placed[] = [];
  private far = new Map<MaterialName, { mesh: THREE.Mesh; index: Uint32Array; spans: { slot: number; from: number; to: number }[] }>();
  private farParts = new Map<MaterialName, { part: Part; spans: { slot: number; from: number; to: number }[] }>();
  colliders = 0;

  constructor(private game: Game) { this.group.name = 'monuments'; game.scene.add(this.group); }

  add(w: Work, building?: number): void {
    const { game } = this, g = new THREE.Group(), box = new THREE.Box3();
    g.name = w.near.name; g.visible = false; g.matrixAutoUpdate = false;
    for (const [m, p] of w.near.parts) {
      if (!p.ix.length) continue;
      const mesh = new THREE.Mesh(geometry(p), game.look.material(m)); mesh.matrixAutoUpdate = false; mesh.name = `${w.near.name}:${m}`;
      mesh.geometry.computeBoundingBox(); box.union(mesh.geometry.boundingBox!); mesh.geometry.computeBoundingSphere();
      game.look.shadows(mesh, !NO_CAST.has(m), true); g.add(mesh);
    }
    this.group.add(g);
    const slot = this.placed.length;
    this.placed.push({ mesh: g, x: (box.min.x + box.max.x) / 2, z: (box.min.z + box.max.z) / 2, r: Math.hypot(box.max.x - box.min.x, box.max.z - box.min.z) / 2, reach: w.reach, on: false, slot });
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
  /** Once all works are in: put the far versions together. */
  seal() {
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
      if (on !== p.on) { p.on = on; p.mesh.visible = on; changed = true; }
    }
    if (!changed) return;
    for (const { mesh, index, spans } of this.far.values()) {
      const a = mesh.geometry.index!, out = a.array as Uint32Array; let n = 0;
      for (const s of spans) if (!this.placed[s.slot]!.on) { out.set(index.subarray(s.from, s.to), n); n += s.to - s.from; }
      a.needsUpdate = true; mesh.geometry.setDrawRange(0, n); mesh.visible = n > 0;
    }
  }
}
