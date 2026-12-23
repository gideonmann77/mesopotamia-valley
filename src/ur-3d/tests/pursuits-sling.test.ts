import { describe, expect, it } from 'vitest';
import { castError, castSpeed, fly, loose, pass, SLING, strikes } from '../src/pursuits/sling-rules';
import { place, posts, Runner, lengthOf } from '../src/pursuits/race-rules';
import { mulberry32 } from '../src/core/rng';

describe('the sling', () => {
  it('throws harder and truer the longer it whirls, up to a point', () => {
    expect(castSpeed(0)).toBe(SLING.slow); expect(castSpeed(9)).toBe(SLING.fast); expect(castSpeed(9, true)).toBe(SLING.better);
    expect(castError(0.1, 0)).toBeGreaterThan(castError(0.8, 0) * 5); expect(castError(0.8, 7)).toBeGreaterThan(castError(0.8, 0));
  });
  it('flies a flat arc: near level at twenty metres, well down at sixty', () => {
    const b = loose({ x: 0, y: 1.6, z: 0 }, { x: 0, y: 0, z: -1 }, 1, 0, false, () => 0), at = (z: number) => { while (b.p.z > -z && b.t < 5) fly(b, 1 / 60); return b.p.y; };
    const y20 = at(20), y60 = at(60);
    expect(y20).toBeGreaterThan(0.4); expect(y20).toBeLessThan(2.2); expect(y60).toBeLessThan(-6);
  });
  it('keeps to its error', () => {
    const r = mulberry32(5), look = { x: 0.6, y: 0, z: -0.8 };
    for (let i = 0; i < 200; i++) { const b = loose({ x: 0, y: 0, z: 0 }, look, 1, 0, false, r), l = Math.hypot(b.v.x, b.v.y, b.v.z); expect((b.v.x * 0.6 - b.v.z * 0.8) / l).toBeGreaterThan(Math.cos(0.036)); }
  });
  it('knows a head from a body, and a miss', () => {
    const f = { x: 0, y: 0, z: -10 }, shot = (y: number, x = 0) => strikes({ x, y, z: -9.6 }, { x, y, z: -10.3 }, f);
    expect(shot(1.55)?.head).toBe(true); expect(shot(1)?.head).toBe(false); expect(shot(1, 0.6)).toBeNull(); expect(shot(2.1)).toBeNull();
  });
  it('measures how near a line passes', () => { expect(pass({ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, { x: 5, y: 2, z: 0 })).toEqual({ d: 2, t: 0.5 }); });
});

describe('the footrace', () => {
  const ring = [[0, 0], [60, 0], [60, 60], [0, 60], [0, 0]].map(([x, z]) => ({ x: x!, y: 0, z: z! }));
  it('has posts to the finish', () => { const p = posts(ring, 30); expect(p.length).toBe(8); expect(p.at(-1)).toMatchObject({ x: 0, z: 0 }); expect(lengthOf(ring)).toBe(240); });
  it('counts posts in order: no cutting the corner', () => {
    const r = new Runner(posts(ring, 60)); // corners
    expect(r.at({ x: 0, z: 60 })).toBe(false); expect(r.next).toBe(0);
    expect(r.at({ x: 60, z: 1 })).toBe(true); expect(r.score({ x: 60, z: 30 })).toBeCloseTo(1.5, 1);
    r.at({ x: 60, z: 60 }); r.at({ x: 0, z: 60 }); expect(r.done).toBe(false); r.at({ x: 0, z: 0 }); expect(r.done).toBe(true);
  });
  it('places runners', () => { expect(place(2.5, [2.6, 1, 0])).toBe(2); expect(place(4, [3, 3.9])).toBe(1); });
});
