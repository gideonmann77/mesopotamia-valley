import * as THREE from 'three';
import { join, tint } from './gltf';

/** A rope from the origin to (0,0,1), sagging by 1 at the middle; scaled to fit where it is used. */
export function ropeGeometry(): THREE.BufferGeometry {
  const n = 8, pos: number[] = [], nor: number[] = [], idx: number[] = [], r = 0.011;
  for (let i = 0; i <= n; i++) {
    const t = i / n, y = -4 * t * (1 - t);
    // Two crossed ribbons: enough for a thin cord, and it survives any scaling.
    pos.push(-r, y, t, r, y, t, 0, y - r * 2.2, t, 0, y + r * 2.2, t); nor.push(0, 1, 0, 0, 1, 0, 1, 0, 0, 1, 0, 0);
    if (i) for (const o of [0, 2]) { const a = (i - 1) * 4 + o, b = a + 1, c = a + 4, d = a + 5; idx.push(a, b, c, b, d, c, a, c, b, b, c, d); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx);
  return g;
}

/** Yoke, beam and ard with its seed funnel (bible §5 "Transport"), the pair's middle at the origin, nose to -Z. */
export function ploughGeometry(): THREE.BufferGeometry {
  const parts: THREE.BufferGeometry[] = [];
  const bar = (a: [number, number, number], b: [number, number, number], r0: number, r1: number, c: number) => {
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), g = new THREE.CylinderGeometry(r1, r0, d.length(), 7);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
    parts.push(tint(g, c));
  };
  const wood = 0x6f5236, dark = 0x4a3524;
  bar([-1, 1.33, -0.75], [1, 1.33, -0.75], 0.05, 0.05, wood);           // yoke
  for (const x of [-0.9, -0.36, 0.36, 0.9]) bar([x, 1.36, -0.75], [x, 0.95, -0.72], 0.018, 0.018, dark);
  bar([0, 1.28, -0.75], [0, 0.42, 2.7], 0.05, 0.045, wood);             // beam
  bar([0, 0.5, 2.5], [0, -0.12, 2.95], 0.06, 0.03, dark);               // share
  bar([-0.02, 0.3, 2.75], [-0.18, 1.0, 3.25], 0.03, 0.025, wood);       // handles
  bar([0.02, 0.3, 2.75], [0.18, 1.0, 3.25], 0.03, 0.025, wood);
  bar([0, 0.15, 2.85], [0, 0.95, 2.95], 0.022, 0.03, dark);             // seed tube
  const cup = new THREE.CylinderGeometry(0.11, 0.03, 0.16, 9, 1, true).translate(0, 1.0, 2.96);
  parts.push(tint(cup, 0x8a6a45));
  return join(parts);
}

/** A hitching post, knee-worn, with a cord about its head; foot at the origin. */
export function postGeometry(): THREE.BufferGeometry {
  const post = tint(new THREE.CylinderGeometry(0.045, 0.06, 1.05, 8, 3).translate(0, 0.5, 0), (_x, y) => new THREE.Color(0x6f5236).multiplyScalar(0.7 + 0.35 * y));
  const cord = tint(new THREE.TorusGeometry(0.055, 0.012, 5, 10).rotateX(Math.PI / 2).translate(0, 0.86, 0), 0x9a8258);
  return join([post, cord]);
}
