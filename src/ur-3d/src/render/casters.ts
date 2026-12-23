import * as THREE from 'three';

/**
 * Which shadow map a thing is drawn into. The near map takes everything; the middle one what is
 * bigger than a man's head; the far one only what shapes a quarter: walls, roofs, trees. three
 * draws into a shadow map only what shares a layer with that map's camera, so this is settled once
 * per object with two layer bits and costs nothing per frame.
 */
export const NEAR_LAYER = 28, MID_LAYER = 29, FAR_LAYER = 30;
const BIG = new Set(['plaster', 'plaster_white', 'mudbrick', 'bakedbrick', 'roof', 'rubble', 'stone', 'palm_leaf', 'palm_trunk', 'foliage', 'reed']);
export type Reach = 0 | 1 | 2;

/** 0 near map only, 1 near and middle, 2 all three. `radius` is of the thing (one instance of it), in metres. */
export function reachOf(radius: number, material: string, kind: 'mesh' | 'instanced' | 'batched' | 'skinned'): Reach {
  if (kind === 'skinned' || kind === 'batched') return 1; // people, beasts, furniture: many sizes in one, none of them big
  if (radius < 0.45) return 0;
  return BIG.has(material) && radius >= (kind === 'instanced' ? 1.6 : 4) ? 2 : 1;
}

const m4 = new THREE.Matrix4(), v = new THREE.Vector3();
const nameOf = (m: THREE.Material | THREE.Material[]) => (Array.isArray(m) ? m[0]?.name ?? '' : m.name).replace('ur:', '');

export class Casters {
  private known = new WeakMap<THREE.Object3D, { reach: Reach; r: number }>();
  /** Meshes of a few instances that opt out of culling (boats, tackle): drawn only into maps they can reach. */
  private loose = new Set<THREE.InstancedMesh>();

  /** Settle the layers of one mesh. */
  sort(o: THREE.Mesh) {
    if (this.known.has(o)) return;
    const g = o.geometry; if (!g?.attributes?.position) return;
    const inst = o as unknown as THREE.InstancedMesh, kind = inst.isInstancedMesh ? 'instanced' : (o as any).isBatchedMesh ? 'batched' : (o as any).isSkinnedMesh ? 'skinned' : 'mesh';
    let r = 1;
    if (kind === 'mesh' || kind === 'instanced') { if (!g.boundingSphere) g.computeBoundingSphere(); r = g.boundingSphere!.radius; if (kind === 'mesh') r *= o.matrixWorld.getMaxScaleOnAxis() || 1; }
    const reach = reachOf(r, nameOf(o.material), kind);
    this.known.set(o, { reach, r }); o.layers.enable(NEAR_LAYER); this.set(o, true, reach);
    if (kind === 'instanced' && !o.frustumCulled && inst.instanceMatrix.count <= 600) this.loose.add(inst);
  }
  private set(o: THREE.Object3D, mid: boolean, reach: Reach) {
    if (mid && reach >= 1) o.layers.enable(MID_LAYER); else o.layers.disable(MID_LAYER);
    if (mid && reach >= 2) o.layers.enable(FAR_LAYER); else o.layers.disable(FAR_LAYER);
  }

  /** Now and then: casters nobody registered, and instances that have come near or gone. */
  scan(scene: THREE.Scene, eye: THREE.Vector3, nearReach: number) {
    scene.traverseVisible((o) => { if (o.castShadow && (o as THREE.Mesh).isMesh && !this.known.has(o)) this.sort(o as THREE.Mesh); });
    for (const o of this.loose) {
      let top: THREE.Object3D = o; while (top.parent) top = top.parent;
      if (top !== scene) { this.loose.delete(o); this.known.delete(o); continue; }
      const k = this.known.get(o)!; let best = Infinity;
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, m4); v.setFromMatrixPosition(m4).applyMatrix4(o.matrixWorld); best = Math.min(best, v.distanceTo(eye) - k.r); }
      if (best < nearReach) o.layers.enable(NEAR_LAYER); else o.layers.disable(NEAR_LAYER);
      this.set(o, best < 130, k.reach);
    }
  }
}
