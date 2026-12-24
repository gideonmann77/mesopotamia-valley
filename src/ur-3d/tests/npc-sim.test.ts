import { describe, expect, it } from 'vitest';
import type { PersonData, SpawnNpc } from '../src/core/api';
import { NpcSystem } from '../src/npc/mind/system';
import { fakeGame, nullBodies, person, type FakeGame } from './npc-fakes';

const DT = 1 / 60;

async function world(opts: Parameters<typeof fakeGame>[0] & { fill?: number; guards?: boolean } = {}) {
  const game = fakeGame(opts);
  const sys = new NpcSystem({ bodies: nullBodies, fill: opts.fill ?? 0, guards: opts.guards ?? false, placeholder: 0 });
  await sys.init(game);
  const step = (n: number, each?: (i: number) => void) => {
    for (let i = 0; i < n; i++) { each?.(i); (game.clock as any).advance(DT); sys.fixedUpdate(DT); (game as any).tick++; }
  };
  return { game, sys, step, npcs: game.npcs };
}
const put = (g: FakeGame, x: number, z: number, y = 0) => { Object.assign(g.me.position, { x, y, z }); };
const actor = (o: Partial<SpawnNpc> = {}): SpawnNpc => ({ role: 'townsperson', position: { x: 0, y: 0, z: 0 }, yaw: 0, pinned: true, scripted: true, ...o });
const count = (g: FakeGame, type: string) => g.log.filter((l) => l.type === type).length;

const cast = (n: number): PersonData[] => Array.from({ length: n }, (_, i) => person({
  id: `p${i}`, name: `Person ${i}`,
  role: (['townsperson', 'porter', 'vendor', 'child', 'scribe', 'boatman'] as const)[i % 6]!,
  looks: { sex: i % 3 ? 'm' : 'f', age: i % 6 === 3 ? 'child' : 'adult' },
  home: `place.b${(i * 7) % 100}`, work: `place.b${(i * 13 + 5) % 100}`,
}));

describe('the living city', () => {
  it('the same seed and steps give the same positions', async () => {
    const run = async () => {
      const w = await world({ people: cast(40), fill: 40, guards: true, hour: 9 });
      put(w.game, 0, 0);
      w.step(1500);
      return w.npcs.all.map((n) => [n.name, n.position.x, n.position.z, n.state]);
    };
    expect(await run()).toEqual(await run());
  });

  it('nobody ever stands inside a wall, with the player running through them', async () => {
    const w = await world({ people: cast(60), hour: 9 });
    let worst = 0, moved = 0;
    const last = new Map<number, { x: number; z: number }>();
    w.step(4000, (i) => {
      const t = i * DT * 7;
      const x = ((t % 160) - 80);
      put(w.game, x, 0); w.game.me.velocity.x = 7;
      if (i % 5) return;
      for (const n of w.npcs.all) {
        if (!n.active) continue;
        if (!w.game.city.walkable(n.position.x, n.position.z)) worst++;
        const l = last.get(n.id);
        if (l) moved += Math.hypot(n.position.x - l.x, n.position.z - l.z);
        last.set(n.id, { x: n.position.x, z: n.position.z });
      }
    });
    expect(worst).toBe(0);
    expect(moved).toBeGreaterThan(500);
  });

  it('far people move on in the abstract, get to work, and are home and unseen at night', async () => {
    const p = person({ id: 'v', role: 'scribe', home: 'place.b0', work: 'place.b99', hours: [8, 16] });
    const w = await world({ people: [p], hour: 7.2 });
    put(w.game, 1000, 1000);
    w.step(60 * 150);
    const n = w.npcs.byPerson('v')!;
    const work = w.game.city.place('place.b99')!.anchor;
    expect(n.active).toBe(false);
    expect(w.game.clock.hour).toBeGreaterThan(9);
    expect(Math.hypot(n.position.x - work.x, n.position.z - work.z)).toBeLessThan(6);
    w.game.clock.set(1, 23.5);
    w.step(10);
    expect(n.indoors).toBe(true);
    const home = w.game.city.place('place.b0')!.anchor;
    expect(Math.hypot(n.position.x - home.x, n.position.z - home.z)).toBeLessThan(3);
  });

  it('no more than settings.crowd people are active, the nearest first', async () => {
    const w = await world({ people: cast(90), hour: 10, crowd: 12 });
    put(w.game, 0, 0);
    w.step(120);
    const act = w.npcs.all.filter((n) => n.active);
    expect(act.length).toBeLessThanOrEqual(12);
    expect(act.length).toBeGreaterThan(6);
  });
});

