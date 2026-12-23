import { describe, expect, it } from 'vitest';
import type { Building } from '../src/core/api';
import { NpcSystem } from '../src/npc/mind/system';
import { fakeGame, nullBodies, person, type FakeGame } from './npc-fakes';

/** People at home: in their courts, on their roofs, and when a stranger stands in the house. */
const DT = 1 / 60;
const HOUSE = 44; // centre (-10, -10): lanes on both sides
const put = (g: FakeGame, x: number, z: number, y = 0) => { Object.assign(g.me.position, { x, y, z }); };

async function world(o: { hour: number; people?: number; away?: boolean; sex?: 'm' | 'f' }) {
  const people = Array.from({ length: o.people ?? 3 }, (_, i) => person({ id: `r${i}`, home: `place.b${HOUSE}`, looks: { sex: o.sex ?? (i ? 'f' : 'm'), age: 'adult' }, awayUntil: o.away ? 99 : undefined, schedule: (['dawn', 'morning', 'midday', 'afternoon', 'evening', 'night'] as const).map((watch) => ({ watch, at: 'home' })) }));
  const game = fakeGame({ hour: o.hour, people });
  const c = game.city as any, b: Building = c.plan.buildings[HOUSE], k = (b.court = { ox: 0, oz: 0, hx: 3, hz: 2.5 }), top = c.topAt;
  c.topAt = (x: number, z: number) => (Math.abs(x - b.x) < k.hx && Math.abs(z - b.z) < k.hz ? b.baseY : top(x, z));
  const ray = (game.physics as any).raycast; // walls, but not within the house
  (game.physics as any).raycast = (o: any, d: any, l: number) => { const n = Math.hypot(d.x, d.y, d.z) || 1; return c.buildingAt(o.x, o.z) === HOUSE && c.buildingAt(o.x + (d.x / n) * l, o.z + (d.z / n) * l) === HOUSE ? null : ray(o, d, l); };
  put(game, b.x, b.z + 30);
  const sys = new NpcSystem({ bodies: nullBodies, fill: 0, guards: false, placeholder: 0 });
  await sys.init(game);
  // Kept at home today by a bruise, so that chance does not send them out.
  for (const a of sys.list) { a.hurtDay = 1; a.where = 'home'; a.position.x = a.home.x; a.position.z = a.home.z; sys.goIn(a); }
  const step = (s: number, each?: () => void) => { for (let i = 0; i < s * 60; i++) { each?.(); (game.clock as any).advance(DT); sys.fixedUpdate(DT); (game as any).tick++; } };
  const out = () => sys.list.filter((a) => !a.indoors);
  return { game, sys, step, b, out };
}

describe('a stranger in the court', () => {
  it('knows who lives there', async () => {
    const w = await world({ hour: 10 });
    expect(w.sys.residentsOf(HOUSE)).toHaveLength(3);
    expect(w.sys.residentsOf(HOUSE + 1)).toHaveLength(0);
  });
  it('one or two of those at home come out to him, in the court, and see him', async () => {
    const w = await world({ hour: 10 });
    put(w.game, w.b.x + 1, w.b.z); w.step(1);
    const before = w.out().length;
    w.step(3);
    const o = w.out();
    expect(o.length).toBeGreaterThan(before);
    expect(o.length).toBeLessThanOrEqual(2);
    for (const a of o) { expect(Math.abs(a.position.x - w.b.x)).toBeLessThan(3); expect(Math.abs(a.position.z - w.b.z)).toBeLessThan(2.5); expect(a.active).toBe(true); }
    expect(o.some((a) => w.sys.canSee(a.id, w.game.me.position))).toBe(true);
    w.game.events.emit('crime', { kind: 'trespass', at: { ...w.game.me.position }, victim: o[0]!.id });
    expect(w.game.log.filter((l) => l.type === 'crime-witnessed')).toHaveLength(1);
  });
  it('nobody comes in an empty house', async () => {
    const w = await world({ hour: 10, people: 0 });
    put(w.game, w.b.x, w.b.z); w.step(10);
    expect(w.out()).toHaveLength(0);
  });
  it('by night they sleep on until there is a noise', async () => {
    const w = await world({ hour: 1 });
    put(w.game, w.b.x, w.b.z); w.step(8);
    const quiet = w.out().filter((a) => !a.yard?.roof).length;
    expect(quiet).toBe(0);
    w.game.events.emit('noise', { at: { ...w.game.me.position }, radius: 12, kind: 'crash' }); w.step(2);
    expect(w.out().filter((a) => !a.yard?.roof).length).toBeGreaterThan(0);
  });
  it('they go in again when he has gone, and nobody is left in a wall', async () => {
    const w = await world({ hour: 10 });
    put(w.game, w.b.x, w.b.z); w.step(4);
    expect(w.out().length).toBeGreaterThan(0);
    put(w.game, w.b.x + 200, w.b.z + 200); w.step(25);
    expect(w.sys.list.filter((a) => a.yard && !a.yard.idle)).toHaveLength(0);
  });
  it('a robbed man follows him out by the door', async () => {
    const w = await world({ hour: 10, people: 1 });
    const a = w.sys.list[0]!;
    (a as any).brave = 1;
    put(w.game, w.b.x, w.b.z); w.step(4);
    expect(a.yard).toBeTruthy();
    w.sys.order(a.id, { kind: 'chase', target: 'player' });
    put(w.game, w.b.x, w.b.z + 10); w.step(5);
    expect(a.yard).toBeNull();
    expect(w.game.city.walkable(a.position.x, a.position.z)).toBe(true);
  });
});

describe('at home', () => {
  it('some are in their courts by day and on their roofs at dusk, always at the height of what they stand on', async () => {
    let court = 0, roof = 0;
    for (const hour of [9, 11, 14, 16, 18.2, 19, 19.6]) {
      const w = await world({ hour, people: 8 });
      put(w.game, w.b.x, w.b.z + 12);
      w.step(20, () => { for (const a of w.out()) if (a.yard && Math.abs(a.position.y - w.game.city.topAt(a.position.x, a.position.z)) > 0.5) throw new Error(`in a wall at ${hour}`); });
      const y = w.out().filter((a) => a.yard?.idle);
      expect(y.length).toBeLessThanOrEqual(8);
      if (hour < 17) { court += y.filter((a) => !a.yard!.roof).length; expect(y.filter((a) => a.yard!.roof)).toHaveLength(0); } else roof += y.filter((a) => a.yard!.roof).length;
    }
    expect(court).toBeGreaterThan(0);
    expect(roof).toBeGreaterThan(0);
  });
});
