import { describe, expect, it } from 'vitest';
import type { Building, Vec3 } from '../src/core/api';
import { createEventBus } from '../src/core/events';
import { classifyAt, ZonesSystem } from '../src/play/zones';

/** One house at the origin (16 × 12 m, court 6 × 4), a home, a tavern, a ruin, a temple and the ziggurat. */
const b = (id: number, x: number, over: Partial<Building> = {}): Building => ({
  id, kind: 'house', district: 'old_quarter', x, z: 0, hx: 8, hz: 6, rot: 0, baseY: 1, height: 3.5, storeys: 1,
  court: { ox: 1, oz: 0, hx: 3, hz: 2 }, doors: [{ x, z: 6, facing: -Math.PI / 2, width: 1, open: true }], seed: 1, access: 'private', ...over,
});
const buildings = [
  b(0, 0), b(1, 40), b(2, 80, { kind: 'tavern', access: 'public' }), b(3, 120, { kind: 'ruin', ruined: true }),
  b(4, 160, { kind: 'temple', access: 'sacred', district: 'precinct' }), b(5, 200, { kind: 'chapel', access: 'sacred' }),
  b(6, 300, { kind: 'ziggurat', access: 'sacred', district: 'precinct', hx: 31.25, hz: 21.5, baseY: 10, height: 19.6, court: undefined }),
  b(7, 240, { kind: 'temple', access: 'sacred' }),
];
const city: any = {
  plan: { buildings, home: 1 },
  buildingAt: (x: number, z: number) => buildings.findIndex((q) => Math.abs(x - q.x) <= q.hx && Math.abs(z - q.z) <= q.hz),
};
const at = (x: number, y: number, z = 0): Vec3 => ({ x, y, z });

describe('where one may not be (play.md §5)', () => {
  it('a house court and its rooms, at any hour', () => {
    expect(classifyAt(city, at(1, 1), false)).toMatchObject({ kind: 'trespass', building: 0, part: 'court' });
    expect(classifyAt(city, at(-5, 1), false)).toMatchObject({ kind: 'trespass', building: 0, part: 'inside' });
  });
  it('a private roof by night only', () => {
    expect(classifyAt(city, at(-5, 4.5), false)).toBeNull();
    expect(classifyAt(city, at(-5, 4.5), true)).toMatchObject({ kind: 'trespass', part: 'roof' });
  });
  it('not on the doorstep, in the street, at home, in a tavern or a ruin', () => {
    expect(classifyAt(city, at(0, 1, 5.8), true)).toBeNull();
    expect(classifyAt(city, at(0, 1, 9), true)).toBeNull();
    for (const x of [40, 80, 120]) for (const y of [1, 4.5]) expect(classifyAt(city, at(x, y), true)).toBeNull();
  });
  it('the closed houses of the precinct always; a quarter temple when it is shut for the night; a chapel never', () => {
    expect(classifyAt(city, at(160, 1), false)).toMatchObject({ kind: 'sacrilege', building: 4 });
    expect(classifyAt(city, at(240, 1), false)).toBeNull();
    expect(classifyAt(city, at(240, 1), true)).toMatchObject({ kind: 'sacrilege' });
    expect(classifyAt(city, at(200, 1), true)).toBeNull();
  });
  it('the ziggurat stair and stages, but not the terrace at its foot', () => {
    expect(classifyAt(city, at(300, 10, -50), false)).toBeNull();
    expect(classifyAt(city, at(300, 15, -40), false)).toMatchObject({ kind: 'sacrilege', part: 'stair' });
    expect(classifyAt(city, at(325, 15, -22.8), false)).toMatchObject({ kind: 'sacrilege', part: 'stair' });
    expect(classifyAt(city, at(300, 21, 0), false)).toMatchObject({ kind: 'sacrilege', part: 'stage' });
    expect(classifyAt(city, at(345, 15, 0), false)).toBeNull();
  });
  it('what the monuments say about a place goes before the plan', () => {
    expect(classifyAt({ ...city, zoneAt: () => 'open' }, at(160, 1), false)).toBeNull();
    expect(classifyAt({ ...city, zoneAt: (p: Vec3) => (p.x > 500 ? 'closed' : null) }, at(600, 0), false)).toMatchObject({ kind: 'sacrilege' });
  });
});

