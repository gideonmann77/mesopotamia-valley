import * as THREE from 'three';
import type { Geo } from './geom';

/**
 * Every prop, shard and stall in the city, drawn in one call per material: a BatchedMesh
 * holds all the shapes made of (say) pottery, and each visible thing is a slot in it with
 * its own matrix and colour. Slots are recycled; matrices are written only on change.
 */
export interface GeomRef { batch: number; geom: number }
export interface Slot { batch: number; id: number }

export class BatchPool {
  readonly meshes: THREE.BatchedMesh[] = [];
  private names: string[] = [];
  private queued: { batch: number; geo: Geo; ref: GeomRef }[] = [];
  /** Slots in use, per batch. */
  readonly used: number[] = [];

  constructor(private material: (name: string) => THREE.Material, private startSlots = 256) {}

  /** Declare a shape before `build`. */
  shape(material: string, geo: Geo): GeomRef {
    let batch = this.names.indexOf(material);
    if (batch < 0) { batch = this.names.length; this.names.push(material); }
    const ref = { batch, geom: -1 };
    this.queued.push({ batch, geo, ref });
    return ref;
  }

  build(): THREE.BatchedMesh[] {
    this.names.forEach((name, b) => {
      const mine = this.queued.filter((q) => q.batch === b);
      let v = 0, i = 0;
      for (const q of mine) { v += q.geo.getAttribute('position').count; i += q.geo.index!.count; }
      const mesh = new THREE.BatchedMesh(this.startSlots, v, i, this.material(name));
      mesh.name = `props:${name}`;
      mesh.frustumCulled = false;            // each slot is culled on its own
      mesh.perObjectFrustumCulled = true;
      mesh.sortObjects = false;
      for (const q of mine) { q.ref.geom = mesh.addGeometry(q.geo); q.geo.dispose(); }
      this.meshes.push(mesh);
      this.used.push(0);
    });
    this.queued = [];
    return this.meshes;
  }

  add(ref: GeomRef, m: THREE.Matrix4, color: THREE.Color): Slot {
    const mesh = this.meshes[ref.batch]!;
    if (this.used[ref.batch]! >= mesh.maxInstanceCount) mesh.setInstanceCount(mesh.maxInstanceCount * 2);
    const id = mesh.addInstance(ref.geom);
    mesh.setMatrixAt(id, m);
    mesh.setColorAt(id, color);
    this.used[ref.batch]!++;
    return { batch: ref.batch, id };
  }
  move(s: Slot, m: THREE.Matrix4) { this.meshes[s.batch]!.setMatrixAt(s.id, m); }
  swap(s: Slot, ref: GeomRef) { this.meshes[s.batch]!.setGeometryIdAt(s.id, ref.geom); }
  remove(s: Slot) { this.meshes[s.batch]!.deleteInstance(s.id); this.used[s.batch]!--; }
}
