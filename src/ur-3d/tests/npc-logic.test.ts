import { describe, expect, it } from 'vitest';
import { SpatialHash } from '../src/npc/mind/hash';
import { inCone, moonlight, sightRange } from '../src/npc/mind/perception';
import { whereabouts, type Sched } from '../src/npc/mind/schedule';
import { StreetGraph } from '../src/npc/mind/graph';
import { Route } from '../src/npc/mind/route';
import { placeholderCast, fillerCast } from '../src/npc/mind/cast';
import { rng } from '../src/core/rng';
import { fakeCity } from './npc-fakes';

describe('spatial hash', () => {
  it('finds exactly what a brute-force search finds', () => {
    const r = rng(5), pts = Array.from({ length: 300 }, () => ({ x: r.range(-90, 90), z: r.range(-90, 90) }));
    const h = new SpatialHash(4, 512);
    h.clear();
    pts.forEach((p, i) => h.insert(i, p.x, p.z));
    const out = new Int32Array(512);
    for (let k = 0; k < 60; k++) {
      const x = r.range(-90, 90), z = r.range(-90, 90), rad = r.range(0.5, 14);
      const n = h.query(x, z, rad, out);
      const got = [...out.subarray(0, n)].sort((a, b) => a - b);
      const want = pts.map((p, i) => ({ d: Math.hypot(p.x - x, p.z - z), i })).filter((q) => q.d <= rad).map((q) => q.i);
      expect(got).toEqual(want);
    }
    h.clear();
    expect(h.query(0, 0, 100, out)).toBe(0);
  });
});

describe('perception', () => {
  it('sees 35 m by day, 10 m on a moonless night, between on a full moon', () => {
    expect(sightRange(1, 0, 12)).toBeCloseTo(35);
    expect(sightRange(0, 0.1, 0)).toBeCloseTo(10, 0);
    const full = sightRange(0, 14.8, 0);
    expect(full).toBeGreaterThan(16);
    expect(full).toBeLessThan(25);
    expect(moonlight(3, 2)).toBe(0); // a young crescent has set long before two in the morning
  });
  it('has a 140 degree cone', () => {
    const at = (deg: number) => { const a = (deg * Math.PI) / 180; return inCone(0, Math.sin(a), -Math.cos(a)); };
    expect(at(0)).toBe(true);
    expect(at(69)).toBe(true);
    expect(at(-69)).toBe(true);
    expect(at(72)).toBe(false);
    expect(at(180)).toBe(false);
    expect(inCone(Math.PI / 2, -1, 0)).toBe(true); // yaw grows toward west
  });
});

describe('the daily round', () => {
  const s = (over: Partial<Sched> = {}): Sched => ({ role: 'vendor', sex: 'm', age: 'adult', seed: 42, ...over });
  it('a vendor sleeps, works his hours, is about, and goes home', () => {
    const w = s({ hours: [7, 16] });
    expect(whereabouts(w, 2, 1)).toBe('home');
    expect(whereabouts(w, 9, 1)).toBe('work');
    expect(whereabouts(w, 15, 1)).toBe('work');
    expect(whereabouts(w, 17, 1)).toBe('about');
    expect(whereabouts(w, 23, 1)).toBe('home');
  });
  it('hours that run past midnight are understood', () => {
    const w = s({ role: 'watch', hours: [18, 6] });
    expect(whereabouts(w, 23, 1)).toBe('work');
    expect(whereabouts(w, 3, 1)).toBe('work');
    expect(whereabouts(w, 12, 1)).not.toBe('work');
  });
  it('streets empty at night, some men at the tavern in the evening, priests process at dusk', () => {
    let tavern = 0, out = 0;
    for (let i = 0; i < 200; i++) {
      if (whereabouts(s({ seed: i, role: 'porter' }), 20, 1) === 'tavern') tavern++;
      if (whereabouts(s({ seed: i, role: 'porter' }), 1, 1) !== 'home') out++;
    }
    expect(tavern).toBeGreaterThan(20);
    expect(tavern).toBeLessThan(150);
    expect(out).toBe(0);
    expect(whereabouts(s({ role: 'priest' }), 18, 1)).toBe('procession');
    expect(whereabouts(s({ role: 'child', age: 'child' }), 20.5, 1)).toBe('home');
  });
});

describe('flight', () => {
  const g = new StreetGraph(fakeCity().plan);
  it('chooses streets that increase the distance from the threat', () => {
    for (const threat of [{ x: 8, z: 0 }, { x: -8, z: 0 }, { x: 0, z: 9 }, { x: 5, z: -5 }]) {
      const from = { x: 0, z: 0 };
      const p = g.fleePath(from, threat)!;
      expect(p).not.toBeNull();
      const end = p[p.length - 1]!;
      const d0 = Math.hypot(from.x - threat.x, from.z - threat.z);
      expect(Math.hypot(end.x - threat.x, end.z - threat.z)).toBeGreaterThan(d0 + 40);
      // and the first street does not lead past the threat
      for (const q of p) expect(Math.hypot(q.x - threat.x, q.z - threat.z)).toBeGreaterThan(d0 - 0.01);
    }
  });
  it('gets out of a corner', () => {
    const p = g.fleePath({ x: 100, z: 100 }, { x: 95, z: 95 })!;
    expect(p.length).toBeGreaterThan(1);
  });
});

describe('route', () => {
  it('advances along a polyline at the asked distance and stops at the end', () => {
    const r = new Route([{ x: 0, y: 0, z: 0 }, { x: 10, y: 0, z: 0 }, { x: 10, y: 2, z: 10 }]);
    const p = { x: 0, y: 0, z: 0 };
    expect(r.advance(4, p)).toBe(false);
    expect(p.x).toBeCloseTo(4);
    expect(r.advance(11, p)).toBe(false);
    expect(p.x).toBeCloseTo(10); expect(p.z).toBeCloseTo(5); expect(p.y).toBeCloseTo(1);
    expect(r.advance(50, p)).toBe(true);
    expect(p.z).toBeCloseTo(10);
  });
});

describe('cast', () => {
  it('is deterministic, of the size asked, with distinct ids', () => {
    const a = placeholderCast(120, ['old_quarter'], 1), b = placeholderCast(120, ['old_quarter'], 1);
    expect(a).toEqual(b);
    expect(new Set(a.map((p) => p.id)).size).toBe(120);
    expect(a.every((p) => p.mark === 'invented')).toBe(true);
    const f = fillerCast(200, ['old_quarter', 'karum'], new Set(a.map((p) => p.name)), 2);
    expect(f.some((p) => a.some((q) => q.name === p.name))).toBe(false);
  });
});
