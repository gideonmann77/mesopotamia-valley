import { describe, expect, it } from 'vitest';
import { course } from '../src/jobs/defs/donkeys';
import { flat, lengthOf } from '../src/jobs/where';
import { jobsGame, theCity } from './jobs-fake';

/** The donkey race must be a course a donkey can gallop: no door, no dead end, no turning on the spot. */
describe('the race course', () => {
  const g = jobsGame().game, city = theCity(), p = course(g);
  it('never doubles back on itself', () => {
    const q = p.filter((v, i) => i === 0 || flat(v, p[i - 1]!) > 0.5);
    for (let i = 1; i < q.length - 1; i++) { const a = q[i - 1]!, b = q[i]!, c = q[i + 1]!, dot = ((b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z)) / (flat(a, b) * flat(b, c)); expect(dot, `at ${b.x.toFixed(0)},${b.z.toFixed(0)}`).toBeGreaterThan(-0.5); }
  });
  it('keeps to open ground a donkey and two rivals wide', () => {
    let tight = 0, n = 0;
    for (let i = 1; i < p.length; i++) { const a = p[i - 1]!, b = p[i]!, l = flat(a, b); for (let s = 0; s < l; s += 1) { const x = a.x + ((b.x - a.x) * s) / l, z = a.z + ((b.z - a.z) * s) / l, ux = -(b.z - a.z) / l, uz = (b.x - a.x) / l; n++; if (![-1.4, 0, 1.4].every((o) => city.walkable(x + ux * o, z + uz * o))) tight++; } }
    expect(tight / n).toBeLessThan(0.03);
  });
  it('goes in at the great gate, round the mason\'s yard and home', () => {
    const gate = city.landmark('great_gate')!, mason = city.place('place.masons_yard')!.anchor, yard = city.place('place.donkey_yard')!.anchor;
    expect(p.some((q) => flat(q, gate) < 12)).toBe(true); expect(flat(p[0]!, yard)).toBeLessThan(15); expect(flat(p.at(-1)!, p[0]!)).toBeLessThan(1);
    let wind = 0; for (let i = 1; i < p.length; i++) { const a = Math.atan2(p[i - 1]!.z - mason.z, p[i - 1]!.x - mason.x), b = Math.atan2(p[i]!.z - mason.z, p[i]!.x - mason.x); let d = b - a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; wind += d; }
    expect(Math.abs(wind)).toBeGreaterThan(6); expect(lengthOf(p)).toBeGreaterThan(700); expect(lengthOf(p)).toBeLessThan(1300);
  });
});
