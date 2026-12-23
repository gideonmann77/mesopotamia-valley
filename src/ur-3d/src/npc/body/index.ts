import * as THREE from 'three';
import type { Game, Looks, Vec3 } from '../../core/api';
import type { Bodies, BodyHandle } from './api';

/**
 * Stand-in bodies: a tinted capsule with a head. Replaced by the real character system
 * (same exported function, same interfaces).
 */
export async function createBodies(game: Game): Promise<Bodies> {
  const geo = new THREE.CapsuleGeometry(0.22, 1.0, 3, 8).translate(0, 0.72, 0);
  const headGeo = new THREE.SphereGeometry(0.13, 8, 6).translate(0, 1.55, 0);
  let drawn = 0;
  const list = new Set<THREE.Group>();
  return {
    get drawn() { return drawn; },
    create(looks: Looks, _seed: number): BodyHandle {
      const g = new THREE.Group();
      const cloth = new THREE.MeshLambertMaterial({ color: looks.cloth ?? 0xd8cfb8 });
      const skin = new THREE.MeshLambertMaterial({ color: 0x9a6a45 });
      g.add(new THREE.Mesh(geo, cloth), new THREE.Mesh(headGeo, skin));
      const s = (looks.height ?? (looks.age === 'child' ? 1.2 : 1.68)) / 1.68;
      g.scale.setScalar(s);
      game.scene.add(g); list.add(g);
      return {
        setTransform(x, y, z, yaw) { g.position.set(x, y, z); g.rotation.y = yaw; },
        setAnim() { /* capsules do not animate */ },
        setVisible(v) { g.visible = v; },
        setCarry() {},
        head(out: Vec3) { out.x = g.position.x; out.y = g.position.y + 1.7 * s; out.z = g.position.z; return out; },
        dispose() { game.scene.remove(g); list.delete(g); cloth.dispose(); skin.dispose(); },
      };
    },
    update() { drawn = 0; for (const g of list) if (g.visible) drawn++; },
  };
}