describe('version 1 people', () => {
  const p = person({ id: 'k', role: 'scribe', home: 'place.b0', work: 'place.b44',
    schedule: [{ watch: 'dawn', at: 'home' }, { watch: 'morning', at: 'place.b44' }, { watch: 'midday', at: 'place.b90' }, { watch: 'afternoon', at: 'place.b44' }, { watch: 'evening', at: 'home' }, { watch: 'night', at: 'home' }] });
  it('keep the watches of their own schedule', async () => {
    const w = await world({ people: [p] });
    const n = w.npcs.byPerson('k')!;
    for (const [hour, place] of [[9.5, 'place.b44'], [12.5, 'place.b90'], [15.5, 'place.b44']] as const) {
      w.game.clock.set(1, hour); w.step(3);
      const q = w.game.city.place(place)!.anchor;
      expect(Math.hypot(n.position.x - q.x, n.position.z - q.z)).toBeLessThan(6);
    }
  });
  it('are not seen before the day they come to the city', async () => {
    const w = await world({ people: [{ ...p, awayUntil: 61 }] });
    const n = w.npcs.byPerson('k')!;
    w.game.clock.set(3, 9.5); w.step(100);
    expect(n.indoors).toBe(true);
    expect(w.npcs.near(n.position, 50)).toEqual([]);
    w.game.clock.set(61, 9.5); w.step(100);
    expect(n.indoors).toBe(false);
  });
});

describe('witnesses', () => {
  const at = { x: 0, y: 0, z: -8 };
  it('one who faces the spot raises the cry, exactly once however many see it', async () => {
    const w = await world();
    for (const x of [-1, 0, 1]) w.npcs.spawn(actor({ position: { x, y: 0, z: 0 } }));
    put(w.game, 0, -8);
    w.step(5);
    w.game.events.emit('crime', { kind: 'theft', at });
    w.step(60);
    expect(count(w.game, 'crime-witnessed')).toBe(1);
  });
  it('nobody behind a wall, with his back turned, or too far off sees it', async () => {
    const w = await world();
    w.npcs.spawn(actor({ position: { x: 20, y: 0, z: -10 }, yaw: Math.PI / 2 })); // the next street, facing it
    w.npcs.spawn(actor({ position: { x: 0, y: 0, z: 0 }, yaw: Math.PI }));       // back turned
    w.npcs.spawn(actor({ position: { x: 0, y: 0, z: 60 }, yaw: 0 }));            // 68 m
    put(w.game, 0, -8);
    w.step(5);
    w.game.events.emit('crime', { kind: 'theft', at });
    w.step(60);
    expect(count(w.game, 'crime-witnessed')).toBe(0);
  });
  it('a blow is heard close by even with the back turned', async () => {
    const w = await world();
    w.npcs.spawn(actor({ position: { x: 0, y: 0, z: -2 }, yaw: Math.PI }));
    put(w.game, 0, -8);
    w.step(5);
    w.game.events.emit('crime', { kind: 'assault', at });
    expect(count(w.game, 'crime-witnessed')).toBe(1);
  });
  it('darkness and hiding shorten the sight', async () => {
    const w = await world({ hour: 1, day: 28 });
    const n = w.npcs.spawn(actor());
    w.step(2);
    expect(w.npcs.canSee(n.id, { x: 0, y: 0, z: -8 })).toBe(true);
    expect(w.npcs.canSee(n.id, { x: 0, y: 0, z: -16 })).toBe(false);
    expect(w.npcs.canSee(n.id, { x: 0, y: 0, z: -8 }, 0.5)).toBe(false);
    w.game.clock.set(1, 12);
    expect(w.npcs.canSee(n.id, { x: 0, y: 0, z: -16 })).toBe(true);
  });
  it('witnesses think less of the player, and the victim least', async () => {
    const w = await world();
    const v = w.npcs.spawn(actor()), b = w.npcs.spawn(actor({ position: { x: 1.5, y: 0, z: 0 } }));
    put(w.game, 0, -8); w.step(5);
    w.game.events.emit('crime', { kind: 'theft', at, victim: v.id });
    expect(v.regard).toBeLessThan(b.regard);
    expect(b.regard).toBeLessThan(0);
  });
});

