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
