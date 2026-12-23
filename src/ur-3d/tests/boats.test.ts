import { describe, expect, it } from 'vitest';
import { newBoat, stepBoat, landing, type BoatWater } from '../src/boats/sim';
import { planBoats } from '../src/boats/placement';
import { boatParts } from '../src/boats/models';
import type { Anchor, CityApi } from '../src/core/api';

const DT = 1 / 60;
const sea: BoatWater = { at: () => ({ level: 0, fx: 0, fz: 0 }) };
const river: BoatWater = { at: () => ({ level: 0, fx: 0, fz: 0.6 }) }; // flows south (+Z)
/** A canal running north-south, 8 m wide. */
const canal: BoatWater = { at: (x) => (Math.abs(x) < 4 ? { level: -0.8, fx: 0, fz: 0 } : null) };
const go = (b: ReturnType<typeof newBoat>, sec: number, push: number, steer: number, w: BoatWater) => {
  const ev: string[] = [];
  for (let i = 0; i < sec / DT; i++) ev.push(...stepBoat(b, push, steer, w, DT));
  return ev;
};

describe('poling', () => {
  it('makes 4.5 m/s down the river and 2 m/s up it', () => {
    const down = newBoat('reed_boat', 0, 0, Math.PI);
    go(down, 12, 1, 0, river);
    let z = down.z; go(down, 4, 1, 0, river);
    expect((down.z - z) / 4).toBeGreaterThan(4.1); expect((down.z - z) / 4).toBeLessThan(4.9);
    const up = newBoat('reed_boat', 0, 0, 0);
    go(up, 12, 1, 0, river);
    z = up.z; go(up, 4, 1, 0, river);
    expect((z - up.z) / 4).toBeGreaterThan(1.7); expect((z - up.z) / 4).toBeLessThan(2.3);
  });
  it('keeps its way when the pole is lifted, then loses it', () => {
    const b = newBoat('reed_boat', 0, 0, 0);
    go(b, 6, 1, 0, sea);
    const z0 = b.z; go(b, 1.5, 0, 0, sea);
    expect(z0 - b.z).toBeGreaterThan(2);
    go(b, 25, 0, 0, sea);
    expect(Math.hypot(b.vx, b.vz)).toBeLessThan(0.1);
  });
  it('drifts with the current when idle', () => {
    const b = newBoat('coracle', 0, 0, 0);
    go(b, 20, 0, 0, river);
    expect(b.vz).toBeCloseTo(0.6, 1);
  });
  it('turns right for steer +1; a reed boat turns better with way on, a coracle spins on the spot', () => {
    const still = newBoat('reed_boat', 0, 0, 0); go(still, 2, 0, 1, sea);
    const moving = newBoat('reed_boat', 0, 0, 0); go(moving, 4, 1, 0, sea); const y0 = moving.yaw; go(moving, 2, 1, 1, sea);
    expect(still.yaw).toBeLessThan(0);
    expect(moving.yaw - y0).toBeLessThan(still.yaw);
    const cor = newBoat('coracle', 0, 0, 0); go(cor, 2, 0, 1, sea);
    expect(cor.yaw).toBeLessThan(still.yaw);
  });
  it('a cargo boat is slower to gather way than a reed boat', () => {
    const a = newBoat('reed_boat', 0, 0, 0), b = newBoat('cargo_boat', 0, 0, 0);
    go(a, 1, 1, 0, sea); go(b, 1, 1, 0, sea);
    expect(Math.abs(b.vz)).toBeLessThan(Math.abs(a.vz) * 0.7);
  });
});

describe('banks', () => {
  it('slides along the bank and never leaves the water', () => {
    const b = newBoat('reed_boat', 0, 0, -0.35);
    for (let i = 0; i < 60 * 14; i++) { stepBoat(b, 1, 0, canal, DT); expect(Math.abs(b.x)).toBeLessThan(4); }
    expect(b.z).toBeLessThan(-20);
  });
  it('stops when run square at the bank', () => {
    const b = newBoat('coracle', 0, 0, -Math.PI / 2);
    const ev = go(b, 5, 1, 0, canal);
    expect(ev).toContain('bump');
    expect(Math.abs(b.vx)).toBeLessThan(0.4);
    expect(b.x).toBeLessThan(4);
  });
  it('a stranded boat can be pushed back toward the water', () => {
    const b = newBoat('reed_boat', 3.9, 0, 0);
    go(b, 6, 1, 0, canal);
    expect(b.z).toBeLessThan(-5);
  });
});