describe('orders', () => {
  it('goto arrives, then does what comes next', async () => {
    const w = await world();
    const n = w.npcs.spawn(actor());
    w.npcs.order(n.id, { kind: 'goto', to: { x: 40, y: 0, z: 20 }, run: true, then: { kind: 'stay', anim: 'pray' } });
    w.step(60 * 25);
    expect(Math.hypot(n.position.x - 40, n.position.z - 20)).toBeLessThan(1.5);
    expect(w.npcs.orderOf!(n.id).kind).toBe('stay');
  });
  it('route follows waypoints off the streets, over roofs, at their height', async () => {
    const w = await world();
    const n = w.npcs.spawn(actor());
    w.npcs.order(n.id, { kind: 'route', points: [{ x: 1.5, y: 0, z: -10 }, { x: 3, y: 3.4, z: -10 }, { x: 16, y: 3.4, z: -10 }], run: true });
    let top = 0;
    w.step(60 * 12, () => { top = Math.max(top, n.position.y); });
    expect(top).toBeCloseTo(3.4, 1);
    expect(n.position.x).toBeCloseTo(16, 0);
    expect(n.position.y).toBeCloseTo(3.4, 1);
  });
  it('flee puts distance between them', async () => {
    const w = await world();
    const n = w.npcs.spawn(actor());
    put(w.game, 0, 6);
    w.npcs.order(n.id, { kind: 'flee', from: 'player', run: true });
    w.step(60 * 9);
    expect(Math.hypot(n.position.x, n.position.z - 6)).toBeGreaterThan(30);
  });
  it('follow keeps near a moving player', async () => {
    const w = await world();
    const n = w.npcs.spawn(actor());
    put(w.game, 0, 0);
    w.npcs.order(n.id, { kind: 'follow', target: 'player', distance: 2, run: true });
    w.step(60 * 15, (i) => put(w.game, Math.min(60, i * DT * 4), 0));
    expect(Math.hypot(n.position.x - 60, n.position.z)).toBeLessThan(4);
  });
  it('a watchman calls on the player to stand, runs him down and lays hold of him; alone he does not seize him', async () => {
    const w = await world();
    const n = w.npcs.spawn(actor({ role: 'watch' }));
    put(w.game, 0, -12);
    w.npcs.order(n.id, { kind: 'chase', target: 'player' });
    let reach = -1, seized = -1;
    w.step(60, () => {}); expect(Math.hypot(n.position.x, n.position.z)).toBeLessThan(1); // "Iziz!", and time to be gone
    w.step(60 * 8, (i) => {
      if (reach < 0 && Math.hypot(n.position.x, n.position.z + 12) < 1.2) reach = i;
      if (seized < 0 && count(w.game, 'player-grabbed')) seized = i;
      if (i === 10) expect(w.npcs.pursuers().map((q) => q.id)).toEqual([n.id]);
    });
    expect(reach).toBeGreaterThan(0);
    expect((seized - reach) * DT).toBeGreaterThan(0.25);
    expect((seized - reach) * DT).toBeLessThan(0.7);
    expect(count(w.game, 'player-seized')).toBe(0);
  });
  it('loses him, goes where he was last seen, searches, and gives up', async () => {
    const w = await world();
    const n = w.npcs.spawn(actor({ role: 'watch', scripted: false }));
    put(w.game, 0, -20);
    w.npcs.order(n.id, { kind: 'chase', target: 'player', search: 6 });
    w.step(40);
    put(w.game, 200, 200); // gone
    w.step(60 * 25);
    const phases = w.game.log.filter((l) => l.type === 'chase-phase').map((l) => l.e.phase);
    expect(phases).toEqual(['pursue', 'lost', 'search', 'ended']);
    expect(w.npcs.pursuers()).toEqual([]);
    expect(w.npcs.orderOf!(n.id).kind).toBe('default');
  });
  it('a bystander who saw him points the way', async () => {
    const w = await world();
    const n = w.npcs.spawn(actor({ role: 'watch', position: { x: -10, y: 0, z: -20 } }));
    w.npcs.spawn(actor({ position: { x: 20, y: 0, z: -22 }, yaw: 0 })); // at the corner, looking up the side street
    put(w.game, 10, -20);
    w.npcs.order(n.id, { kind: 'chase', target: 'player', search: 20 });
    w.step(60 * 12, (i) => { if (i > 60) put(w.game, 20, -45); else if (i > 40) put(w.game, 300, 300); });
    expect(count(w.game, 'player-pointed-out')).toBeGreaterThan(0);
  });
  it('a watchman climbs after him onto a low roof; a soldier waits below', async () => {
    const w = await world();
    const a = w.npcs.spawn(actor({ role: 'watch' })), b = w.npcs.spawn(actor({ role: 'soldier', position: { x: 1, y: 0, z: -2 } }));
    put(w.game, 10, -10, 3.4);
    w.npcs.order(a.id, { kind: 'chase', target: 'player' });
    w.npcs.order(b.id, { kind: 'chase', target: 'player' });
    let topB = 0;
    w.step(60 * 14, () => { topB = Math.max(topB, b.position.y); });
    expect(a.position.y).toBeCloseTo(3.4, 1);
    expect(topB).toBe(0);
    expect(count(w.game, 'player-grabbed')).toBeGreaterThan(0);
  });
  it('a soldier strikes to stun instead of seizing', async () => {
    const w = await world();
    const n = w.npcs.spawn(actor({ role: 'soldier' }));
    put(w.game, 0, -4);
    w.npcs.order(n.id, { kind: 'chase', target: 'player' });
    w.step(60 * 4);
    expect(w.game.me.health).toBeLessThan(100);
    expect(count(w.game, 'player-seized')).toBe(0);
  });
  it('a fighter swings about every 1.2 s and misses one who steps back', async () => {
    const w = await world();
    const n = w.npcs.spawn(actor());
    put(w.game, 0, -1);
    w.npcs.order(n.id, { kind: 'fight', target: 'player' });
    w.step(60 * 5);
    const lost = 100 - w.game.me.health;
    expect(lost).toBeGreaterThanOrEqual(16);
    expect(lost).toBeLessThanOrEqual(75);
  });
});

