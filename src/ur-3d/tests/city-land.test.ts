import { beforeAll, describe, expect, it } from 'vitest';
import type { Building, CityPlan } from '../src/core/api';
import { generatePlan } from '../src/city/plan';
import { City } from '../src/city/queries';
import { floorsOf } from '../src/city/plan/footing';
import { dist, toWorld } from '../src/city/plan/geom';

let plan: CityPlan, city: City;
beforeAll(() => { plan = generatePlan(1740); city = new City(plan); }, 60000);
const tell = (b: Building) => `${b.id} ${b.name ?? b.kind} (${b.district}) at ${b.x.toFixed(0)},${b.z.toFixed(0)}`;

describe('the ground under the buildings', () => {
  it('lies at the floor all over every footprint, courts and all', () => {
    const bad: string[] = [];
    for (const b of plan.buildings) for (const f of floorsOf(b)) {
      let worst = 0;
      for (let i = -4; i <= 4; i++) for (let j = -4; j <= 4; j++) { const q = toWorld(f, (i / 4) * (f.hx - 0.03), (j / 4) * (f.hz - 0.03)), d = city.heightAt(q.x, q.z) - b.baseY; if (Math.abs(d) > Math.abs(worst)) worst = d; }
      if (Math.abs(worst) > 0.15) bad.push(`${tell(b)}: ${worst.toFixed(2)}`);
    }
    expect(bad).toEqual([]);
  });
  it('covers whole footprints, but for the stair through the Gate of Nanna', () => {
    for (const b of plan.buildings) { const A = floorsOf(b).reduce((s, f) => s + 4 * f.hx * f.hz, 0); if (b.name !== 'The Gate of Nanna') expect(A).toBeCloseTo(4 * b.hx * b.hz, 3); else expect(A).toBeGreaterThan(20); }
  });
  it('falls no further outside a wall than the footings reach, 1.6 m down', () => {
    const bad: string[] = [];
    for (const b of plan.buildings) {
      if (b.kind === 'gatehouse') continue; // towers stand on foundations of their own, down to the water
      let low = 0;
      for (let i = -6; i <= 6; i++) for (const s of [-1, 1]) for (const [ox, oz] of [[(i / 6) * b.hx, s * (b.hz + 0.3)], [s * (b.hx + 0.3), (i / 6) * b.hz]] as const) { const q = toWorld(b, ox, oz); if (city.buildingAt(q.x, q.z) < 0) low = Math.min(low, city.heightAt(q.x, q.z) - b.baseY); }
      if (low < -1.55) bad.push(`${tell(b)}: ${low.toFixed(2)}`);
    }
    expect(bad).toEqual([]);
  });
  it('meets every door: the street stands above the floor by the steps down, no more', () => {
    const bad: string[] = [];
    for (const b of plan.buildings) for (const d of b.doors) {
      const h = city.heightAt(d.x + Math.cos(d.facing) * 0.4, d.z - Math.sin(d.facing) * 0.4) - b.baseY - (b.stepsDown ?? 0) * 0.2;
      if (Math.abs(h) > (b.name === 'The Gate of Nanna' ? 2 : b.kind === 'gatehouse' ? 1 : 0.3)) bad.push(`${tell(b)}: ${h.toFixed(2)}`);
    }
    expect(bad).toEqual([]);
  });
});

describe('the houses on the rampart', () => {
  it('stand along the east side, dug into the bank, their roofs a way up to the crest', () => {
    const on = plan.buildings.filter((b) => b.kind === 'house' && b.district === 'rampart' && city.ground.wallDist(b.x, b.z) < 13);
    expect(on.length).toBeGreaterThan(20);
    for (const b of on) {
      expect(b.x).toBeGreaterThan(480);
      const back = [-1, 1].flatMap((s) => [toWorld(b, 0, s * (b.hz + 0.5)), toWorld(b, s * (b.hx + 0.5), 0)]).filter((q) => city.buildingAt(q.x, q.z) < 0), top = Math.max(...back.map((q) => city.heightAt(q.x, q.z)));
      expect(Math.abs(top - (b.baseY + b.height)), tell(b)).toBeLessThan(2.6);
    }
  });
});

describe('the streets', () => {
  it('are nowhere steeper than one in six, without a break', () => {
    const bad: string[] = [];
    for (const e of plan.edges) {
      if (e.kind === 'path' || e.kind === 'stair' || e.kind === 'bridge') continue;
      const a = plan.nodes[e.a]!, b = plan.nodes[e.b]!, L = dist(a, b), h = (s: number) => city.heightAt(a.x + ((b.x - a.x) * s) / L, a.z + ((b.z - a.z) * s) / L), n = Math.max(1, Math.round(L / 0.5));
      let worst = 0;
      for (let k = 0; k < n; k++) for (const w of [Math.min(n - k, 4)]) worst = Math.max(worst, Math.abs(h(((k + w) / n) * L) - h((k / n) * L)) / Math.max(1.5, (w / n) * L));
      if (worst > 1 / 6 + 0.015) bad.push(`${e.kind} ${e.name ?? ''} ${a.x.toFixed(0)},${a.z.toFixed(0)}: ${worst.toFixed(2)}`);
    }
    expect(bad).toEqual([]);
  });
});
