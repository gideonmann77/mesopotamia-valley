import { describe, expect, it } from 'vitest';
import { airVelocity, fallDamage, fallFrom, groundVelocity, interactScore, mantlePath, mantleTime, vaultPath, visibilityOf } from '../src/player/motion';
import { bodyAnim, type BodyLook } from '../src/player/body';
import { FIRST, readProfile, SAMPLE } from '../src/player/ledge';

const run = (v0: number, wish: number, ref: number) => { let v = { x: v0, z: 0 }, n = 0; while (Math.abs(v.x - wish) > 1e-6 && n < 200) { v = groundVelocity(v.x, v.z, wish, 0, ref, 1 / 60); n++; } return n / 60; };

describe('acceleration', () => {
  it('reaches walk and sprint in about 0.18 s and stops in about 0.12 s', () => {
    expect(run(0, 4.2, 4.2)).toBeCloseTo(0.18, 1);
    expect(run(0, 7.4, 7.4)).toBeCloseTo(0.18, 1);
    expect(run(7.4, 0, 7.4)).toBeLessThan(0.14);
    expect(run(4.2, 0, 4.2)).toBeLessThan(0.14);
  });
  it('air control turns the flight and keeps its speed', () => {
    let v = { x: 7.4, z: 0 };
    v = airVelocity(v.x, v.z, 0, 0, 1 / 60);
    expect(v.x).toBe(7.4);
    v = airVelocity(v.x, v.z, 4.2, 0, 1 / 60);
    expect(v.x).toBeCloseTo(7.4);
    v = airVelocity(v.x, v.z, 0, 7.4, 1 / 60);
    expect(v.z).toBeGreaterThan(0.1); expect(v.z).toBeLessThan(0.3);
  });
});

describe('falls', () => {
  it('follows play.md: none under 4 m, 5 to 60 between 4 and 9 m, halved by a roll', () => {
    expect(fallDamage(3.99)).toBe(0); expect(fallDamage(4)).toBe(5); expect(fallDamage(9)).toBe(60);
    expect(fallDamage(9, true)).toBe(30); expect(fallDamage(20, false, true)).toBe(0); expect(fallDamage(20)).toBe(100);
  });
  it('does not count his own jump into the drop', () => {
    expect(fallFrom(3.4, 4.55)).toBeCloseTo(3.4); expect(fallFrom(3.4, 8)).toBeCloseTo(6.8);
  });
});

/** Heights behind a face from [thickness, height] pieces. */
const heights = (...pieces: [number, number][]) => {
  const out: number[] = [];
  for (let s = FIRST; s < 1.75; s += SAMPLE) { let e = 0, h = pieces.at(-1)![1]; for (const [w, y] of pieces) { e += w; if (s < e) { h = y; break; } } out.push(h); }
  return out;
};

describe('reading a ledge', () => {
  it('stands on a deep flat top', () => { const p = readProfile(heights([9, 2.5]), 2.6, 1.35)!; expect(p.standY).toBe(2.5); expect(p.over).toBe(false); });
  it('goes over a parapet onto the roof', () => {
    const p = readProfile(heights([0.3, 3.9], [9, 3.4]), 4, 1.35)!;
    expect(p.standY).toBe(3.4); expect(p.peakY).toBe(3.9); expect(p.over).toBe(true); expect(p.s).toBeGreaterThan(0.6);
  });
  it('passes a ladder head and a parapet together', () => {
    const p = readProfile(heights([0.09, 7.9], [0.3, 7.0], [9, 6.5]), 8, 1.5)!;
    expect(p.standY).toBe(6.5); expect(p.peakY).toBe(7.9);
  });
  it('stands on the parapet when a street lies behind it', () => {
    const p = readProfile(heights([0.3, 0.5], [9, -Infinity]), 2, 1.35)!;
    expect(p.standY).toBe(0.5); expect(p.dropBeyond).toBe(Infinity);
  });
  it('refuses a face that rises past the hands', () => { expect(readProfile(heights([9, Infinity]), 2.6, 1.35)).toBeNull(); });
  it('climbs a step to a higher step in reach', () => { expect(readProfile(heights([0.4, 1], [9, 2]), 2.6, 1.35)!.standY).toBe(2); });
});