function world() {
  const events = createEventBus(), crimes: any[] = [], said: string[] = [];
  events.on('crime', (e) => crimes.push(e));
  const men: any[] = [], me = { position: at(0, 1, 9), eye: at(0, 2.6, 9), visibility: 1, mode: 'foot' };
  const game: any = {
    events, city, player: me, night: false, clock: { isNight: () => game.night },
    npcs: {
      near: (p: Vec3, r: number, f?: any) => men.filter((n) => Math.hypot(n.position.x - p.x, n.position.z - p.z) <= r && (!f || f(n))),
      canSee: (id: number) => !!men.find((n) => n.id === id)?.sees, residentsOf: (i: number) => men.filter((n) => n.home === i),
      say: (_: number, t: string) => said.push(t),
    },
  };
  const z = new ZonesSystem(); z.init(game);
  return { game, men, me, crimes, said, go: (p: Vec3) => { me.position = p; }, run: (s: number) => { for (let i = 0; i < s * 60; i++) z.fixedUpdate(1 / 60); } };
}
const man = (id: number, x: number, o = {}) => ({ id, role: 'townsperson', active: true, state: 'idle', position: at(x, 1), sees: true, ...o });

describe('being caught there', () => {
  it('cutting across a court is forgiven', () => {
    const w = world(); w.men.push(man(1, 2)); w.go(at(1, 1)); w.run(2); w.go(at(0, 1, 9)); w.run(2);
    expect(w.crimes).toEqual([]);
  });
  it('staying is a crime once, against one who lives there', () => {
    const w = world(); w.men.push(man(1, 2), man(2, 3, { home: 0 })); w.go(at(1, 1)); w.run(12);
    expect(w.crimes).toHaveLength(1);
    expect(w.crimes[0]).toMatchObject({ kind: 'trespass', victim: 2, at: { x: 1 } });
  });
  it('waits for somebody to come, and is told on leaving if nobody did', () => {
    const w = world(); w.go(at(1, 1)); w.run(6);
    expect(w.crimes).toHaveLength(0);
    w.men.push(man(1, 2)); w.run(1);
    expect(w.crimes).toHaveLength(1);
    const v = world(); v.go(at(1, 1)); v.run(6); v.go(at(0, 1, 9)); v.run(1);
    expect(v.crimes).toHaveLength(1);
  });
  it('is armed again half a minute after he has gone', () => {
    const w = world(); w.men.push(man(1, 2)); w.go(at(1, 1)); w.run(4); w.go(at(0, 1, 9)); w.run(10); w.go(at(1, 1)); w.run(4);
    expect(w.crimes).toHaveLength(1);
    w.go(at(0, 1, 9)); w.run(31); w.go(at(1, 1)); w.run(4);
    expect(w.crimes).toHaveLength(2);
  });
  it('a doorkeeper warns before he cries out', () => {
    const w = world(); w.men.push(man(1, 162, { role: 'watch' })); w.go(at(160, 1)); w.run(1);
    expect(w.said).toEqual(["Stand back. This is the god's house."]);
    expect(w.crimes).toHaveLength(0);
    w.run(4);
    expect(w.crimes).toHaveLength(1);
    expect(w.crimes[0].kind).toBe('sacrilege');
    expect(w.said).toHaveLength(1);
  });
  it('one who heeds the warning has done nothing', () => {
    const w = world(); w.men.push(man(1, 162, { role: 'watch' })); w.go(at(160, 1)); w.run(1); w.go(at(160, 1, 12)); w.run(5);
    expect(w.crimes).toEqual([]);
  });
  it('nothing is held against a man who is being led off or lies in his bed', () => {
    const w = world(); w.men.push(man(1, 2)); (w.me as any).mode = 'seized'; w.go(at(1, 1)); w.run(8);
    expect(w.crimes).toEqual([]);
  });
});
