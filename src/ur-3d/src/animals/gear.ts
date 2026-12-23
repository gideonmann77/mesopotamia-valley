import * as THREE from 'three';
import type { Extra } from './gltf';
import { tint } from './gltf';

/** The donkey's gear, fitted to the baked model (nose to -Z, 1.5 m to the ear tips). */
export const BACK_Y = 1.08;
/** Middle of the barrel, and its half width and height, measured from the model. */
const MID = 0.82, RX = 0.212, RY = 0.268, SEAT_Z = 0.16;

/** A saddle-cloth: a woven strip bent over the back, with stripes and a girth cord. */
export function blanket(): Extra[] {
  const nx = 16, nz = 26, w = 0.6;
  const g = new THREE.PlaneGeometry(1, 1, nx, nz), p = g.attributes.position!;
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i) * 2, v = p.getY(i); // u across -1..1, v along -0.5..0.5
    const a = u * 1.75, rx = RX, ry = RY;
    p.setXYZ(i, Math.sin(a) * rx * (1 + 0.05 * Math.abs(u)), MID + Math.cos(a) * ry + 0.012 + Math.sin(v * 22) * 0.002, v * w + SEAT_Z);
  }
  g.computeVertexNormals();
  // PlaneGeometry is one-sided; give it an underside.
  const back = g.clone(); const idx = back.index!;
  for (let i = 0; i < idx.count; i += 3) { const a = idx.getX(i); idx.setX(i, idx.getX(i + 1)); idx.setX(i + 1, a); }
  back.computeVertexNormals();
  const paint = (_x: number, y: number, z: number) => {
    const band = Math.abs(((z + 5) * 9) % 1 - 0.5);
    const c = new THREE.Color(band < 0.12 ? 0x7c2f22 : band < 0.2 ? 0x2f2a26 : 0xb9a27c);
    return c.multiplyScalar(0.8 + 0.3 * Math.max(0, y - 0.6));
  };
  tint(g, paint); tint(back, 0x8a7657);
  const girth = new THREE.TorusGeometry(RX + 0.012, 0.011, 5, 20).scale(1, 1.24, 1).translate(0, MID, SEAT_Z);
  tint(girth, 0x5b4630);
  return [g, back, girth].map((geometry) => ({ geometry, bone: 'Torso' }));
}

/** Two pannier baskets and a cord across the back. */
export function packs(): Extra[] {
  const out: THREE.BufferGeometry[] = [];
  for (const m of [-1, 1]) {
    const pts = [[0.09, 0], [0.135, 0.04], [0.16, 0.2], [0.165, 0.36], [0.15, 0.38], [0.14, 0.33], [0, 0.32]].map(([x, y]) => new THREE.Vector2(x, y));
    const b = new THREE.LatheGeometry(pts, 12).scale(0.85, 1, 1.25).translate(m * 0.36, 0.62, SEAT_Z);
    tint(b, (x, y, z) => {
      const weave = Math.sin(y * 170) * Math.sin(Math.atan2(z - SEAT_Z, x - m * 0.36) * 14);
      return new THREE.Color(y > 0.93 && Math.hypot(x - m * 0.36, z - SEAT_Z) < 0.13 ? 0xc9a861 : 0xa8864f).multiplyScalar(0.85 + 0.2 * weave);
    });
    out.push(b);
  }
  const strap = new THREE.TorusGeometry(0.24, 0.014, 5, 14, Math.PI).scale(1.05, 1.18, 1).translate(0, MID + 0.02, SEAT_Z);
  tint(strap, 0x5b4630); out.push(strap);
  return out.map((geometry) => ({ geometry, bone: 'Torso' }));
}