describe('landing', () => {
  it('finds dry ground beside the boat', () => {
    const p = landing({ x: 2.4, z: 0, yaw: 0, half: 0.9 }, (x) => Math.abs(x) >= 4);
    expect(p).not.toBeNull();
    expect(Math.abs(p!.x)).toBeGreaterThanOrEqual(4);
    expect(Math.hypot(p!.x - 2.4, p!.z)).toBeLessThanOrEqual(3 + 0.9 + 0.01);
  });
  it('finds none in open water', () => {
    expect(landing({ x: 0, z: 0, yaw: 0, half: 0.9 }, () => false)).toBeNull();
  });
});

describe('placement', () => {
  const m = (id: string, x: number, district: string, what?: string): Anchor => ({ id, kind: 'mooring', x, y: 0, z: 0, rot: 0, district, what });
  const list = [m('a', 0, 'karum_quay'), m('b', 20, 'marsh'), m('c', 40, 'marsh', 'coracle'), m('d', 60, 'north_harbour'), m('e', 80, 'north_harbour', 'cargo_boat'), m('f', 100, 'river', 'reed_boat')];
  const city = { plan: { seed: 1740, districts: [{ id: 'karum_quay', kind: 'quay', outline: [] }] }, anchors: () => list, waterAt: () => ({ level: -0.8, depth: 2 }), heightAt: () => -2 } as unknown as CityApi;
  it('puts one boat at each mooring, by what and by district, the same every time', () => {
    const p = planBoats(city);
    expect(p).toEqual(planBoats(city));
    expect(p.length).toBe(list.length);
    expect(p[0]!.kind).toBe('cargo_boat');
    expect(p[2]!.kind).toBe('coracle');
    expect(p[4]!.kind).toBe('cargo_boat');
    expect(p[5]!.kind).toBe('reed_boat');
    expect(p[1]!.kind).not.toBe('cargo_boat');
  });
});

describe('mooring off a sloping bank', () => {
  it('floats the hull clear of the mud, whatever the polygon says', () => {
    // Water polygon to x < 0, but the bed only drops below the keel beyond x = -3.
    const bank = { plan: { seed: 1740, districts: [] }, anchors: () => [{ id: 'a', kind: 'mooring', x: -0.5, y: 0, z: 0, rot: 0, district: 'm', what: 'coracle' }], waterAt: (x: number) => (x < 0 ? { level: -0.8, depth: 2 } : null), heightAt: (x: number) => -0.8 + (x + 2.5) * 0.4 } as unknown as CityApi;
    expect(planBoats({ ...bank, anchors: () => [{ id: 'q', kind: 'mooring', x: 1.5, y: 0, z: 0, rot: 0, district: 'm', what: 'cargo_boat' }] } as unknown as CityApi)[0]!.beached).toBe(false);
    const p = planBoats(bank)[0]!;
    expect(p.beached).toBe(false);
    expect(bank.heightAt(p.x + 0.9, p.z)).toBeLessThan(-0.8);
  });
});

describe('boat models', () => {
  for (const k of ['coracle', 'reed_boat', 'cargo_boat', 0, 1, 2] as const) it(`${k}: right side out, within budget`, () => {
    let tris = 0;
    for (const [name, g] of Object.entries(boatParts(k))) {
      const P = g!.attributes.position!, N = g!.attributes.normal!, I = g!.index!;
      let good = 0;
      for (let i = 0; i < I.count; i += 3) {
        const a = I.getX(i), q = I.getX(i + 1), c = I.getX(i + 2);
        const ux = P.getX(q) - P.getX(a), uy = P.getY(q) - P.getY(a), uz = P.getZ(q) - P.getZ(a), vx = P.getX(c) - P.getX(a), vy = P.getY(c) - P.getY(a), vz = P.getZ(c) - P.getZ(a);
        if ((uy * vz - uz * vy) * N.getX(a) + (uz * vx - ux * vz) * N.getY(a) + (ux * vy - uy * vx) * N.getZ(a) >= -1e-9) good++;
      }
      tris += I.count / 3;
      expect(good / (I.count / 3), name).toBeGreaterThan(0.85);
    }
    expect(tris).toBeLessThan(13000);
  });
  it('the reed boat is hollow side up and points its prow to -Z', () => {
    const g = boatParts('reed_boat').reed!; g.computeBoundingBox();
    expect(g.boundingBox!.max.y).toBeGreaterThan(1); expect(-g.boundingBox!.min.z).toBeGreaterThan(2);
  });
});