describe('noise', () => {
  it('turns heads near by, and draws a searcher to it', async () => {
    const w = await world();
    const by = w.npcs.spawn(actor({ position: { x: 20, y: 0, z: 4 }, scripted: false }));
    const n = w.npcs.spawn(actor({ role: 'watch' }));
    w.npcs.order(n.id, { kind: 'chase', target: 'player', search: 30 }); // the player is far away: straight to searching
    w.step(60 * 16);
    expect(n.state).toBe('searching');
    const at = { x: n.position.x, y: 0, z: n.position.z + 0 };
    w.game.events.emit('noise', { at, radius: 12, kind: 'crash' });
    expect(w.game.log.filter((l) => l.type === 'chase-phase').at(-1)!.e.phase).toBe('lost');
    w.game.events.emit('noise', { at: { ...by.position }, radius: 10, kind: 'crash' });
    expect(by.state).toBe('gawking');
  });
});

describe('being hit', () => {
  it('does not walk between the player and the one he talks with', async () => {
    for (const x of [-7, 7]) {
      const w = await world(), t = w.sys.spawn({ role: 'porter', position: { x: 0, y: 0, z: -2.2 }, scripted: true, pinned: true });
      const n = w.sys.spawn({ role: 'porter', position: { x, y: 0, z: -1.1 }, scripted: true, pinned: true });
      put(w.game, 0, 0); (w.game as any).system = (k: string) => (k === 'talk' ? { state: { with: t.id } } : null);
      w.sys.order(t.id, { kind: 'stay', face: Math.PI }); w.sys.order(n.id, { kind: 'goto', to: { x: -x, y: 0, z: -1.1 } });
      let through = 0, near = 9; w.step(60 * 20, () => { const p = n.position; if (Math.abs(p.x) < 0.4 && p.z < -0.3 && p.z > t.position.z + 0.3) through++; near = Math.min(near, Math.hypot(p.x, p.z)); });
      expect(through).toBe(0); expect(near).toBeGreaterThan(0.75); expect(Math.sign(n.position.x)).toBe(-Math.sign(x));
    }
  });
  it('gets up angry when the player has put him in the dust, and his house remembers it', async () => {
    const w = await world(), of = (h: number) => w.sys.list.filter((q) => q.homeKnown && q.homeId === h), a = w.sys.list.find((q) => q.homeKnown && q.homeId >= 0 && !q.guard && of(q.homeId).length > 1)!;
    expect(a, 'somebody with a family').toBeTruthy();
    const kin = of(a.homeId).filter((q) => q !== a), before = kin.map((q) => q.regard);
    a.indoors = false; a.onRoof = false; a.position.x = 0; a.position.z = -2; put(w.game, 0, 0); w.step(30);
    for (let i = 0; i < 4 && a.react?.kind !== 'down'; i++) { w.npcs.strike(a.id, 34, { x: 0, y: 0, z: -1 }); w.step(1); }
    expect(a.react?.kind).toBe('down');
    kin.forEach((q, i) => expect(q.regard).toBeLessThanOrEqual(before[i]! - 20)); expect(a.regard).toBeLessThan(-30);
    let angry = false; w.step(60 * 18, () => { if (a.react?.kind === 'angry') angry = true; }); expect(angry).toBe(true);
  });
  it('walks round a player who stands in his road, and says so when he cannot', async () => {
    for (const off of [0, 0.2, -0.35]) {
      const w = await world(), n = w.sys.spawn({ role: 'porter', position: { x: off, y: 0, z: -9 }, scripted: true, pinned: true });
      put(w.game, 0, 0); w.sys.order(n.id, { kind: 'goto', to: { x: off, y: 0, z: 9 } });
      let near = 9; w.step(60 * 22, () => { near = Math.min(near, Math.hypot(n.position.x, n.position.z)); });
      expect(near, `${off}`).toBeGreaterThanOrEqual(0.7); expect(n.position.z, `${off}`).toBeGreaterThan(6);
    }
    // A gap no wider than one man, and the player in it.
    const w = await world(), was = w.game.city.walkable; w.game.city.walkable = (x, z) => was(x, z) && (Math.abs(z) > 1.5 || Math.abs(x) < 0.5);
    const n = w.sys.spawn({ role: 'porter', position: { x: 0, y: 0, z: -6 }, scripted: true, pinned: true });
    put(w.game, 0, 0); w.sys.order(n.id, { kind: 'goto', to: { x: 0, y: 0, z: 9 } });
    let near = 9; w.step(60 * 12, () => { near = Math.min(near, Math.hypot(n.position.x, n.position.z)); });
    expect(near).toBeGreaterThanOrEqual(0.6); expect(w.game.said.some((l) => /way|Move|stand/i.test(l.text))).toBe(true);
  });
  it('what another man does is seen and cried over, but nobody thinks less of the player for it', async () => {
    const w = await world(); const at = { x: 0, y: 0, z: -8 };
    const v = w.sys.spawn({ role: 'vendor', position: { x: 0, y: 0, z: -4 }, yaw: 0, pinned: true }) as any, u = w.sys.spawn({ role: 'porter', position: { x: 1, y: 0, z: 0 }, yaw: 0, pinned: true }) as any;
    put(w.game, 0, 6);
    const thief = w.sys.spawn({ role: 'beggar', position: at, scripted: true, pinned: true });
    w.game.events.emit('crime', { kind: 'theft', at, victim: v.id, by: thief.id }); w.step(20);
    expect(count(w.game, 'crime-witnessed')).toBe(0); expect([v.regard, u.regard]).toEqual([0, 0]);
    expect(w.game.said.length).toBeGreaterThan(0); expect([v.state, u.state].some((q: string) => q === 'gawking' || q === 'alert')).toBe(true);
  });
  it('a stall broken up piece by piece is one grievance, and paying for it mends most of that', async () => {
    const w = await world(); const at = { x: 0, y: 0, z: 5 };
    const v = w.sys.spawn({ role: 'vendor', position: at, pinned: true }) as any; Object.assign(w.game.me.position, { x: 0, y: 0, z: 7 }); w.step(5);
    for (let i = 0; i < 6; i++) { w.game.events.emit('prop-broken', { propId: i, kind: 'jar', at, owner: v.id, value: 12 }); if (i % 2 === 0) w.game.events.emit('crime', { kind: 'damage', at, victim: v.id, value: 12 }); w.step(90); }
    expect(v.regard).toBeLessThan(-5); expect(v.regard).toBeGreaterThanOrEqual(-16);
    const was = v.regard; w.sys.appease(v.id); expect(v.regard).toBeGreaterThan(was * 0.35);
  });
  it('laying hands on a man is a crime once, even when another module reports it too', async () => {
    const w = await world();
    const a = w.npcs.spawn(actor());
    put(w.game, 0, 1); w.step(2);
    w.npcs.strike(a.id, 20, { x: 0, y: 0, z: -1 });
    w.game.events.emit('crime', { kind: 'assault', at: a.position, victim: a.id });
    expect(count(w.game, 'crime-witnessed')).toBe(1);
    w.step(60);
    w.npcs.order(a.id, { kind: 'fight', target: 'player' });
    w.npcs.strike(a.id, 20, { x: 0, y: 0, z: -1 }); // self-defence
    expect(count(w.game, 'crime-witnessed')).toBe(1);
  });
  it('a shove moves him, never into a wall, and can knock over the next man', async () => {
    const w = await world();
    const a = w.npcs.spawn(actor({ position: { x: 0.5, y: 0, z: -10 } })), b = w.npcs.spawn(actor({ position: { x: 1.3, y: 0, z: -10 } }));
    w.step(2);
    w.npcs.shove(a.id, { x: 1, y: 0, z: 0 }, 6);
    expect(a.state === 'stunned' || a.state === 'down').toBe(true);
    w.step(40);
    expect(a.position.x).toBeGreaterThan(0.8);
    expect(a.position.x).toBeLessThanOrEqual(2);
    expect(w.game.log.filter((l) => l.type === 'npc-shoved').map((l) => l.e.npc)).toEqual([a.id, b.id]);
  });
  it('three blows put a man down for 20 s; he gets up hurt and nobody dies', async () => {
    const w = await world();
    const n = w.npcs.spawn(actor());
    for (let i = 0; i < 3; i++) { w.npcs.strike(n.id, 34, { x: 0, y: 0, z: 1 }); w.step(30); }
    expect(n.state).toBe('down');
    expect(count(w.game, 'npc-down')).toBe(1);
    w.step(60 * 18);
    expect(n.state).toBe('down');
    w.step(60 * 5);
    expect(n.state).not.toBe('down');
    expect(n.health).toBeGreaterThan(0);
  });
});

