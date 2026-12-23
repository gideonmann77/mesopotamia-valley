import { describe, expect, it } from 'vitest';
import { makeModel, type MadeKind } from '../src/animals/species';

const kinds: MadeKind[] = ['sheep', 'goat', 'pig', 'dog', 'cat', 'goose', 'duck', 'pigeon'];
describe('animals made in code', () => {
  for (const k of kinds) it(`${k}: closed budgets, feet on the ground, every clip there`, () => {
    const m = makeModel(k, 0), far = makeModel(k, 1);
    expect(m.triangles).toBeLessThan(4500); expect(far.triangles).toBeLessThan(m.triangles * 0.5);
    for (const c of ['idle', 'graze', 'walk', 'run', 'call']) expect(m.clips[c], c).toBeDefined();
    m.geometry.computeBoundingBox();
    const b = m.geometry.boundingBox!;
    expect(Math.abs(b.min.y)).toBeLessThan(0.04);
    expect(b.max.z - b.min.z).toBeGreaterThan(b.max.x - b.min.x - (k === 'goose' || k === 'duck' || k === 'pigeon' ? 9 : 0));
    // Faces and normals agree: the surface is not inside out.
    const P = m.geometry.attributes.position!, N = m.geometry.attributes.normal!, I = m.geometry.index!;
    let good = 0;
    for (let i = 0; i < I.count; i += 3) {
      const [a, q, c] = [I.getX(i), I.getX(i + 1), I.getX(i + 2)] as [number, number, number];
      const ux = P.getX(q) - P.getX(a), uy = P.getY(q) - P.getY(a), uz = P.getZ(q) - P.getZ(a), vx = P.getX(c) - P.getX(a), vy = P.getY(c) - P.getY(a), vz = P.getZ(c) - P.getZ(a);
      if ((uy * vz - uz * vy) * N.getX(a) + (uz * vx - ux * vz) * N.getY(a) + (ux * vy - uy * vx) * N.getZ(a) >= 0) good++;
    }
    expect(good / (I.count / 3)).toBeGreaterThan(0.95);
  });
});
