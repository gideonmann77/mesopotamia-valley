import { describe, expect, it } from 'vitest';
import { dayAngle, moonIllumination, moonPosition, skyState, sunPosition, equatorialToWorld, precess } from '../src/render/ephemeris';
import { gradeAt, makeGrade, KEYS } from '../src/render/grades';

const DEG = 180 / Math.PI;
const D = (month: number, dom = 1) => dayAngle(month, dom);
/** Hour at which the sun's centre crosses -0.6° (refraction and radius), by scanning. */
function crossing(d: number, from: number, to: number) {
  let prev = sunPosition(d, from).altitude;
  for (let h = from; h <= to; h += 1 / 240) {
    const a = sunPosition(d, h).altitude;
    if ((a > -0.0145) !== (prev > -0.0145)) return h;
    prev = a;
  }
  return NaN;
}
const noonAlt = (d: number) => { let m = -9; for (let h = 10; h < 14; h += 0.02) m = Math.max(m, sunPosition(d, h).altitude); return m * DEG; };

describe('sun', () => {
  it('rises about 06:10 and sets about 17:20 at the start of month VIII', () => {
    expect(crossing(D(8), 4, 9)).toBeCloseTo(6.17, 0.7);
    expect(Math.abs(crossing(D(8), 4, 9) - 6.17)).toBeLessThan(0.17);
    expect(Math.abs(crossing(D(8), 15, 20) - 17.33)).toBeLessThan(0.17);
  });
  it('has the noon altitudes of bible §8', () => {
    let min = 90, max = 0;
    for (let m = 1; m <= 12; m++) for (let k = 1; k <= 30; k += 3) { const a = noonAlt(D(m, k)); min = Math.min(min, a); max = Math.max(max, a); }
    expect(Math.abs(min - 35)).toBeLessThan(0.6);
    expect(Math.abs(max - 83)).toBeLessThan(0.6);
    expect(Math.abs(noonAlt(D(8)) - 49)).toBeLessThan(1);
  });
  it('is east in the morning, south at noon, west in the evening (+x east, +z south)', () => {
    expect(sunPosition(D(8), 7).dir.x).toBeGreaterThan(0.8);
    expect(sunPosition(D(8), 11.75).dir.z).toBeGreaterThan(0.6);
    expect(sunPosition(D(8), 16.8).dir.x).toBeLessThan(-0.8);
  });
  it('gives unit vectors and is below the horizon at midnight', () => {
    const s = sunPosition(D(8), 0);
    expect(Math.hypot(s.dir.x, s.dir.y, s.dir.z)).toBeCloseTo(1, 6);
    expect(s.altitude).toBeLessThan(-0.8);
  });
});

describe('moon', () => {
  it('is dark at conjunction, half at 7.4 days, full at 14.8', () => {
    expect(moonIllumination(0)).toBeCloseTo(0, 5);
    expect(moonIllumination(29.53 / 4)).toBeCloseTo(0.5, 2);
    expect(moonIllumination(29.53 / 2)).toBeCloseTo(1, 5);
  });
  it('young crescent stands low in the west after sunset and is gone within about an hour and a half', () => {
    const m = moonPosition(D(8), 17.6, 1.9);
    expect(m.altitude * DEG).toBeGreaterThan(2);
    expect(m.altitude * DEG).toBeLessThan(25);
    expect(m.dir.x).toBeLessThan(-0.5);
    expect(moonPosition(D(8), 19.4, 2.0).altitude).toBeLessThan(0);
  });
  it('full moon rises about sunset, stands high at midnight, sets about sunrise', () => {
    const d = D(8, 14);
    expect(Math.abs(moonPosition(d, 17.3, 14.76).altitude * DEG)).toBeLessThan(8);
    expect(moonPosition(d, 17.8, 14.76).dir.x).toBeGreaterThan(0.7);
    expect(moonPosition(d, 23.75, 14.76).altitude * DEG).toBeGreaterThan(55);
  });
  it('angle between sun and moon agrees with the phase', () => {
    for (const age of [2, 7, 12, 20, 26]) {
      const s = sunPosition(D(8, 5), 15).dir, m = moonPosition(D(8, 5), 15, age).dir;
      const lit = (1 - (s.x * m.x + s.y * m.y + s.z * m.z)) / 2;
      expect(Math.abs(lit - moonIllumination(age))).toBeLessThan(0.02);
    }
  });
});

describe('stars', () => {
  it('the pole star of the time stays put and Sirius crosses the south', () => {
    const a = skyState(D(8), 20, 5).lst, b = skyState(D(8), 2, 5).lst;
    const pole = { x: 0, y: 0, z: 1 };
    const p1 = equatorialToWorld(pole, a), p2 = equatorialToWorld(pole, b);
    expect(p1.y).toBeCloseTo(p2.y, 6);
    expect(Math.asin(p1.y) * DEG).toBeCloseTo(30.96, 3);
    expect(p1.z).toBeLessThan(0);
  });
  it('precession carries Polaris well away from the pole in 1740 BCE', () => {
    const p = precess(37.95, 89.26);
    expect(Math.asin(p.z) * DEG).toBeLessThan(75);
    // Thuban was near the pole then.
    expect(Math.asin(precess(211.1, 64.38).z) * DEG).toBeGreaterThan(80);
  });
});

describe('grades', () => {
  it('keys are ordered by sun altitude', () => {
    for (const k of [KEYS.am, KEYS.pm]) for (let i = 1; i < k.length; i++) expect(k[i]!.alt).toBeGreaterThan(k[i - 1]!.alt);
  });
  it('is continuous through the day', () => {
    const a = makeGrade(), b = makeGrade();
    for (const pm of [0, 1]) for (let alt = -40; alt < 85; alt += 0.25) {
      gradeAt(alt, pm, a); gradeAt(alt + 0.25, pm, b);
      expect(Math.abs(a.sunI - b.sunI)).toBeLessThan(0.35);
      expect(Math.abs(a.horizon.r - b.horizon.r)).toBeLessThan(0.08);
      expect(Math.abs(a.exposure - b.exposure)).toBeLessThan(0.08);
    }
  });
  it('morning and evening agree at noon and in deep night', () => {
    const a = makeGrade(), b = makeGrade();
    for (const alt of [-60, 60]) { gradeAt(alt, 0, a); gradeAt(alt, 1, b); expect(a.zenith.b).toBeCloseTo(b.zenith.b, 5); expect(a.density).toBeCloseTo(b.density, 6); }
  });
  it('dusk is warmer than noon, night is blue and never black', () => {
    const noon = gradeAt(50, 1, makeGrade()), dusk = gradeAt(2, 1, makeGrade()), night = gradeAt(-30, 1, makeGrade());
    expect(dusk.sun.r / dusk.sun.b).toBeGreaterThan(2 * noon.sun.r / noon.sun.b);
    expect(night.zenith.b).toBeGreaterThan(night.zenith.r);
    expect(night.ambSky.b * night.ambI).toBeGreaterThan(0.01);
    expect(night.sunI).toBe(0);
  });
});
