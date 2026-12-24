import { beforeAll, describe, expect, it } from 'vitest';
import { theCity } from './jobs-fake';
import { placeReadings, type Spot } from '../src/prose/place';
import { READINGS } from '../src/prose/data/readings';
import type { CityApi } from '../src/core/api';

let city: CityApi, spots: Spot[];
beforeAll(() => { city = theCity(); spots = placeReadings(city, READINGS); });

describe('things to read lie where they say', () => {
  it('finds a spot for every one', () => {
    const got = new Set(spots.map((s) => s.reading.id));
    expect(READINGS.filter((r) => !got.has(r.id)).map((r) => `${r.where}: ${r.text.slice(0, 30)}`)).toEqual([]);
  });
  it('is the same every time', () => expect(placeReadings(city, READINGS)).toEqual(spots));
  it('puts each on an outer wall, a roof or open ground', () => {
    for (const s of spots) {
      const why = `${s.reading.trigger} at ${s.x.toFixed(1)},${s.z.toFixed(1)}`;
      if (s.on === 'wall') {
        const b = city.plan.buildings[s.building!]!, dx = s.x - b.x, dz = s.z - b.z, c = Math.cos(b.rot), n = Math.sin(b.rot);
        const lx = Math.abs(dx * c - dz * n), lz = Math.abs(dx * n + dz * c);
        expect(Math.min(Math.abs(lx - b.hx), Math.abs(lz - b.hz)), why).toBeLessThan(0.35);
        expect(city.walkable(s.x + s.nx * 0.9, s.z + s.nz * 0.9), why).toBe(true);
      } else if (s.reading.trigger.startsWith('read:roof:')) {
        expect(city.buildingAt(s.x, s.z), why).toBe(s.building);
        expect(Math.abs(s.y - city.topAt(s.x, s.z)), why).toBeLessThan(0.6);
      } else {
        expect(city.walkable(s.x, s.z), why).toBe(true);
        expect(Math.abs(s.y - city.heightAt(s.x, s.z)), why).toBeLessThan(0.01);
      }
    }
  });
  it('gives each named place and quarter what belongs to it', () => {
    for (const s of spots) {
      const m = /:(place\.\w+)$/.exec(s.reading.trigger), q = /@(\w+)$/.exec(s.reading.trigger) ?? /^read:(?:street|field):(\w+)$/.exec(s.reading.trigger);
      if (q && s.on === 'wall') expect(city.plan.buildings[s.building!]!.district).toBe(q[1]);
      if (m) {
        const own = city.plan.buildings.filter((b) => b.place === m[1]), l = city.plan.landmarks.find((x) => x.place === m[1]) ?? city.plan.anchors.find((x) => x.place === m[1]);
        if (own.length) expect(own.map((b) => b.id), s.reading.trigger).toContain(s.building);
        else expect(Math.hypot(l!.x - s.x, l!.z - s.z), s.reading.trigger).toBeLessThan(90);
      }
    }
  });
});
