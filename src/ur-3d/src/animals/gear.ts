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

/** The loads of a donkey train (bible §5 "Transport": about 75 kg), slung either side. */
export function trainLoad(what: 'jars' | 'reeds' | 'bricks' | 'sacks'): Extra[] {
  const out: THREE.BufferGeometry[] = [];
  const cords = (r: number, zs: number[]) => { for (const z of zs) out.push(tint(new THREE.TorusGeometry(r, 0.013, 5, 16, Math.PI).scale(1, 1.05, 1).translate(0, MID + 0.02, SEAT_Z + z), 0x5b4630)); };
  for (const m of [-1, 1]) {
    if (what === 'jars') for (const z of [-0.2, 0.22]) {
      const pts = [[0, 0], [0.06, 0.02], [0.135, 0.16], [0.15, 0.28], [0.11, 0.4], [0.055, 0.45], [0.07, 0.5], [0.05, 0.5]].map(([x, y]) => new THREE.Vector2(x, y));
      out.push(tint(new THREE.LatheGeometry(pts, 12).rotateZ(-m * 0.12).translate(m * 0.35, 0.6, SEAT_Z + z), (_x, y) => new THREE.Color(y > 1.02 ? 0x2a211a : 0xb98a5c).multiplyScalar(0.85 + 0.25 * (y - 0.6))));
    } else if (what === 'reeds') for (let k = 0; k < 4; k++) {
      const a = k * 1.6, r = 0.085;
      out.push(tint(new THREE.CylinderGeometry(r, r * 0.85, 1.7, 8, 3).rotateX(Math.PI / 2).rotateY(m * 0.05).translate(m * (0.33 + 0.09 * Math.cos(a)), 0.86 + 0.11 * Math.sin(a), SEAT_Z + (k % 2) * 0.12), (x, y, z) => new THREE.Color(0xb9a45e).multiplyScalar(0.72 + 0.3 * Math.abs(Math.sin(x * 90 + y * 70)) + 0.06 * Math.sin(z * 9))));
    } else if (what === 'bricks') {
      const net = new THREE.BoxGeometry(0.27, 0.05, 0.66).translate(m * 0.37, 0.6, SEAT_Z); out.push(tint(net, 0x6f5236));
      for (let k = 0; k < 8; k++) out.push(tint(new THREE.BoxGeometry(0.24, 0.075, 0.285).rotateY(((k * 7) % 5) * 0.02 - 0.04).translate(m * 0.37, 0.665 + (k >> 1) * 0.082, SEAT_Z + (k % 2 ? 0.155 : -0.155)), [0xa4643f, 0x9a5a3a, 0xb0724a][k % 3]!));
    } else {
      out.push(tint(new THREE.SphereGeometry(0.2, 12, 9).scale(0.82, 1.25, 1.75).translate(m * 0.34, 0.86, SEAT_Z), (_x, y, z) => new THREE.Color(0xb9a27c).multiplyScalar(0.82 + 0.2 * Math.sin(y * 60) * Math.sin(z * 60) * 0.4 + 0.15 * (y - 0.6))));
    }
  }
  cords(what === 'reeds' ? 0.3 : 0.27, what === 'reeds' ? [-0.4, 0.45] : [-0.22, 0.22]);
  return out.map((geometry) => ({ geometry, bone: 'Torso' }));
}
