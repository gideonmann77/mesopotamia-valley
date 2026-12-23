import { beforeAll, describe, expect, it } from 'vitest';
import type { CityApi } from '../src/core/api';
import { generatePlan } from '../src/city/plan';
import { createCityApi } from '../src/city/queries';
import { Director, type Mood } from '../src/happenings/director';
import { rains } from '../src/happenings/traffic/schedule';
import { HAPPENINGS, world } from './happenings-fake';

/** Rain in the street, and people who stop to look. */
let city: CityApi;
beforeAll(() => { city = createCityApi(generatePlan(1740)); }, 60000);
const home = () => { const l = city.landmark('ea_nasir') ?? city.landmark('home')!; return city.nearestNode(l.x, l.z); };
const HOUR: Record<string, number> = { burglar: 23, night_watch: 23, wrestlers: 17, offering_bearers: 8 };

describe('a day of rain', () => {
  // Month VIII (day 1 is its first): one day in seven.
  const wet = Array.from({ length: 26 }, (_, i) => i + 2).find((d) => rains(1740, d, 0.15))!, dry = Array.from({ length: 26 }, (_, i) => i + 2).find((d) => !rains(1740, d, 0.15))!;
  const told = async (day: number, hour: number) => {
    const w = await world(city, home(), hour, day), said: string[] = []; w.street.hush = true;
    w.g.ui.toast = (t: string) => said.push(t); w.step(5); return { w, said };
  };
  it('is told once, at first light and not at midnight', async () => {
    const { w, said } = await told(wet, 3); expect(w.g.mud).toBe(1); expect(said).toEqual([]);
    w.g.clock.set(wet, 6); w.step(5); expect(said).toHaveLength(1); expect(said[0]).toMatch(/mud/); w.step(60); expect(said).toHaveLength(1);
  });
  it('dries out by evening, and a dry day has no mud', async () => {
    const { w } = await told(wet, 12); expect(w.g.mud).toBe(1); w.g.clock.set(wet, 15.5); w.step(2); expect(w.g.mud).toBeGreaterThan(0.2); expect(w.g.mud).toBeLessThan(0.8); w.g.clock.set(wet, 19); w.step(2); expect(w.g.mud).toBe(0);
    const d = await told(dry, 8); expect(d.w.g.mud).toBe(0); expect(d.said).toEqual([]);
  });
  it('has fewer of the things that want dry ground', () => {
    const share = (mud: number) => {
      const d = new Director(5, HAPPENINGS), m: Mood = { hour: 10, day: 2, heat: 0, job: false, free: true, mud }; let n = 0, k = 0;
      for (let t = 0; t < 60000; t++) { const q = d.step(0.5, m, false); if (q.length) { d.began(q[0]!); k++; if (HAPPENINGS.find((h) => h.id === q[0])!.dry) n++; } } return n / k;
    };
    expect(HAPPENINGS.filter((h) => h.dry).length).toBeGreaterThan(3); expect(share(1)).toBeLessThan(share(0) * 0.7);
  });
});

describe('a scene in a crowded lane', () => {
  async function staged(id: string) {
    const canal = city.plan.water.find((q) => q.id === 'canal')!.outline[10]!, spots = id === 'drifting_boat' ? [canal] : [...city.anchors('stall').filter((_, i) => i % 40 === 0), home(), city.landmark('five_ways')!, city.landmark('school')!];
    const w = await world(city, city.nearestNode(spots[0]!.x, spots[0]!.z), HOUR[id] ?? 10), heard: { t: number; what: string; at: any }[] = [], shouts: number[] = [];
    w.street.hush = true; w.g.audio.play = (what: string, o: any) => heard.push({ t: w.g.tick, what, at: o?.at });
    const say = w.npcs.say.bind(w.npcs); w.npcs.say = ((n: number, text: string, o: any) => { if (o?.shout) shouts.push(w.g.tick); say(n, text, o); }) as never;
    for (const s of spots) { w.put(city.nearestNode(s.x, s.z)); w.step(40); for (let k = 0; k < 6; k++) { const t0 = w.g.tick; heard.length = shouts.length = 0; if (w.street.stage(id, true)) return { w, heard, shouts, t0 }; } }
    throw new Error(`${id}: no place`);
  }
  for (const def of HAPPENINGS) it(`${def.id} can be heard to begin`, async () => {
    const { w, heard, shouts, t0 } = await staged(def.id), sc = w.street.scene!; w.step(2); const at = { ...sc.focus }; w.step(200);
    expect(heard.filter((h) => h.t <= t0 + 60 && h.at && Math.hypot(h.at.x - at.x, h.at.z - at.z) < 12), 'a sound').not.toEqual([]);
    // A thief at a wall is the one who has nothing to announce.
    if (def.id !== 'burglar') expect(shouts.length, 'a shout').toBeGreaterThan(0);
  }, 60000);
  it('passers-by stand back in a loose ring and look, and go home afterwards', async () => {
    const { w } = await staged('diviner'), s = w.street.scene!, ring = () => (w.street as any).reactions.lent.map((l: any) => w.npcs.get(l.id)!);
    w.step(60 * 16); const c = s.site.at, r = ring(); expect(r.length).toBeGreaterThanOrEqual(3); expect(r.length).toBeLessThanOrEqual(8);
    const there = r.filter((n: any) => { const d = Math.hypot(n.position.x - c.x, n.position.z - c.z); return d > 3 && d < 7; }); expect(there.length).toBeGreaterThanOrEqual(2);
    for (const n of there) if (n.state !== 'walking') { const yaw = Math.atan2(-(c.x - n.position.x), -(c.z - n.position.z)); expect(Math.cos(n.yaw - yaw)).toBeGreaterThan(0.6); }
    s.finish('done'); w.step(60); for (const n of r) expect(w.npcs.orderOf(n.id)?.kind ?? 'default').toBe('default');
  }, 60000);
});
