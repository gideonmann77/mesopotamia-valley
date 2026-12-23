import * as THREE from 'three';
import type { LookApi, MaterialName } from '../core/api';
import { geometryOf, type Buf, type Layer3 } from './mesh';

/**
 * What the houses are drawn from: one BatchedMesh per material holds that layer of every part of the
 * city now built, each part a piece culled on its own, so all the houses together cost a draw per
 * material however many pieces are in view. Timber laid along x or z is the same batch, turned.
 *
 * A batch throws no shadow itself: render sorts batches into the nearer shadow maps only, and walls
 * belong in the widest too. What throws one is a plain mesh that the camera does not see (off layer
 * 0): a `Caster` has an index of its own but borrows the vertices of its batch.
 */
export interface Piece { layer: Layer; geom: number; inst: number; tris: number; /** Laid timber. */ turned: boolean }
export interface Caster { mesh: THREE.Mesh; layer: Layer; pieces: Piece[] }
interface Layer { material: MaterialName; mesh: THREE.BatchedMesh; free: number[]; verts: number; index: number }

const TURN = new THREE.Matrix4();

export class Pool {
  readonly group = new THREE.Group();
  private layers = new Map<MaterialName, Layer>();
  private casters = new Set<Caster>();
  constructor(private look: Pick<LookApi, 'material' | 'shadows'>, private name: string, private receive: (m: MaterialName) => boolean) { this.group.name = name; }

  private open(m: MaterialName, verts: number, index: number): Layer {
    const pieces = 48, mesh = new THREE.BatchedMesh(pieces, verts, index, this.look.material(m));
    mesh.name = `${this.name} ${m}`; mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.raycast = () => {};
    this.look.shadows(mesh, false, this.receive(m)); this.group.add(mesh);
    const l: Layer = { material: m, mesh, free: [], verts, index }; this.layers.set(m, l);
    return l;
  }

  add(name: Layer3, b: Buf): Piece {
    const { geometry: g, turn, material } = geometryOf(name, b), nv = b.nv, ni = b.ni;
    const l = this.layers.get(material) ?? this.open(material, nv * 8, ni * 8), { mesh } = l;
    if (mesh.instanceCount >= mesh.maxInstanceCount) mesh.setInstanceCount(mesh.maxInstanceCount * 2);
    const geom = this.place(l, g, nv, ni), inst = mesh.addInstance(geom);
    if (turn) mesh.setMatrixAt(inst, TURN.makeRotationFromQuaternion(turn));
    return { layer: l, geom, inst, tris: ni / 3, turned: !!turn };
  }

  /** Into room given up by an earlier piece if it fits without much waste, else at the end, else in a larger batch. */
  private place(l: Layer, g: THREE.BufferGeometry, nv: number, ni: number): number {
    const { mesh, free } = l; let best = -1, spare = Infinity;
    for (let i = 0; i < free.length; i++) {
      const r = mesh.getGeometryRangeAt(free[i]!)!, over = r.reservedVertexCount - nv;
      if (over >= 0 && r.reservedIndexCount >= ni && over < spare) { best = i; spare = over; }
    }
    const end = mesh.unusedVertexCount >= nv && mesh.unusedIndexCount >= ni;
    if (best >= 0 && (spare < nv * 0.7 || !end)) { const id = free.splice(best, 1)[0]!; mesh.setGeometryAt(id, g); return id; }
    if (!end) {
      l.verts = Math.ceil(l.verts * 1.5 + nv); l.index = Math.ceil(l.index * 1.5 + ni); mesh.setGeometrySize(l.verts, l.index);
      this.link(l);
    }
    return mesh.addGeometry(g);
  }

  /** Shadows for some pieces, one mesh for each material that `throws`. Laid timber throws none. */
  cast(pieces: readonly Piece[], throws: (m: MaterialName) => boolean): Caster[] {
    const by = new Map<Layer, Piece[]>(), out: Caster[] = [], ball = new THREE.Sphere();
    for (const p of pieces) if (!p.turned && throws(p.layer.material)) { const l = by.get(p.layer); if (l) l.push(p); else by.set(p.layer, [p]); }
    for (const [layer, list] of by) {
      const n = list.reduce((a, p) => a + p.tris * 3, 0), batch = layer.mesh, wide = batch.geometry.getIndex()!.array instanceof Uint32Array;
      const g = new THREE.BufferGeometry().setAttribute('position', batch.geometry.getAttribute('position')); g.setIndex(new THREE.BufferAttribute(wide ? new Uint32Array(n) : new Uint16Array(n), 1));
      g.boundingSphere = new THREE.Sphere().makeEmpty(); for (const p of list) g.boundingSphere.union(batch.getBoundingSphereAt(p.geom, ball)!);
      const mesh = new THREE.Mesh(g, batch.material), c = { mesh, layer, pieces: list }; mesh.name = batch.name; mesh.matrixAutoUpdate = false; mesh.raycast = () => {};
      this.fill(c); this.look.shadows(mesh, true, false); mesh.layers.disable(0);
      this.group.add(mesh); this.casters.add(c); out.push(c);
    }
    return out;
  }
  /** Write a caster's index anew: all its pieces, or those that pass. */
  fill(c: Caster, when: (p: Piece) => boolean = () => true) {
    const { mesh } = c, ix = mesh.geometry.getIndex()!, a = ix.array as Uint32Array, batch = c.layer.mesh, from = batch.geometry.getIndex()!.array as Uint32Array; let n = 0;
    for (const p of c.pieces) if (when(p)) { const r = batch.getGeometryRangeAt(p.geom)!; a.set(from.subarray(r.start, r.start + r.count), n); n += r.count; }
    ix.needsUpdate = true; mesh.geometry.setDrawRange(0, n); mesh.visible = n > 0;
  }
  uncast(c: Caster) { this.casters.delete(c); c.mesh.geometry.deleteAttribute('position'); c.mesh.geometry.dispose(); c.mesh.removeFromParent(); }
  /** A batch that grew has new buffers, and may have come to need wider numbers. */
  private link(l: Layer) {
    const g = l.mesh.geometry, wide = g.getIndex()!.array instanceof Uint32Array;
    for (const c of this.casters) if (c.layer === l) {
      const own = c.mesh.geometry; own.setAttribute('position', g.getAttribute('position'));
      if (wide && !(own.getIndex()!.array instanceof Uint32Array)) { const old = own.getIndex()!; own.setIndex(new THREE.BufferAttribute(new Uint32Array(old.array), 1)); }
    }
  }

  /** Nothing more to come: keep no more room than is used. */
  trim() { for (const l of this.layers.values()) { const v = l.verts - l.mesh.unusedVertexCount, i = l.index - l.mesh.unusedIndexCount; l.verts = v; l.index = i; l.mesh.setGeometrySize(v, i); this.link(l); } }

  show(p: Piece, on: boolean) { p.layer.mesh.setVisibleAt(p.inst, on); }
  remove(p: Piece) { p.layer.mesh.deleteInstance(p.inst); p.layer.free.push(p.geom); }
  get batches() { return [...this.layers.values()].map((l) => l.mesh); }
}
