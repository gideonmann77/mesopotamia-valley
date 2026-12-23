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
  const t0 = performance.now(); await sys.init(game); if (process.env.NPC_LOG) console.log('init ms', performance.now() - t0);
  const step = (n: number) => { for (let i = 0; i < n; i++) { (game.clock as any).advance(DT); sys.fixedUpdate(DT); (game as any).tick++; } };
  return { game, sys, step, all: sys.all as unknown as Agent[] };
}
const go = (g: FakeGame, p: { x: number; z: number }) => Object.assign(g.me.position, { x: p.x, y: city.heightAt(p.x, p.z), z: p.z });

describe('the cast in the city of Ur', () => {
  it('is at home at night, at its posts by day, and nobody stands in a wall or in the water', async () => {
    const w = await world(9.5);
    go(w.game, { x: 412, z: 330 });
    let bad = 0, n = 0; const who = new Map<string, string>();
    const cost: number[] = [];
    for (let i = 0; i < 90; i++) {
      const t0 = performance.now(); w.step(40); cost.push((performance.now() - t0) / 40);
      for (const a of w.all) if (a.active && !a.indoors) { n++; if (!city.walkable(a.position.x, a.position.z)) { bad++; who.set(a.name, `${a.role} ${a.where} ${a.position.x.toFixed(1)},${a.position.z.toFixed(1)}`); } }
    }
    cost.sort((a, b) => a - b);
    if (process.env.NPC_LOG) console.log(`cost median ${cost[45]!.toFixed(3)} max ${cost[89]!.toFixed(3)} ms; bad ${bad}/${n}`, [...who].slice(0, 10), `out ${w.all.filter((a) => !a.indoors).length}/${w.all.length}`);
    expect(w.all.length).toBeGreaterThanOrEqual(300);
    expect(bad / n).toBeLessThan(0.002);
    expect(w.all.filter((a) => !a.indoors).length).toBeGreaterThan(w.all.length * 0.5);
    w.game.clock.set(3, 1); w.step(60);
    expect(w.all.filter((a) => !a.indoors).length).toBeLessThan(w.all.length * 0.15);
  }, 60000);

  it('people are found where the player goes, in every quarter', async () => {
    const w = await world(10);
    const seen: Record<string, number> = {};
    for (const d of ['old_quarter', 'east_quarter', 'clergy_quarter', 'north_quarter', 'west_quarter', 'south_quarter', 'karum', 'precinct']) {
      const k = city.plan.nodes.filter((q) => q.district === d), p = k[Math.floor(k.length / 2)]!;
      go(w.game, p); w.step(60 * 40);
      seen[d] = w.sys.near(w.game.me.position, 60).length;
    }
    if (process.env.NPC_LOG) console.log('within 60 m', seen);
    for (const v of Object.values(seen)) expect(v).toBeGreaterThanOrEqual(3);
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
    if (process.env.NPC_LOG) console.log('stuck', stuck.map((a) => [a.name, a.role, a.where, a.phase, a.position, a.stop, a.stuckN]));
    expect(stuck.length).toBeLessThanOrEqual(1);
  }, 60000);
});
