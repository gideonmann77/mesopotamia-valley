import { beforeAll, describe, expect, it } from 'vitest';
import type { CityApi, PersonData } from '../src/core/api';
import people from '../src/content/data/people.json';
import { generatePlan } from '../src/city/plan';
import { createCityApi } from '../src/city/queries';
import { chase, type Outcome } from './chase-sim';

/** Getting away is a game that can be won, and at the garrison's level seldom is (docs/v2/play.md §5). */
let city: CityApi;
beforeAll(() => { city = createCityApi(generatePlan(1740)); });
const cast = (people as unknown as PersonData[]).slice(0, 120);
const RUNS = Number((globalThis as any).process?.env.CHASES ?? 20);

async function table(level: number, runs = 20) {
  const out: Outcome[] = [];
  for (let seed = 1; seed <= runs; seed++) out.push(await chase(city, cast, { seed, level }));
  const won = out.filter((q) => q.result === 'escaped');
  const mean = (l: number[]) => (l.length ? Math.round(l.reduce((a, b) => a + b, 0) / l.length) : 0);
  console.log(`heat ${level}: ${won.length} of ${runs} escape; out of sight after ${mean(won.map((q) => q.unseenAt))} s, clear after ${mean(won.map((q) => q.seconds))} s; caught ${out.filter((q) => q.result === 'caught').length} after ${mean(out.filter((q) => q.result === 'caught').map((q) => q.seconds))} s; ${mean(out.map((q) => q.grabs * 10)) / 10} grabs a chase\n` + out.map((q) => `  ${q.seed}: ${q.result} ${q.seconds}s unseen@${q.unseenAt} grabs ${q.grabs}${q.climbed ? ' climbed' : ''} (${q.how}, top ${q.top})`).join('\n'));
  // No chase, no escape: they must really have been after him.
  expect(out.filter((q) => q.seen).length).toBeGreaterThanOrEqual(runs * 0.9);
  return won.length / runs;
}

describe('a competent player, twenty chases', () => {
  it('gets away from the ward’s men at least seven times in ten', async () => { expect(await table(2, RUNS)).toBeGreaterThanOrEqual(0.7); }, 900000);
  it('gets away from the garrison four times in ten at most', async () => { expect(await table(4, RUNS)).toBeLessThanOrEqual(0.4); }, 900000);
  it('has a hard time of it with the gate watch', async () => { expect(await table(3, 10)).toBeLessThan(0.85); }, 900000);
  it('standing still, he is taken by two within a minute', async () => {
    for (const seed of [1, 2, 3, 4]) {
      const q = await chase(city, cast, { seed, level: 2, policy: 'stand', limit: 90 });
      expect(q.result, JSON.stringify(q)).toBe('caught'); expect(q.seconds).toBeLessThan(60); expect(q.seconds).toBeGreaterThan(4);
    }
  }, 200000);
});
