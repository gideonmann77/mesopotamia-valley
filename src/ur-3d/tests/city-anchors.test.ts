import { beforeAll, describe, expect, it } from 'vitest';
import type { Anchor, CityPlan } from '../src/core/api';
import { generatePlan } from '../src/city/plan';
import { City } from '../src/city/queries';

let plan: CityPlan, city: City;
beforeAll(() => { plan = generatePlan(1740); city = new City(plan); });
const mk = (id: string, more: Partial<Anchor> = {}): Anchor => ({ id, kind: 'seat', x: 5000, y: 0, z: 5000, rot: 0, district: 'karum', building: 3, ...more });

describe('late anchors', () => {
  it('sees one added, moved and taken away', () => {
    const a = mk('late.1'); city.addAnchor(a);
    expect(city.anchors('seat')).toContain(a); expect(plan.anchors).toContain(a);
    city.moveAnchor(a, { x: 10, district: 'marsh' });
    expect(a.x).toBe(10); expect(city.anchors('seat', 'marsh')).toContain(a); expect(city.anchors('seat', 'karum')).not.toContain(a);
    city.removeAnchor('late.1');
    expect(city.anchors('seat')).not.toContain(a); expect(plan.anchors).not.toContain(a);
  });
  it('sees one pushed straight into the plan', () => {
    const a = mk('late.2'); plan.anchors.push(a);
    expect(city.anchors('seat')).toContain(a); expect(city.anchors('seat').filter((q) => q === a)).toHaveLength(1);
    city.removeAnchor(a);
  });
});

describe('what stands in the temples', () => {
  it('is left to the temple builders: no household ovens, trees, beds or querns', () => {
    const bad = plan.anchors.filter((a) => {
      if (!['oven', 'tree', 'bed', 'work', 'prop_cluster', 'seat', 'hitch'].includes(a.kind) || a.place) return false;
      const b = plan.buildings[city.buildingAt(a.x, a.z)];
      return !!b && (b.access === 'sacred' || b.kind === 'temple' || b.district === 'precinct');
    });
    expect(bad.map((a) => `${a.kind} ${a.what} ${a.x.toFixed(0)},${a.z.toFixed(0)}`)).toEqual([]);
  });
});

describe('the named houses', () => {
  const at = (id: string) => plan.buildings.find((b) => b.place === id)!;
  it('have their measured size', () => {
    for (const [id, w, d] of [['house_of_ea_nasir', 23.5, 10], ['house_of_abisum', 17.5, 16.5], ['khan', 21, 17], ['house_of_sin_nada', 16, 16]] as const) {
      const b = at(id) ?? at(`place.${id}`); expect(b, id).toBeTruthy(); expect([2 * b.hx, 2 * b.hz].map((v) => Math.round(v * 10) / 10), id).toEqual([w, d]);
    }
  });
});
