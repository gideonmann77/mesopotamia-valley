import { beforeAll, describe, expect, it } from 'vitest';
import type { CityApi } from '../src/core/api';
import { generatePlan } from '../src/city/plan';
import { createCityApi } from '../src/city/queries';
import { HAPPENINGS, world } from './happenings-fake';

/** Every happening, on every branch a player can take: it begins, plays, and leaves nothing behind. */
let city: CityApi;
beforeAll(() => { city = createCityApi(generatePlan(1740)); }, 60000);
type W = Awaited<ReturnType<typeof world>>;
const s0 = (w: W) => { const a = (w.street as any).after as any[]; return a.length ? a[a.length - 1].focus : w.me.position; };
const HOUR: Record<string, number> = { burglar: 23, night_watch: 23, wrestlers: 17, offering_bearers: 8 };

async function start(id: string): Promise<W> {
  const tav = city.landmark('ea_nasir') ?? city.landmark('home')!;
  const canal = city.plan.water.find((q) => q.id === 'canal')!.outline[10]!;
  const spots = id === 'drifting_boat' ? [canal] : [tav, city.landmark('five_ways')!, city.landmark('school')!, ...city.anchors('stall').filter((_, i) => i % 40 === 0)];
  const w = await world(city, city.nearestNode(spots[0]!.x, spots[0]!.z), HOUR[id] ?? 10);
  w.street.hush = true; w.step(3);
  for (const s of spots) { w.put(city.nearestNode(s.x, s.z)); w.step(1); for (let k = 0; k < 6; k++) if (w.street.stage(id, true)) return w; }
  throw new Error(`${id}: no place for it`);
}
/** The scene over, its people gone, nothing to press, nothing of its own left in the world. */
function cleared(w: W, id: string) {
  const s = w.street.scene; void s;
  expect([...w.uses.keys()].filter((k) => k.startsWith('happening:')), id).toEqual([]);
  const at = s0(w), far = [[300, 0], [-300, 0], [0, 300], [0, -300]].map(([x, z]) => city.nearestNode(at.x + x!, at.z + z!)).sort((p, q) => Math.hypot(q.x - at.x, q.z - at.z) - Math.hypot(p.x - at.x, p.z - at.z))[0]!; w.put(far); w.step(60 * 8);
  const left = w.npcs.all.filter((n) => (n as any).scripted && w.street.cast.has(n.id));
  expect(left.map((n) => (n as any).name).filter((n) => !/boatman|fisher|passenger|hauler|driver|porter|carrier|overseer|shepherd/.test(n)), id).toEqual([]);
}
const play = (w: W, max: number, each?: () => void) => { let n = 0; const s = w.street.scene!; while (w.street.scene === s && n < max * 60) { w.step(1, each); n++; } return s; };

for (const def of HAPPENINGS) describe(def.id, () => {
  it('plays by itself while he stands by', async () => {
    const w = await start(def.id), s = play(w, def.limit + 2);
    expect(['done', 'joined'], `${s.outcome} ${s.branch} after ${s.t.toFixed(0)} s`).toContain(s.outcome); expect(s.branch).not.toBe(''); expect(s.t).toBeGreaterThan(5);
    cleared(w, def.id);
  }, 120000);
  it('ends when he walks away', async () => {
    const w = await start(def.id); w.step(120); w.put(city.nearestNode(w.me.position.x - 240, w.me.position.z + 200)); const s = play(w, 8);
    expect(s.outcome).toBe('left'); cleared(w, def.id);
  }, 60000);
  it('ends well whichever thing he does, and when he strikes them', async () => {
    const probe = await start(def.id), keys = new Set<string>(); play(probe, def.limit + 2, () => { for (const k of probe.uses.keys()) if (k.startsWith('happening:')) keys.add(k.split(':')[2]!); });
    const branches: string[] = [];
    for (const key of [...keys, '!strike']) {
      const w = await start(def.id); let pressed = 0, t = 0;
      const s = play(w, def.limit + 2, () => {
        const sc = w.street.scene; if (!sc || ++t < 60 || t % 30) return;
        if (key === '!strike') { const n = w.npcs.all.find((q) => (sc as any).folk.has(q.id) && q.state !== 'down'); if (n && pressed < 4) { pressed++; w.npcs.shove(n.id, { x: 1, y: 0, z: 0 }, 4); } return; }
        for (const [k, u] of [...w.uses]) if (k.startsWith('happening:') && (k.split(':')[2] === key || pressed > 0)) { const p = typeof u.position === 'function' ? u.position() : u.position; w.put({ x: p.x + 0.8, z: p.z }); if (u.prompt() !== null) { u.onUse(); pressed++; break; } }
      });
      branches.push(`${key}=${s.branch}/${s.outcome}`); expect(s.outcome, branches.join(' ')).not.toBe('broke');
      cleared(w, `${def.id} ${key}`);
    }
    console.log(def.id, branches.join('  '));
  }, 240000);
});