describe('scripted paths', () => {
  it('mantle takes 0.35 to 0.7 s, ends where it should, and is never below the edge once over it', () => {
    expect(mantleTime(1.25)).toBeCloseTo(0.35, 1); expect(mantleTime(3.6)).toBe(0.7);
    const a = { x: 0, y: 0, z: 0 }, b = { x: 0, y: 2, z: -1 };
    expect(mantlePath(a, 2.5, b, 1)).toEqual(b);
    let top = 0;
    for (let u = 0; u <= 1; u += 0.02) top = Math.max(top, mantlePath(a, 2.5, b, u).y);
    expect(top).toBeCloseTo(2.5, 1);
    expect(vaultPath(a, 1, { x: 0, y: 0, z: -2 }, 0.5).y).toBeGreaterThan(0.7);
  });
});

describe('the E key', () => {
  const c = { distance: 1, radius: 2.2, facing: 1, off: 0, priority: 0, current: false };
  it('needs reach and view; what is looked at wins, then the near and the prior', () => {
    expect(interactScore({ ...c, distance: 2.3 })).toBe(-1);
    expect(interactScore({ ...c, facing: 0 })).toBe(-1);
    expect(interactScore({ ...c, distance: 0.5, facing: 0 })).toBeGreaterThan(0);
    expect(interactScore(c)).toBeGreaterThan(interactScore({ ...c, off: 20, priority: 12 }));
    expect(interactScore({ ...c, priority: 1, off: 1 })).toBeGreaterThan(interactScore(c));
    expect(interactScore(c)).toBeGreaterThan(interactScore({ ...c, distance: 2 }));
  });
  it('offers a fallback only when nothing is looked at, and a thing with an aim only when it is', () => {
    expect(interactScore({ ...c, off: 70 })).toBeGreaterThan(interactScore({ ...c, priority: -0.8 }));
    expect(interactScore({ ...c, priority: -0.8 })).toBeGreaterThan(interactScore({ ...c, priority: -5 }));
    expect(interactScore({ ...c, priority: -5 })).toBeGreaterThan(0);
    expect(interactScore({ ...c, off: 13, aim: 12 })).toBe(-1); expect(interactScore({ ...c, off: 11, aim: 12 })).toBeGreaterThan(0);
  });
});

describe('visibility', () => {
  it('falls with dark, crouching and reeds', () => {
    const d = { daylight: 1, moonAge: 14.8, crouching: false, reeds: false, crowd: 0 };
    expect(visibilityOf(d)).toBe(1);
    expect(visibilityOf({ ...d, crouching: true, reeds: true })).toBe(0.25);
    expect(visibilityOf({ ...d, daylight: 0, moonAge: 0 })).toBeCloseTo(10 / 35, 1);
    expect(visibilityOf({ ...d, daylight: 0 })).toBeGreaterThan(0.5);
  });
});

describe('what his body does, seen from outside', () => {
  const still: BodyLook = { mode: 'foot', motion: 'none', speed: 0, up: 0, grounded: true, crouching: false, sprinting: false, holding: null };
  const name = (o: Partial<BodyLook>) => bodyAnim({ ...still, ...o }).name;
  it('stands, walks, runs and sprints by how fast he goes', () => {
    expect([0, 1.5, 4.2, 7.4].map((speed) => name({ speed, sprinting: speed > 6 }))).toEqual(['idle', 'walk', 'run', 'sprint']);
    expect(name({ crouching: true })).toBe('cower');
  });
  it('carries with both arms unless it is a stick', () => {
    expect([0, 1.5, 4.2].map((speed) => name({ speed, holding: 'jar' }))).toEqual(['carry_idle', 'carry_walk', 'carry_walk']);
    expect(name({ holding: 'stick' })).toBe('idle');
  });
  it('has a figure for every mode', () => {
    expect((['riding', 'boating', 'swimming', 'climbing', 'ladder', 'down', 'sleeping'] as const).map((mode) => name({ mode }))).toEqual(['ride', 'pole', 'swim', 'climb', 'climb', 'down', 'sleep']);
    expect(name({ motion: 'mantle' })).toBe('climb');
    expect(name({ motion: 'stumble' })).toBe('stumble');
  });
  it('hangs still on the wall when he does not climb', () => {
    expect(bodyAnim({ ...still, mode: 'ladder', up: 0 }).speed).toBe(0);
    expect(bodyAnim({ ...still, mode: 'ladder', up: 1.6 }).speed).toBeGreaterThan(0.5);
  });
  it('strikes with the fist, or with what he holds, once', () => {
    expect(bodyAnim({ ...still, motion: 'strike' })).toMatchObject({ name: 'punch', once: true });
    expect(bodyAnim({ ...still, motion: 'strike', holding: 'stick' })).toMatchObject({ name: 'strike', once: true });
    expect(bodyAnim({ ...still, motion: 'shove', speed: 7, mode: 'riding' }).name).toBe('ride');
  });
});
