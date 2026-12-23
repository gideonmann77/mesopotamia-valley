import { afterEach, describe, expect, it, vi } from 'vitest';
import { generatePlan } from '../src/city/plan';
import * as M from '../src/city/plan/maths';

/** Functions whose last bits the language leaves to each engine. */
const LOOSE = ['sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'atan2', 'hypot', 'pow', 'exp', 'log', 'cbrt'] as const;
afterEach(() => { vi.restoreAllMocks(); vi.resetModules(); });

describe('one seed, one city, whatever the browser', () => {
  it('does not depend on the last bits of the engine\'s maths', async () => {
    const here = generatePlan(1740);
    for (const f of LOOSE) {
      const real = Math[f] as (...a: number[]) => number;
      vi.spyOn(Math, f).mockImplementation(((...a: number[]) => real(...a) * (1 + 4e-16)) as never);
    }
    vi.resetModules();
    const there = (await import('../src/city/plan')).generatePlan(1740);
    expect(there.buildings.length).toBe(here.buildings.length);
    expect(there.start).toEqual(here.start);
    expect(there).toEqual(here);
  }, 60000);
  it('has maths of its own good to a few parts in 1e15', () => {
    let worst = 0;
    const see = (a: number, b: number) => { worst = Math.max(worst, Math.abs(a - b) / Math.max(1, Math.abs(b))); };
    for (let i = -4000; i <= 4000; i++) {
      const x = i * 0.0317, y = (i % 97) * 0.21 - 9;
      see(M.sin(x), Math.sin(x)); see(M.cos(x), Math.cos(x)); see(M.atan2(y, x), Math.atan2(y, x)); see(M.atan(x), Math.atan(x));
    }
    for (const [y, x] of [[0, 1], [0, -1], [1, 0], [-1, 0], [0, 0]] as const) see(M.atan2(y, x), Math.atan2(y, x));
    expect(worst).toBeLessThan(5e-15);
  });
});
