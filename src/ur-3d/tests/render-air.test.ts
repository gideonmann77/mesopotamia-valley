import { describe, expect, it } from 'vitest';
import { hazeAmount } from '../src/render/chunks';
import { gradeAt, HAZE, makeGrade } from '../src/render/grades';
import { dayAngle, sunPosition } from '../src/render/ephemeris';

const at = (alt: number, pm: number) => ({ ...HAZE, density: gradeAt(alt, pm, makeGrade()).density });
const EYE = 11, lum = (c: { r: number; g: number; b: number }) => c.r * 0.2126 + c.g * 0.7152 + c.b * 0.0722;

describe('haze', () => {
  it('leaves the ziggurat (20 m up, 520 m off) clear of the air from the home roof at every hour', () => {
    for (const pm of [0, 1]) for (const alt of [-30, -8, -2, 2, 6, 12, 30, 48]) expect(hazeAmount(at(alt, pm), EYE, 10, 520)).toBeLessThan(0.16);
    expect(hazeAmount(at(48, 0), EYE, 10, 520)).toBeLessThan(0.09);
  });
  it('keeps distance in the country: a palm belt 2.5 km off is mostly air, more at dawn than at noon', () => {
    const noon = hazeAmount(at(48, 0), 2, 4, 2500), dawn = hazeAmount(at(2, 0), 2, 4, 2500);
    expect(noon).toBeGreaterThan(0.5); expect(dawn).toBeGreaterThan(0.8); expect(dawn).toBeGreaterThan(noon);
  });
  it('grows with distance and shrinks with height', () => {
    const a = at(20, 1); let last = 0;
    for (let d = 20; d < 5000; d *= 1.5) { const f = hazeAmount(a, 2, 0, d); expect(f).toBeGreaterThanOrEqual(last); last = f; }
    expect(hazeAmount(a, 2, 30, 600)).toBeLessThan(hazeAmount(a, 2, 0, 600));
  });
  it('a storm closes at 100 m (no clear reach)', () => { expect(hazeAmount({ density: 0.022, heightScale: 1 / 400, reach: 0 }, 2, 0, 100)).toBeGreaterThan(0.85); });
});

describe('dusk in month VIII', () => {
  const G = (h: number) => gradeAt(sunPosition(dayAngle(8, 1), h).altitude * 180 / Math.PI, 1, makeGrade());
  const fill = (h: number) => { const g = G(h); return lum(g.ambSky) * g.ambI * g.exposure; };
  it('is still dusk at 18:20: brighter than night, warm in the west, few stars', () => {
    expect(fill(18.33)).toBeGreaterThan(1.35 * fill(21)); expect(G(18.33).glow.r).toBeGreaterThan(0.2); expect(G(18.33).stars).toBeLessThan(0.75);
    expect(fill(18)).toBeGreaterThan(1.8 * fill(21)); expect(G(18).stars).toBeLessThan(0.35);
  });
  it('is night by 18:55, and darkens all the way', () => {
    expect(G(18.92).stars).toBeGreaterThan(0.97);
    let last = 9; for (let h = 17.4; h < 19; h += 0.05) { const f = fill(h); expect(f).toBeLessThanOrEqual(last * 1.02); last = f; }
  });
});
