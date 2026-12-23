import { describe, expect, it } from 'vitest';
import type { Agent } from '../src/npc/mind/agent';
import { NpcSystem } from '../src/npc/mind/system';
import { fakeGame, nullBodies } from './npc-fakes';

/** People stand on what is built, not on what the plan alone knows (paving, quays, stairs). */
const DT = 1 / 60;
async function world(floor: (x: number, z: number) => number, solid = true) {
  const game = fakeGame({ hour: 10 });
  let rays = 0;
  // Solid ground up to floor(x, z): a ray that starts inside it is stopped at once.
  (game.physics as any).raycast = (o: any, d: any, dist: number) => {
    if (d.y > -0.99) return null;
    rays++;
    const t = o.y - floor(o.x, o.z);
    return t < 0 ? (solid ? { distance: 0, point: o } : null) : t <= dist ? { distance: t, point: { x: o.x, y: o.y - t, z: o.z } } : null;
  };
  Object.assign(game.me.position, { x: 0, y: 0, z: 10 });
  const sys = new NpcSystem({ bodies: nullBodies, fill: 0, guards: false, placeholder: 0 });
  await sys.init(game);
  const add = (x: number, z: number) => sys.spawn({ role: 'porter', position: { x, y: 0, z }, scripted: true, pinned: true }) as unknown as Agent;
  const step = (n: number, each?: () => void) => { for (let i = 0; i < n; i++) { sys.fixedUpdate(DT); each?.(); } };
  return { game, sys, add, step, rays: () => rays };
}

describe('footing', () => {
  it('stands on paving, on a quay 1.4 m up, on one 3 m up, and on a floor 3 m lower', async () => {
    for (const h of [0.42, 1.4, 3, -3]) {
      const w = await world(() => h), n = w.add(0, 5);
      expect(n.position.y).toBeCloseTo(h, 2); w.step(60); expect(n.position.y).toBeCloseTo(h, 2);
    }
  });
  it('goes up a stair with his feet on it all the way, and without a jump', async () => {
    const floor = (_x: number, z: number) => Math.max(0, Math.min(6, (z - 4) * 0.6)), w = await world(floor), n = w.add(0, 0);
    w.sys.order(n.id, { kind: 'goto', to: { x: 0, y: 0, z: 18 } });
    let worst = 0, jerk = 0, last = n.position.y;
    w.step(60 * 14, () => { worst = Math.max(worst, Math.abs(n.position.y - floor(0, n.position.z))); jerk = Math.max(jerk, Math.abs(n.position.y - last)); last = n.position.y; });
    expect(n.position.z).toBeGreaterThan(16); expect(worst).toBeLessThan(0.25); expect(jerk).toBeLessThan(0.12);
  });
  it('keeps to the plan far from the player, and to a budget near him', async () => {
    const w = await world(() => 1), far = w.add(0, 95);
    expect(far.position.y).toBe(0);
    for (let i = 0; i < 60; i++) w.add((i % 3) - 1, 2 + i * 0.3);
    w.step(30); const r = w.rays(); w.step(60); expect((w.rays() - r) / 60).toBeLessThan(8);
  });
});
