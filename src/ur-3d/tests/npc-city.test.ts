import { beforeAll, describe, expect, it } from 'vitest';
import type { CityApi, PersonData } from '../src/core/api';
import { NpcSystem } from '../src/npc/mind/system';
import type { Agent } from '../src/npc/mind/agent';
import people from '../src/content/data/people.json';
import { generatePlan } from '../src/city/plan';
import { createCityApi } from '../src/city/queries';
import { fakeGame, nullBodies, type FakeGame } from './npc-fakes';

/** The whole cast in the real city, with nothing drawn. */
const DT = 1 / 60;
let city: CityApi;
beforeAll(() => { city = createCityApi(generatePlan(1740)); });

async function world(hour: number) {
  const game = fakeGame({ people: people as unknown as PersonData[], hour, day: 2 });
  (game as any).city = city;
  game.physics.raycast = () => null;
  const sys = new NpcSystem({ bodies: nullBodies });
  await sys.init(game);
  const step = (n: number) => { for (let i = 0; i < n; i++) { (game.clock as any).advance(DT); sys.fixedUpdate(DT); (game as any).tick++; } };
  return { game, sys, step, all: sys.all as unknown as Agent[] };
}
const go = (g: FakeGame, p: { x: number; z: number }) => Object.assign(g.me.position, { x: p.x, y: city.heightAt(p.x, p.z), z: p.z });

describe('the cast in the city of Ur', () => {
  it('is at home at night, at its posts by day, and nobody stands in a wall, in the water or among the goods of a stall', async () => {
    const w = await world(9.5);
    go(w.game, { x: 412, z: 330 });
    let bad = 0, n = 0; const who = new Map<string, string>();
    for (let i = 0; i < 90; i++) {
      w.step(40);
      for (const a of w.all) if (a.active && !a.indoors) { n++; if (a.yard ? Math.abs(a.position.y - city.topAt(a.position.x, a.position.z)) > 0.3 : !city.walkable(a.position.x, a.position.z) || w.sys.stallAt(a.position.x, a.position.z, -0.1)) { bad++; who.set(a.name, `${a.role} ${a.where} ${a.position.x.toFixed(1)},${a.position.z.toFixed(1)}`); } }
    }
    expect(w.all.length).toBeGreaterThanOrEqual(300);
    expect(bad / n, [...who].slice(0, 5).join('; ')).toBeLessThan(0.002);
    expect(w.all.filter((a) => !a.indoors).length).toBeGreaterThan(w.all.length * 0.5);
    w.game.clock.set(3, 1); w.step(60);
    expect(w.all.filter((a) => !a.indoors).length).toBeLessThan(w.all.length * 0.15);
  }, 60000);

  it('every stall has its keeper behind it by day', async () => {
    const w = await world(9.5), stalls = city.plan.anchors.filter((a) => a.kind === 'stall');
    expect(stalls.length).toBeGreaterThan(40);
    for (const h of [9.5, 12.5, 15]) {
      w.game.clock.set(2, h); w.step(90);
      const alone = stalls.filter((q) => !w.all.some((a) => !a.indoors && a.where === 'work' && Math.hypot(a.position.x - q.x, a.position.z - q.z) < 1.9));
      expect(alone.map((q) => q.id), `${h}: ${alone.length} of ${stalls.length} stand alone`).toEqual([]);
    }
  }, 60000);

  it('after dark nobody under age is out, and by midnight only the watch and the soldiers at their posts', async () => {
    const w = await world(9.5);
    go(w.game, { x: 412, z: 330 });
    // The evening lived through, not jumped into: 48 game seconds to the second.
    w.game.clock.set(2, 17.2);
    w.step(60 * 75 * 2);
    const kids = w.all.filter((a) => !a.indoors && a.looks.age === 'child');
    expect(kids.map((a) => a.name), `at ${w.game.clock.hour}`).toEqual([]);
    w.step(60 * 75 * 4.8);
    const out = w.all.filter((a) => !a.indoors), folk = out.filter((a) => a.role !== 'watch' && a.role !== 'soldier');
    expect(folk.map((a) => `${a.name} ${a.role} ${a.where} ${a.phase}`), `at ${w.game.clock.hour}`).toEqual([]);
    expect(out.length).toBeGreaterThan(8);
    const near = out.filter((a) => ['old_quarter', 'east_quarter'].includes(city.districtAt(a.position.x, a.position.z) ?? ''));
    expect(near.length).toBeLessThan(10);
  }, 120000);

  it('people are found where the player goes, in every quarter', async () => {
    const w = await world(10);
    const seen: Record<string, number> = {};
    for (const d of ['old_quarter', 'east_quarter', 'clergy_quarter', 'north_quarter', 'west_quarter', 'south_quarter', 'karum', 'precinct']) {
      const k = city.plan.nodes.filter((q) => q.district === d), n = [0.2, 0.5, 0.8].map((f) => {
        go(w.game, k[Math.floor(k.length * f)]!); w.step(60 * 30);
        return w.sys.near(w.game.me.position, 60).length;
      });
      seen[d] = (n[0]! + n[1]! + n[2]!) / 3;
    }
    for (const v of Object.values(seen)) expect(v, JSON.stringify(seen)).toBeGreaterThanOrEqual(5);
  }, 120000);

  it('those who walk get where they are going', async () => {
    const w = await world(9.5);
    go(w.game, { x: 412, z: 330 }); w.step(60);
    const track = new Map<number, { x: number; z: number; still: number }>();
    for (let i = 0; i < 60; i++) {
      w.step(60);
      for (const a of w.all) {
        if (!a.active || a.state !== 'walking') { track.delete(a.id); continue; }
        const l = track.get(a.id);
        if (l && Math.hypot(l.x - a.position.x, l.z - a.position.z) < 0.2) l.still++; else track.set(a.id, { x: a.position.x, z: a.position.z, still: 0 });
      }
    }
    const stuck = [...track].filter(([, l]) => l.still > 12).map(([id]) => w.all.find((a) => a.id === id)!);
    expect(stuck.length, stuck.map((a) => `${a.name} ${a.where} ${JSON.stringify(a.position)}`).join('; ')).toBeLessThanOrEqual(1);
  }, 60000);
});
