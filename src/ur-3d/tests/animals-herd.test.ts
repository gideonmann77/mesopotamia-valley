import { describe, expect, it } from 'vitest';
import { flockStep, type FlockMember } from '../src/animals/flock';
import { boltHeading, pickOpenHeading } from '../src/animals/flee';
import { newFollow, followStep, shorten } from '../src/animals/follow';
import { planAnimals, insidePolygon } from '../src/animals/population';
import type { Anchor, CityApi, District, WaterBody } from '../src/core/api';

const DT = 1 / 60;
const flock = (n: number, spread = 6): FlockMember[] => Array.from({ length: n }, (_, i) => ({
  x: Math.cos(i * 2.4) * spread * Math.sqrt(i / n), z: Math.sin(i * 2.4) * spread * Math.sqrt(i / n), vx: 0, vz: 0, fear: 0,
}));
const radius = (f: FlockMember[]) => {
  const cx = f.reduce((a, m) => a + m.x, 0) / f.length, cz = f.reduce((a, m) => a + m.z, 0) / f.length;
  return { cx, cz, r: Math.max(...f.map((m) => Math.hypot(m.x - cx, m.z - cz))) };
};

describe('flock', () => {
  it('walks to its goal together, without piling up', () => {
    const f = flock(14);
    for (let i = 0; i < 60 * 40; i++) flockStep(f, { goal: { x: 25, z: 0 }, pressure: [], walkable: () => true }, DT);
    const c = radius(f);
    expect(Math.hypot(c.cx - 25, c.cz)).toBeLessThan(6);
    expect(c.r).toBeLessThan(9);
    let min = 99;
    for (const a of f) for (const b of f) if (a !== b) min = Math.min(min, Math.hypot(a.x - b.x, a.z - b.z));
    expect(min).toBeGreaterThan(0.4);
  });
  it('is driven away by someone walking at it', () => {
    const f = flock(12);
    for (let i = 0; i < 60 * 8; i++) flockStep(f, { goal: null, pressure: [{ x: -10 + i * 0.03, z: 0, radius: 6, strength: 1 }], walkable: () => true }, DT);
    expect(radius(f).cx).toBeGreaterThan(5);
  });
  it('stays on walkable ground', () => {
    const f = flock(12, 3);
    const walkable = (x: number, z: number) => Math.abs(x) < 8 && Math.abs(z) < 5;
    for (let i = 0; i < 60 * 20; i++) {
      flockStep(f, { goal: { x: 40, z: 0 }, pressure: [{ x: -6, z: 0, radius: 9, strength: 2 }], walkable }, DT);
      for (const m of f) expect(walkable(m.x, m.z)).toBe(true);
    }
  });
});

describe('bolting', () => {
  it('runs directly away from the fright', () => {
    const y = boltHeading({ x: 5, z: 0 }, { x: 0, z: 0 }, 0);
    expect(-Math.sin(y)).toBeCloseTo(1, 5); // toward +X
    const n = boltHeading({ x: 0, z: -3 }, { x: 0, z: 0 }, 0);
    expect(-Math.cos(n)).toBeCloseTo(-1, 5);
  });
  it('swerves when the way is shut, still leading away', () => {
    const y = pickOpenHeading({ x: 0, z: 0 }, boltHeading({ x: 0, z: 0 }, { x: -3, z: 0 }, 0), (x, z) => !(x > 2 && Math.abs(z) < 2), 4);
    expect(y).not.toBeNull();
    const dx = -Math.sin(y!), dz = -Math.cos(y!);
    expect(dx * 4 > 2 && Math.abs(dz * 4) < 2).toBe(false);
    expect(dx).toBeGreaterThan(-0.2);
  });
  it('has nowhere to go in a closed pen', () => {
    expect(pickOpenHeading({ x: 0, z: 0 }, 0, () => false, 4)).toBeNull();
  });
});

describe('following a path (the whistle)', () => {
  it('trots along the points and stops short of the caller', () => {
    const f = newFollow([{ x: 0, y: 0, z: 0 }, { x: 20, y: 0, z: 0 }, { x: 20, y: 0, z: 30 }]);
    const p = { x: 0, z: 0, yaw: 0 };
    let t = 0;
    while (!f.done && t < 60) { followStep(p, f, 5, 2.5, DT); t += DT; }
    expect(f.done).toBe(true);
    expect(Math.hypot(p.x - 20, p.z - 30)).toBeLessThan(2.7);
    expect(t).toBeGreaterThan(7); expect(t).toBeLessThan(14);
  });
});

