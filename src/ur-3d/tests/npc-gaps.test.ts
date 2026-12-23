import { describe, expect, it } from 'vitest';
import type { PersonData, Vec3 } from '../src/core/api';
import { NpcSystem } from '../src/npc/mind/system';
import type { Agent } from '../src/npc/mind/agent';
import { inStall } from '../src/npc/mind/stalls';
import { MUSTER, PROCESSION, SETS_OUT } from '../src/npc/mind/schedule';
import { dayAngle, skyState } from '../src/render/ephemeris';
import { fakeGame, nullBodies, person } from './npc-fakes';

const DT = 1 / 60;
async function world(people: PersonData[], hour = 10, tweak?: (g: any) => void) {
  const game: any = fakeGame({ people, hour, day: 1 });
  tweak?.(game);
  const sys = new NpcSystem({ bodies: nullBodies, fill: 0, guards: false } as any);
  await sys.init(game);
  const step = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { game.clock.advance(DT); sys.fixedUpdate(DT); game.tick++; each?.(); } };
  const me = (x: number, y: number, z: number) => Object.assign(game.me.position, { x, y, z });
  return { game, sys, step, me, all: sys.all as unknown as Agent[] };
}

describe('stalls', () => {
  it('people go round a stall, not through the goods', async () => {
    const w = await world([]);
    w.me(20, 0, 12);
    // Across the front of the stall at (20, 1), which faces +x, and straight at it.
    for (const [from, to] of [[{ x: 20.6, y: 0, z: 14 }, { x: 20.6, y: 0, z: -14 }], [{ x: 21.2, y: 0, z: -12 }, { x: 20.9, y: 0, z: 14 }]] as [Vec3, Vec3][]) {
      const n = w.sys.spawn({ role: 'townsperson', position: from, scripted: true, pinned: true }) as unknown as Agent;
      w.sys.order(n.id, { kind: 'goto', to });
      let inside = 0;
      w.step(60 * 40, () => { if (w.sys.stalls.some((s) => inStall(s, n.position.x, n.position.z, 0))) inside++; });
      expect(inside).toBe(0);
      expect(Math.hypot(n.position.x - to.x, n.position.z - to.z)).toBeLessThan(1.5);
    }
  });
  it('the seller stands behind his goods and faces the lane', async () => {
    const w = await world([person({ id: 'v', role: 'vendor' })]);
    w.me(20, 0, 6); w.step(120);
    const v = w.all[0]!;
    expect(v.where).toBe('work');
    const s = w.sys.stalls.find((q) => Math.hypot(q.x - v.position.x, q.z - v.position.z) < 3)!;
    const out = (v.position.x - s.ax) * s.nx + (v.position.z - s.az) * s.nz;
    expect(out).toBeLessThan(-0.5); expect(inStall(s, v.position.x, v.position.z, 0)).toBe(false);
    expect(-Math.sin(v.yaw) * s.nx - Math.cos(v.yaw) * s.nz).toBeGreaterThan(0.9);
  });
  it('a seller whose goods are broken cries out, thinks less of him, and sees him off a few steps', async () => {
    const w = await world([person({ id: 'v', role: 'vendor', looks: { sex: 'm', age: 'adult' } })]);
    w.me(24, 0, 1); w.step(120);
    const v = w.all[0]!, was = v.regard, x0 = v.position.x, z0 = v.position.z;
    let chased = false, far = 0;
    w.game.events.emit('prop-broken', { propId: 1, kind: 'jar', at: { x: 21, y: 0, z: 1 }, owner: v.id, value: 5 });
    w.step(60 * 14, () => { chased ||= !!v.chase; far = Math.max(far, Math.hypot(v.position.x - x0, v.position.z - z0)); if (v.chase) w.me(Math.min(60, w.game.me.position.x + 6 * DT), 0, 1); });
    expect(w.game.said.some((l: any) => l.who.length && l.text.length)).toBe(true);
    expect(v.regard).toBeLessThan(was);
    expect(chased).toBe(true);
    expect(v.chase).toBeNull();
    expect(far).toBeLessThan(12);
  });
});

describe('over the roofs', () => {
  /** A roof of 3.4 m with a higher or lower part beyond x = 12. */
  const chase = async (top: (x: number, z: number) => number, at: Vec3) => {
    const w = await world([], 10, (g) => { const c = g.city, b = c.buildingAt; c.topAt = (x: number, z: number) => (b(x, z) >= 0 ? top(x, z) : 0); g.physics.raycast = () => null; });
    w.me(at.x, at.y, at.z);
    const n = w.sys.spawn({ role: 'watch', position: { x: 5, y: 3.4, z: 10 }, scripted: true, pinned: true }) as unknown as Agent;
    w.sys.order(n.id, { kind: 'chase', target: 'player' });
    let seized = false; w.game.events.on('player-grabbed', () => { seized = true; });
    w.step(60 * 12);
    return { n, seized };
  };
  it.each([['a kerb', 0.5], ['a step', 1.2], ['an upper room', 2.4], ['a high wall', 3.6], ['a step down', -1.1], ['a yard roof below', -2.6]])('a watchman gets past %s to the man beside it', async (_n, h) => {
    const { n, seized } = await chase((x) => (x > 12 ? 3.4 + h : 3.4), { x: 12.5, y: 3.4 + h, z: 10 });
    expect(seized, JSON.stringify(n.position)).toBe(true);
  });
  it('and over a parapet', async () => {
    const { n, seized } = await chase((x) => (x > 11 && x < 11.35 ? 4.5 : 3.4), { x: 14, y: 3.4, z: 10 });
    expect(seized, JSON.stringify(n.position)).toBe(true);
  });
});

describe('the evening procession', () => {
  const alt = (h: number) => (skyState(dayAngle(8, 1), h, 1).sun.altitude * 180) / Math.PI;
  it('walks while there is light: under way before sunset, done by the end of dusk', () => {
    expect(alt(MUSTER)).toBeGreaterThan(5);
    expect(alt(SETS_OUT)).toBeGreaterThan(1.5); // low sun, not dark
    // Ninety metres at 0.95 m/s, some 100 s of play or a little over an hour and a half of the clock.
    expect(alt(SETS_OUT + 0.6)).toBeGreaterThan(-6);
    expect(PROCESSION[1]).toBeGreaterThan(SETS_OUT + 1);
  });
  it('some of the priests carry lamps, which go with them and are put out after', async () => {
    const lamps = new Set<any>();
    const priests = Array.from({ length: 9 }, (_, i) => person({ id: `p${i}`, role: 'priest' }));
    const w = await world(priests, 12, (g) => { g.look = { addLamp: (at: Vec3) => { const l = { at: { ...at }, setPosition(p: Vec3) { Object.assign(l.at, p); }, remove() { lamps.delete(l); } }; lamps.add(l); return l; } }; });
    w.sys.processionWay = () => [{ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: 60 }];
    w.me(3, 0, 6); w.game.clock.set(1, SETS_OUT + 0.05); 
    w.step(120, () => w.sys.update(DT));
    expect(lamps.size).toBeGreaterThanOrEqual(2); expect(lamps.size).toBeLessThanOrEqual(5);
    for (const l of lamps) expect(Math.min(...w.all.map((a) => Math.hypot(a.position.x - l.at.x, a.position.z - l.at.z)))).toBeLessThan(1);
    w.game.clock.set(1, 22); w.step(120, () => w.sys.update(DT));
    expect(lamps.size).toBe(0);
  });
});
