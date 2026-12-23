import { describe, expect, it } from 'vitest';
import { Governor, STEPS, type Verdict } from '../src/render/governor';

/** Run for `s` seconds with a frame time that may depend on the scale; returns what it asked for. */
function run(g: Governor, s: number, ms: (scale: number) => number, lowest = false) {
  const out: Exclude<Verdict, null>[] = [];
  for (let t = 0; t < s; ) { const m = ms(g.scale); t += m / 1000; const v = g.feed(m, lowest); if (v) out.push(v); if (v === 'tier') g.reset(true); }
  return out;
}

describe('the governor', () => {
  it('leaves a machine alone that holds 60, and one at 40 frames a second', () => {
    for (const ms of [16.7, 25]) { const g = new Governor(); expect(run(g, 300, () => ms)).toEqual([]); expect(g.scale).toBe(1); }
  });
  it('steps resolution down until the frame fits, and stays', () => {
    const g = new Governor(); const asked = run(g, 300, (k) => 34 * k * k);
    expect(asked[0]).toBe('scale'); expect(asked).not.toContain('tier'); expect(g.scale).toBeLessThan(1);
  });
  it('acts after three seconds of slowness, not on a hitch', () => {
    const g = new Governor(); run(g, 6, () => 16.7);
    for (let i = 0; i < 4; i++) expect(g.feed(200, false)).toBeNull();
    expect(run(g, 6, () => 16.7)).toEqual([]);
  });
  it('drops one tier, once, only when resolution has been spent', () => {
    const g = new Governor(); const asked = run(g, 200, () => 60);
    expect(asked.filter((v) => v === 'tier')).toHaveLength(1); expect(asked.indexOf('tier')).toBe(STEPS.length - 1);
  });
  it('drops no tier from the lowest', () => { expect(run(new Governor(), 200, () => 60, true)).not.toContain('tier'); });
  it('never see-saws: a scale that is too dear is tried again at most once', () => {
    const g = new Governor(); const asked = run(g, 3000, (k) => (k > 0.9 ? 33 : 16));
    expect(asked).toEqual(['scale', 'scale', 'scale']); expect(g.scale).toBeLessThan(1);
  });
  it('says nothing about a hidden tab', () => { const g = new Governor(); for (let i = 0; i < 50; i++) expect(g.feed(1000, false)).toBeNull(); expect(g.scale).toBe(1); });
});
