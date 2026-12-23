import { beforeAll, describe, expect, it } from 'vitest';
import type { CityApi } from '../src/core/api';
import { generatePlan } from '../src/city/plan';
import { createCityApi } from '../src/city/queries';
import { riteOf } from '../src/happenings/festival';
import { world } from './happenings-fake';

/** What the street does of itself, with nobody staging anything. */
let city: CityApi;
beforeAll(() => { city = createCityApi(generatePlan(1740)); }, 60000);
const home = () => { const l = city.landmark('ea_nasir') ?? city.landmark('home')!; return city.nearestNode(l.x, l.z); };
const began = (w: any) => w.g.log.filter((l: any) => l.type === 'happening' && l.e.phase === 'began');

describe('left to itself', () => {
  it('something happens within a few minutes, out of his sight, 20 to 65 m away; and nothing during a job or a chase', async () => {
    const w = await world(city, home(), 9); let far: number[] = [];
    w.g.events.on('happening', (e: any) => { if (e.phase === 'began') far.push(Math.hypot(e.at.x - w.me.position.x, e.at.z - w.me.position.z)); });
    w.step(60 * 480); expect(far.length).toBeGreaterThanOrEqual(3);
    for (const d of far) { expect(d).toBeGreaterThan(20); expect(d).toBeLessThan(65); }
    expect(w.street.cast.size).toBeLessThanOrEqual(30);
    for (const stop of ['job', 'heat']) { const q = await world(city, home(), 9); if (stop === 'job') q.g.jobs.active = { id: 'x' }; else q.g.heat.level = 2; q.step(60 * 100); expect(began(q)).toEqual([]); }
  }, 120000);
  it('the god goes by on his days', async () => {
    const w = await world(city, home(), 9);
    expect(riteOf(w.g, 7, 15)).toMatchObject({ boat: true, public: true }); expect(riteOf(w.g, 8, 15)?.public).toBe(false); expect(riteOf(w.g, 8, 9)).toBeNull();
    // Day 15 is the 15th of month VIII: the full moon.
    w.street.hush = true; w.g.clock.set(15, 17.7); expect([w.g.clock.month, w.g.clock.dayOfMonth]).toEqual([8, 15]);
    const gate = city.landmark('court_of_nanna')!, n = city.nearestNode(gate.x + 60, gate.z + 40); w.put(n); let here = 0, most = 0;
    for (let i = 0; i < 150; i++) { w.step(60); if (w.street.procession.here) here++; most = Math.max(most, w.street.cast.size); }
    expect(began(w).map((l: any) => l.e.id)).toContain('rite.full_moon'); expect(here).toBeGreaterThan(5); expect(most).toBeLessThanOrEqual(30);
  }, 120000);
  it('the flock comes in at dusk past where he stands', async () => {
    const g = city.plan.wall.gates.find((q) => q.id === 'great_gate')!, w = await world(city, city.nearestNode(g.x - 70, g.z), 16); w.street.hush = true; let near = 99;
    for (let i = 0; i < 170; i++) { w.step(60); const a = w.street.herds.at; if (a) near = Math.min(near, Math.hypot(a.x - w.me.position.x, a.z - w.me.position.z)); }
    expect(near).toBeLessThan(9);
  }, 120000);
  it('the day’s weather is told once a day', async () => { const w = await world(city, home(), 9); w.step(30); const n = () => w.g.log.filter((l: any) => l.type === 'weather').length; expect(n()).toBe(1); w.g.clock.set(3, 6); w.step(5); expect(n()).toBe(2); });
  it('a stall gone over draws lookers-on, who go back to their day', async () => {
    const st = city.anchors('stall').find((a) => city.anchors('stall').filter((b) => Math.hypot(a.x - b.x, a.z - b.z) < 20).length > 5)!, w = await world(city, city.nearestNode(st.x, st.z), 10); w.street.hush = true; w.step(600); const p = { ...w.me.position };
    for (let i = 0; i < 6; i++) w.g.events.emit('prop-broken', { propId: 900 + i, kind: 'pot', at: p, value: 3 });
    w.step(30); const lent = [...(w.street as any).reactions.lent]; expect(lent.length).toBeGreaterThan(0);
    w.step(60 * 24); for (const l of lent) expect(w.npcs.orderOf(l.id).kind).toBe('default');
  }, 60000);
});