describe('blame', () => {
  it('falls on nobody who only stood by', async () => {
    for (const id of ['oil_slick', 'wrestlers', 'neighbours_quarrel', 'cutpurse']) {
      const w = await start(id), s = play(w, 150); expect(w.g.log.filter((l: any) => l.type === 'crime').map((l: any) => l.e.kind), `${id} ${s.branch}`).toEqual([]);
      if (id === 'wrestlers') expect(s.branch).toBe('watched');
    }
  }, 120000);
  it('falls on him who did it: spilt beer', async () => {
    for (const mine of [true, false]) {
      const w = await start('beer_porters'); let hit = false, other = -1;
      play(w, 60, () => { const n = w.npcs.all.find((q) => (q as any).name === 'a beer porter'); if (!n || hit || w.street.scene!.t < 3) return; hit = true; const o = w.npcs.all.find((q) => q.id !== n.id && !w.street.cast.has(q.id))!; other = o.id; if (mine) w.npcs.shove(n.id, { x: 1, y: 0, z: 0 }, 9); else w.npcs.shoveFrom(n.id, { x: 1, y: 0, z: 0 }, 9, o.id); });
      const spilt = w.g.log.filter((l: any) => l.type === 'crime' && l.e.kind === 'damage'); expect(spilt.length, `mine: ${mine}`).toBe(1);
      expect(spilt[0].e.by).toBe(mine ? 'player' : other);
    }
  }, 60000);
  it('is not kept against one who strikes a burglar', async () => {
    const w = await start('burglar'); let hit = false;
    play(w, 40, () => { const n = w.npcs.all.find((q) => (q as any).name === 'a burglar'); if (n && !hit && w.street.scene!.t > 2) { hit = true; w.npcs.strike(n.id, 10, { x: 1, y: 0, z: 0 }); expect(w.g.heat.points).toBeGreaterThan(0); } });
    expect(hit).toBe(true); expect(w.g.heat.points).toBe(0);
  }, 60000);
});

describe('what only the player’s own feet decide', () => {
  it('brushing against a mourner is not shoving him', async () => {
    for (const [kind, branch] of [['none', 'buried'], ['shove', 'shamed']] as const) {
      const w = await start('funeral'); w.me.motion = { kind, t: 0, stride: 0 }; let done = false;
      const s = play(w, 202, () => { const n = w.npcs.all.find((q) => (q as any).name === 'the eldest son'); if (n && !done && w.street.scene!.t > 3) { done = true; w.g.events.emit('npc-shoved', { npc: n.id, by: 'player' }); } });
      expect(s.branch).toBe(branch);
    }
  }, 90000);
  it('a lost child is home when he has walked her there', async () => {
    const w = await start('lost_child'); let marker: any = null; w.g.ui.addMarker = (m: any) => { marker = m; };
    let led = false;
    const s = play(w, 260, () => {
      const u = [...w.uses.entries()].find(([k]) => k.endsWith(':lead')); if (u && !led) { led = true; u[1].onUse(); }
      if (!marker || w.g.tick % 60) return;
      const kid = w.npcs.all.find((n) => (n as any).name === 'a lost girl'); if (!kid) return;
      const p = city.findPath(kid.position, marker.position)?.points ?? []; let left = 4; let at = { x: kid.position.x, z: kid.position.z };
      for (const q of p) { const d = Math.hypot(q.x - at.x, q.z - at.z); if (d >= left) { at = { x: at.x + ((q.x - at.x) / d) * left, z: at.z + ((q.z - at.z) / d) * left }; break; } left -= d; at = { x: q.x, z: q.z }; }
      w.put(at);
    });
    expect(s.branch).toBe('home'); expect(w.found).toContain('codex.names');
  }, 90000);
  it('the watch lets a man who stands go by, and chases one who runs', async () => {
    for (const [run, branch] of [[false, 'stood'], [true, 'ran']] as const) {
      const w = await start('night_watch'); let met = false;
      const s = play(w, 82, () => { const n = w.npcs.all.find((q) => (q as any).name === 'the night watch'); if (!n) return; if (!met) { const f = { x: n.position.x - Math.sin(n.yaw) * 5, z: n.position.z - Math.cos(n.yaw) * 5 }; if (w.g.tick % 60 === 0 && w.street.scene!.t > 2 && city.walkable(f.x, f.z)) w.put(f); met = w.g.said.some((l: any) => /Who walks/.test(l.text)); } else if (run) { w.me.sprinting = true; w.me.velocity.x = 6; } });
      expect(s.branch).toBe(branch); expect(w.g.log.some((l: any) => l.type === 'crime' && l.e.kind === 'evading')).toBe(run);
    }
  }, 90000);
  it('a boat adrift can be brought back to its owner, or not', async () => {
    for (const [near, branch] of [[true, 'returned'], [false, 'salvaged']] as const) {
      const w = await start('drifting_boat'); w.step(1); const boat = w.boats.all[w.boats.all.length - 1]! as any;
      const s = play(w, 260, () => { const sc = w.street.scene; if (!sc || sc.t < 3) return; const man = w.npcs.all.find((n) => (sc as any).folk.has(n.id))!; w.me.boat = near && sc.t > 6 ? null : boat.id; const to = near ? { x: man.position.x + 3, z: man.position.z } : { x: sc.site.to!.x + 60, z: sc.site.to!.z }; boat.body.x = boat.position.x = to.x; boat.body.z = boat.position.z = to.z; });
      expect(s.branch).toBe(branch);
    }
  }, 60000);
});
