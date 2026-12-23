import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { generatePlan, terrainOf } from '../src/city/plan';
import { readPlan } from '../src/city/bake';

it('the baked plan is the one the generator makes (if not: node tools/bake-plan.mjs)', async () => {
  const made = generatePlan(1740), read = await readPlan(new Uint8Array(readFileSync('public/plan-1740.bin', null as never) as unknown as ArrayBuffer));
  expect(JSON.stringify(read) === JSON.stringify(made), 'the plan differs').toBe(true);
  const a = terrainOf(made), b = terrainOf(read);
  for (const k of ['fine', 'coarse', 'fineWater', 'coarseWater', 'fineWall', 'fineBody', 'coarseBody'] as const) {
    let off = 0; for (let i = 0; i < a[k].length; i++) if (a[k][i] !== b[k][i]) off++;
    expect(a[k].length).toBe(b[k].length); expect(off, k).toBe(0);
  }
  expect(a.noise(3.3, 4.4)).toBe(b.noise(3.3, 4.4));
}, 60000);
