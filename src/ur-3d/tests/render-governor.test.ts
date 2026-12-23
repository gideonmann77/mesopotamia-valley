import { describe, expect, it } from 'vitest';
import { EARLY_FOR, Governor, LEAST, type Verdict } from '../src/render/governor';

/** Run for `s` seconds with a frame time that may depend on the scale; returns what it asked for. */
function run(g: Governor, s: number, ms: (scale: number) => number, o: { lowest?: boolean; mayRaise?: boolean } = {}) {
  const out: Exclude<Verdict, null>[] = [];
  for (let t = 0; t < s; ) { const m = ms(g.scale); t += m / 1000; const v = g.feed(m, { lowest: !!o.lowest, mayRaise: !!o.mayRaise }); if (v) out.push(v); if (v === 'drop' || v === 'raise') g.settled(v); }
  return out;
}
/** Frame times as a 60 Hz screen shows them. */
const vsync = (ms: number) => Math.max(1, Math.ceil(ms / 16.67)) * 16.67;

describe('the governor', () => {
  it('leaves a machine alone that holds 60', () => { const g = new Governor(); expect(run(g, 300, () => 16.7)).toEqual([]); expect(g.scale).toBe(1); });
  it('is quick in the first seconds: within three it has given up resolution', () => {
    const g = new Governor(); run(g, 3, () => 34); expect(g.scale).toBeLessThanOrEqual(0.9);
  });
  it('gives up resolution, not features, when that is enough, and never goes under the least', () => {
    const g = new Governor(), asked = run(g, 300, (k) => 28 * k * k);
    expect(asked).not.toContain('drop'); expect(g.scale).toBeLessThan(0.95); expect(g.scale).toBeGreaterThanOrEqual(LEAST);
  });
  it('is not moved by a hitch', () => {
    const g = new Governor(); run(g, 6, () => 16.7);
    for (let i = 0; i < 4; i++) g.feed(200, { lowest: false, mayRaise: false });
    expect(run(g, 6, () => 16.7)).toEqual([]); expect(g.scale).toBe(1);
  });
  it('drops a tier once resolution is spent, soon at the start', () => {
    const g = new Governor(); let t = 0, at = 0;
    while (!at && t < 60) { t += 0.06; if (g.feed(60, { lowest: false, mayRaise: false }) === 'drop') at = t; }
    expect(at).toBeGreaterThan(2); expect(at).toBeLessThan(EARLY_FOR);
  });
  it('sees that fewer pixels do not help, goes straight to the tier and gives the sharpness back', () => {
    const g = new Governor(); let least = 1, dropped = false;
    for (let t = 0; t < 30 && !dropped; t += 0.04) { dropped = g.feed(40, { lowest: false, mayRaise: false }) === 'drop'; least = Math.min(least, g.scale); }
    expect(dropped).toBe(true); expect(least).toBeGreaterThan(LEAST); g.settled('drop'); expect(g.scale).toBe(1);
  });
  it('drops no tier from the lowest', () => { expect(run(new Governor(), 200, () => 60, { lowest: true })).not.toContain('drop'); });
  it('comes back up when there is room', () => {
    const g = new Governor(); run(g, 10, (k) => 30 * k * k); const low = g.scale; expect(low).toBeLessThan(0.9);
    run(g, 120, () => 16.7); expect(g.scale).toBeGreaterThan(low); expect(g.scale).toBeGreaterThanOrEqual(0.95);
  });
  it('does not see-saw: a scale found too dear is tried ever more seldom', () => {
    const g = new Governor(), ups: number[] = []; let t = 0, was = g.scale;
    while (t < 1800) { const m = vsync(19 * g.scale * g.scale); t += m / 1000; g.feed(m, { lowest: false, mayRaise: false }); if (g.scale > was) ups.push(t); was = g.scale; }
    expect(ups.filter((x) => x > 900).length).toBeLessThanOrEqual(6);
  });
  it('asks for the tier back once, after long ease, and if that fails never again', () => {
    const g = new Governor(1, true); let heavy = false; const asked: string[] = [];
    for (let t = 0; t < 1500; ) { const m = heavy ? 60 : 16.7; t += m / 1000; const v = g.feed(m, { lowest: !heavy, mayRaise: !heavy }); if (v === 'raise' || v === 'drop') { asked.push(v); heavy = v === 'raise'; g.settled(v); } }
    expect(asked).toEqual(['raise', 'drop']);
  });
  it('says nothing about a hidden tab', () => { const g = new Governor(); for (let i = 0; i < 50; i++) expect(g.feed(1000, { lowest: false, mayRaise: false })).toBeNull(); expect(g.scale).toBe(1); });
});
