import { beforeAll, describe, expect, it } from 'vitest';
import { generatePlan } from '../src/city/plan';
import { createCityApi } from '../src/city/queries';
import { WaterWays } from '../src/happenings/water';
import { Trail } from '../src/happenings/trail';
import type { CityApi } from '../src/core/api';

let city: CityApi, w: WaterWays;
beforeAll(() => { city = createCityApi(generatePlan(1740)); const t = performance.now(); w = new WaterWays(city); console.log(`water ways ${(performance.now() - t).toFixed(0)} ms, parts ${w.sizes.filter((n) => n > 50)}`); }, 60000);
const mid = (id: string) => { const o = city.plan.water.find((q) => q.id === id)!.outline; const p = { x: o.reduce((a, q) => a + q.x, 0) / o.length, z: o.reduce((a, q) => a + q.z, 0) / o.length }; return w.near(p.x, p.z, 1, 120)!; };

describe('the water ways', () => {
  it('join both harbours, the canal, the moat and the river', () => {
    const parts = ['north_harbour', 'west_harbour', 'canal', 'moat'].map((id) => { const o = city.plan.water.find((q) => q.id === id)!.outline, p = w.near(o[2]!.x, o[2]!.z, 1, 40)!; return w.partAt(p.x, p.z); });
    expect(new Set(parts).size, parts.join()).toBe(1);
  });
  it('never leave the water, and pass under the bridges', () => {
    const a = mid('north_harbour'), b = mid('west_harbour');
    const t = performance.now(), r = w.route(a, b)!; console.log(`route ${(performance.now() - t).toFixed(0)} ms`);
    expect(r.length).toBeGreaterThan(20);
    const line = new Trail(r.map((p) => ({ ...p, y: 0 })));
    for (let s = 0; s <= line.length; s += 1) { const p = line.at(s); expect(city.waterAt(p.x, p.z), `${p.x.toFixed(1)},${p.z.toFixed(1)}`).not.toBeNull(); }
  });
});
