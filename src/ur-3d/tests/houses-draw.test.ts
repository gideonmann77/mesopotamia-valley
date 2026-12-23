import * as THREE from 'three';
import { describe, expect, it } from 'vitest';
import type { LookApi } from '../src/core/api';
import { Buf } from '../src/houses/mesh';
import { Pool } from '../src/houses/pool';

/** A floor of n × n squares. */
const sheet = (n: number, x = 0) => { const b = new Buf(16); for (let i = 0; i < n * n; i++) { const X = x + (i % n), Z = Math.floor(i / n), v = [[0, 0], [0, 1], [1, 1], [1, 0]].map(([a, c]) => b.vert(X + a!, 0, Z + c!, 0, 1, 0, 1, 1, 1)); b.quad(v[0]!, v[1]!, v[2]!, v[3]!); } return b; };
const look = () => { const mats = new Map<string, THREE.Material>(); return { material: (n: string) => { let m = mats.get(n); if (!m) mats.set(n, (m = new THREE.MeshBasicMaterial())); return m; }, shadows: (o: THREE.Object3D, c: boolean) => { o.castShadow = c; } } as unknown as LookApi; };
/** The corners a piece's caster would draw, as places in the world. */
const drawn = (c: THREE.Mesh) => { const g = c.geometry, p = g.getAttribute('position'), ix = g.index!, out: THREE.Vector3[] = []; for (let i = g.drawRange.start; i < g.drawRange.start + g.drawRange.count; i++) out.push(new THREE.Vector3().fromBufferAttribute(p, ix.getX(i)).applyQuaternion(c.quaternion)); return out; };

describe('the pool the houses are drawn from', () => {
  it('is one mesh per material, timber of all three lays in one', () => {
    const p = new Pool(look(), 't', () => true);
    for (let i = 0; i < 20; i++) for (const m of ['plaster', 'roof', 'wood', 'wood>x', 'wood>z'] as const) p.add(m, sheet(3, i * 4));
    expect(p.batches).toHaveLength(3); expect(p.batches.find((b) => b.name === 't wood')!.instanceCount).toBe(60);
  });
  it('casts from the same vertices, unseen by the camera, also after the batch has grown', () => {
    const p = new Pool(look(), 't', () => true), first = p.add('wood', sheet(2)), [c] = p.cast([first], () => true), batch = first.layer.mesh;
    for (let i = 0; i < 200; i++) p.add('wood', sheet(12, 5 + i));
    expect(batch.castShadow).toBe(false); expect(c!.mesh.castShadow).toBe(true); expect(c!.mesh.layers.test(new THREE.Layers())).toBe(false);
    expect(c!.mesh.geometry.getAttribute('position')).toBe(batch.geometry.getAttribute('position')); expect(batch.geometry.index!.array).toBeInstanceOf(Uint32Array);
    const pts = drawn(c!.mesh); expect(pts).toHaveLength(24); for (const v of pts) { expect(v.y).toBeCloseTo(0, 5); expect(v.x).toBeGreaterThan(-0.001); expect(v.x).toBeLessThan(2.001); expect(v.z).toBeGreaterThan(-0.001); expect(v.z).toBeLessThan(2.001); }
  });
  it('lays timber along x by turning it, to the place it was made for', () => {
    const p = new Pool(look(), 't', () => true), q = p.add('wood>x', sheet(2, 10)), batch = q.layer.mesh, m = new THREE.Matrix4(), box = new THREE.Box3(); batch.getMatrixAt(q.inst, m); batch.getBoundingBoxAt(q.geom, box); box.applyMatrix4(m);
    expect(box.min.x).toBeCloseTo(10, 4); expect(box.max.x).toBeCloseTo(12, 4); expect(box.max.z).toBeCloseTo(2, 4); expect(p.cast([q], () => true)).toHaveLength(0);
  });
  it('gives room back: walking about for an hour does not make it grow', () => {
    const p = new Pool(look(), 't', () => true), held = Array.from({ length: 10 }, (_, i) => p.add('plaster', sheet(10 + (i % 4)))), batch = held[0]!.layer.mesh;
    let size = 0; for (let k = 0; k < 400; k++) { p.remove(held.shift()!); held.push(p.add('plaster', sheet(10 + ((k * 7) % 5)))); if (k === 40) size = batch.geometry.getAttribute('position').count; }
    expect(batch.geometry.getAttribute('position').count).toBe(size); expect(batch.instanceCount).toBe(10); expect(p.group.children).toHaveLength(1);
  });
  it('leaves the batch its vertices when a shadow goes', () => {
    const p = new Pool(look(), 't', () => true), [c] = p.cast([p.add('plaster', sheet(4))], () => true); let took = false;
    // three frees every attribute a geometry still has when it is disposed of.
    c!.mesh.geometry.addEventListener('dispose', () => { took = Object.keys(c!.mesh.geometry.attributes).length > 0; }); p.uncast(c!); expect(took).toBe(false); expect(p.group.children).toHaveLength(1);
  });
});