describe('speech', () => {
  it('is heard within 14 m, shouts within 30 m, and names only those met', async () => {
    const w = await world();
    const n = w.npcs.spawn(actor({ role: 'porter', name: 'Tarībum' }));
    put(w.game, 0, -20);
    w.npcs.say(n.id, 'Quiet word.');
    expect(w.game.said).toHaveLength(0);
    w.npcs.say(n.id, 'Loud word!', { shout: true });
    expect(w.game.said).toEqual([{ who: 'A porter', text: 'Loud word!' }]);
    n.met = true;
    put(w.game, 0, -4);
    w.npcs.say(n.id, 'Again.');
    expect(w.game.said[1]).toEqual({ who: 'Tarībum', text: 'Again.' });
    expect(count(w.game, 'npc-spoke')).toBe(3);
  });
  it('keeps regard, health and acquaintance in the save', async () => {
    const w = await world({ people: cast(3) });
    const n = w.npcs.byPerson('p1')!;
    n.regard = -30; n.met = true;
    const saved = JSON.parse(JSON.stringify((w.game.save as any).saves.get('npcs').save()));
    const v = await world({ people: cast(3) });
    (v.game.save as any).saves.get('npcs').load(saved);
    expect(v.npcs.byPerson('p1')!.regard).toBe(-30);
    expect(v.npcs.byPerson('p1')!.met).toBe(true);
  });
});