describe('shorten', () => {
  const P = (x: number, z: number) => ({ x, y: 0, z });
  it('does not go back to the first node when a later one is in view', () => {
    const pts = [P(-5, 0), P(5, 0), P(10, 0), P(10, 20), P(10, 40), P(10, 60), P(10, 80), P(10, 100)];
    // Sight only along one axis at a time.
    const clear = (a: { x: number; z: number }, b: { x: number; z: number }) => Math.abs(a.x - b.x) < 0.1 || Math.abs(a.z - b.z) < 0.1;
    const out = shorten(pts, P(0, 0), P(10, 92), clear);
    expect(out[0]).toEqual(P(10, 0));
    expect(out[out.length - 1]).toEqual(P(10, 92));
    expect(out.some((p) => p.z === 100)).toBe(false);
  });
});

// A small invented city for placement.
const sq = (x: number, z: number, r: number) => [{ x: x - r, z: z - r }, { x: x + r, z: z - r }, { x: x + r, z: z + r }, { x: x - r, z: z + r }];
const district = (id: string, kind: District['kind'], x: number, z: number, r: number): District => ({ id, name: id, kind, outline: sq(x, z, r), blurb: '' });
const anchor = (id: string, kind: Anchor['kind'], x: number, z: number, what?: string): Anchor => ({ id, kind, x, y: 0, z, rot: 0, district: 'q', what });
const pond: WaterBody = { id: 'pond', kind: 'pool', outline: sq(0, 200, 20), level: -0.8, depth: 2 };
const anchors = [
  ...Array.from({ length: 12 }, (_, i) => anchor(`h${i}`, 'hitch', i * 5, 0)),
  ...Array.from({ length: 8 }, (_, i) => anchor(`r${i}`, 'prop_cluster', i * 9, 40, 'rubbish')),
];
const city = {
  plan: { seed: 1740, extent: 600, districts: [district('q', 'quarter', 0, 0, 100), district('f', 'fields', 300, 0, 120)], buildings: [], water: [pond], anchors, wall: { line: [], gates: [], breaches: [], height: 8, thickness: 25 } },
  heightAt: () => 0, topAt: () => 0, buildingAt: () => -1, buildingsNear: () => [],
  walkable: (x: number, z: number) => !insidePolygon(x, z, pond.outline),
  waterAt: (x: number, z: number) => (insidePolygon(x, z, pond.outline) ? pond : null),
  districtAt: (x: number) => (x > 180 ? 'f' : 'q'),
  randomStreetPoint: (r: () => number) => ({ x: (r() - 0.5) * 100, y: 0, z: (r() - 0.5) * 100 }),
  anchors: (k?: string) => anchors.filter((a) => !k || a.kind === k),
} as unknown as CityApi;

describe('population', () => {
  it('is the same every time', () => {
    expect(planAnimals(city)).toEqual(planAnimals(city));
  });
  it('ties a donkey at every hitching post', () => {
    const p = planAnimals(city);
    const tied = p.animals.filter((a) => a.kind === 'donkey' && a.tether);
    expect(tied.length).toBeGreaterThanOrEqual(12);
    for (const h of anchors.filter((a) => a.kind === 'hitch')) {
      expect(tied.some((a) => Math.hypot(a.tether!.x - h.x, a.tether!.z - h.z) < 0.01)).toBe(true);
    }
  });
  it('puts flocks in the fields, dogs and pigs at the rubbish, water birds at the water, doves about', () => {
    const p = planAnimals(city);
    const sheep = p.animals.filter((a) => a.kind === 'sheep');
    expect(sheep.length).toBeGreaterThan(10);
    expect(sheep.filter((a) => a.x > 180).length).toBeGreaterThan(8);
    expect(p.animals.some((a) => a.kind === 'dog')).toBe(true);
    expect(p.animals.some((a) => a.kind === 'pig')).toBe(true);
    const wet = p.animals.filter((a) => a.kind === 'duck' || a.kind === 'goose');
    expect(wet.length).toBeGreaterThan(3);
    for (const a of wet) expect(Math.hypot(a.x, a.z - 200)).toBeLessThan(40);
    expect(p.birds.length).toBeGreaterThan(0);
    expect(p.animals.filter((a) => a.kind === 'ox').length % 2).toBe(0);
  });
  it('stands land animals on walkable ground', () => {
    for (const a of planAnimals(city).animals) if (a.kind !== 'duck') expect(city.walkable(a.x, a.z), a.kind).toBe(true);
  });
  it('copes with an empty city', () => {
    const none = { ...city, plan: { ...city.plan, districts: [], water: [], anchors: [] }, anchors: () => [] } as unknown as CityApi;
    expect(() => planAnimals(none)).not.toThrow();
  });
});
