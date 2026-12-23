import { describe, expect, it } from 'vitest';
import * as THREE from 'three';
import type { PropKind } from '../src/core/api';
import { Arms, gripOf, type ArmsView } from '../src/player/arms';

/** The arms in the player's view: near things must not be cut open by the near plane. */
const NEAR = 0.08, FOV = 78, ASPECT = 21 / 9;
const rest: ArmsView = { pose: 'rest', stride: 0, speed: 0, strike: 9, shove: 9, thrown: 9, left: false, charge: 0, held: null };
function made() { const cam = new THREE.PerspectiveCamera(FOV, ASPECT, NEAR, 100), a = new Arms(); a.build(cam); return { cam, a }; }
const settle = (a: Arms, v: ArmsView) => { for (let i = 0; i < 60; i++) a.draw(1 / 60, v); };
/** Vertices of what is drawn, in the camera's frame. */
function points(cam: THREE.Camera): THREE.Vector3[] {
  const out: THREE.Vector3[] = []; cam.updateMatrixWorld(true);
  cam.traverseVisible((o) => { const g = (o as THREE.Mesh).geometry; if (!g) return; const p = g.getAttribute('position'); for (let i = 0; i < p.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld)); });
  return out;
}
/** Those that the near plane would cut within the picture. */
const cut = (cam: THREE.Camera) => { const h = Math.tan((FOV / 2) * (Math.PI / 180)) * NEAR * 1.1, w = h * ASPECT; return points(cam).filter((p) => p.z > -NEAR * 1.1 && Math.abs(p.y) < h && Math.abs(p.x) < w).length; };

/** Where the props module holds things, in the view (src/props/system.ts heldAt). */
const HELD: [PropKind, number, number, number][] = [['jar', 0.27, -0.33, -0.55], ['storage_jar', 0, -0.65, -0.71], ['basket', 0, -0.45, -0.62], ['stick', 0.33, -0.3, -0.56], ['stick', 0.27, -0.22, -0.52], ['crate', 0, -0.46, -0.65], ['bread', 0.27, -0.24, -0.55], ['bundle_reeds', 0.36, -0.36, -0.75], ['oar', 0.33, -0.3, -0.85]];

describe('the arms in view', () => {
  it('are never cut by the near plane, whatever they do', () => {
    const { cam, a } = made(), times = [0, 0.03, 0.08, 0.13, 0.18, 0.24, 0.29];
    for (const pose of ['rest', 'run', 'reach'] as const) for (const stride of [0, 0.5, 1, 1.5]) {
      settle(a, { ...rest, pose, stride, speed: 7 }); expect(cut(cam), pose).toBe(0);
      for (const t of times) for (const left of [false, true]) for (const k of ['strike', 'shove', 'thrown'] as const) { a.draw(1 / 60, { ...rest, pose, stride, speed: 7, left, [k]: t }); expect(cut(cam), `${pose} ${k} ${t}`).toBe(0); }
    }
    for (const [kind, x, y, z] of HELD) for (const charge of [0, 0.5, 1]) { settle(a, { ...rest, charge, held: { kind, x, y, z } }); expect(cut(cam), kind).toBe(0); }
  });
  it('are out of the picture unless they are doing something', () => {
    const { cam, a } = made(), seen = () => { let n = 0; cam.updateMatrixWorld(true); cam.traverseVisible((o) => { if ((o as THREE.Mesh).geometry) n++; }); return n; };
    for (const pose of ['rest', 'run', 'hidden'] as const) for (const stride of [0, 0.5, 1.5]) { settle(a, { ...rest, pose, stride, speed: 7 }); expect(seen(), pose).toBe(0); }
    const inPicture = () => points(cam).some((p) => p.z < -0.05 && Math.abs(p.y / p.z) < Math.tan((FOV / 2) * (Math.PI / 180)));
    a.draw(1 / 60, { ...rest, strike: 0.001 }); expect(inPicture()).toBe(false); // they come up from below, not out of nothing
    a.draw(1 / 60, { ...rest, strike: 0.12 }); expect(inPicture()).toBe(true);
    settle(a, { ...rest, pose: 'reach' }); expect(inPicture()).toBe(true);
  });
  it('come forward to strike and to shove, one hand or both', () => {
    const { cam, a } = made(), far = () => [...a.hands].map((h) => h.getWorldPosition(new THREE.Vector3()).z);
    settle(a, rest); cam.updateMatrixWorld(true); const [l0, r0] = far();
    a.draw(1 / 60, { ...rest, strike: 0.12, left: true }); cam.updateMatrixWorld(true); const [l1, r1] = far();
    expect(l1!).toBeLessThan(l0! - 0.08); expect(r1!).toBeCloseTo(r0!, 1);
    a.draw(1 / 60, { ...rest, shove: 0.14 }); cam.updateMatrixWorld(true); for (const z of far()) expect(z).toBeLessThan(l0! - 0.08);
  });
  it('take hold of big things at both sides and of small ones with the right hand', () => {
    const { cam, a } = made(), at = () => { cam.updateMatrixWorld(true); return a.hands.map((h) => ({ on: h.visible, p: h.getWorldPosition(new THREE.Vector3()) })); };
    settle(a, { ...rest, held: { kind: 'basket', x: 0, y: -0.45, z: -0.62 } });
    const [l, r] = at(); const g = gripOf('basket');
    expect(l!.on && r!.on).toBe(true);
    expect(l!.p.x).toBeLessThan(-g.half + 0.03); expect(r!.p.x).toBeGreaterThan(g.half - 0.03);
    for (const h of [l!, r!]) { expect(Math.abs(h.p.x)).toBeLessThan(g.half + 0.08); expect(Math.abs(h.p.z + 0.62)).toBeLessThan(0.15); }
    settle(a, { ...rest, held: { kind: 'bread', x: 0.27, y: -0.24, z: -0.55 } });
    const [l2, r2] = at(); expect(l2!.on).toBe(false); expect(r2!.p.distanceTo(new THREE.Vector3(0.27, -0.24, -0.55))).toBeLessThan(0.22);
  });
  it('cost little', () => {
    const { cam, a } = made(); settle(a, { ...rest, pose: 'reach' }); let n = 0, tris = 0;
    cam.traverseVisible((o) => { const g = (o as THREE.Mesh).geometry; if (g) { n++; tris += (g.index?.count ?? g.getAttribute('position').count) / 3; } });
    expect(n).toBeLessThanOrEqual(4); expect(tris).toBeLessThan(5000);
  });
});
