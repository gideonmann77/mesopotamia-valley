import { beforeAll, describe, expect, it } from 'vitest';
import type { CityApi } from '../src/core/api';
import { generatePlan } from '../src/city/plan';
import { createCityApi } from '../src/city/queries';
import { Director, GAP, MEMORY, type Mood } from '../src/happenings/director';
import { smoothWay, Trail } from '../src/happenings/trail';
import { about, flow, herdHour } from '../src/happenings/traffic/schedule';
import { LEADS, SPACING, trainEnds } from '../src/happenings/traffic/trains';
import { lanesOf } from '../src/happenings/traffic/boats';
import { WaterWays } from '../src/happenings/water';
import { setReact } from '../src/npc/mind/react';
import { HAPPENINGS, world } from './happenings-fake';

let city: CityApi;
beforeAll(() => { city = createCityApi(generatePlan(1740)); }, 60000);
const mood = (o: Partial<Mood> = {}): Mood => ({ hour: 10, day: 2, heat: 0, job: false, free: true, ...o });

describe('the director', () => {
  const run = (seed: number, m: (t: number) => Mood, secs: number) => {
    const d = new Director(seed, HAPPENINGS), out: { id: string; t: number }[] = [];
    for (let t = 0; t < secs; t += 0.5) { const q = d.step(0.5, m(t), false); if (q.length) { d.began(q[0]!); out.push({ id: q[0]!, t }); } }
    return out;
  };
  it('lets a minute to two and a half pass between one and the next, and does not repeat itself', () => {
    const o = run(7, () => mood(), 6000);
    expect(o.length).toBeGreaterThan(35);
    for (let i = 1; i < o.length; i++) { expect(o[i]!.t - o[i - 1]!.t).toBeGreaterThanOrEqual(GAP[0] - 1); expect(o[i]!.t - o[i - 1]!.t).toBeLessThanOrEqual(GAP[1] + 1); expect(o.slice(Math.max(0, i - MEMORY + 1), i).map((q) => q.id)).not.toContain(o[i]!.id); }
    expect(new Set(o.map((q) => q.id)).size).toBeGreaterThan(12);
  });
  it('keeps out of jobs, chases and cells', () => {
    for (const m of [mood({ job: true }), mood({ heat: 2 }), mood({ free: false })]) expect(run(7, () => m, 1000)).toEqual([]);
  });
  it('is the same for the same seed and the same day', () => { expect(run(3, () => mood(), 2000)).toEqual(run(3, () => mood(), 2000)); expect(run(4, () => mood(), 2000)).not.toEqual(run(3, () => mood(), 2000)); });
  it('knows day from night', () => {
    const at = (h: number) => HAPPENINGS.filter((q) => q.weight(mood({ hour: h })) > 0).map((q) => q.id);
    expect(at(2)).toEqual(expect.arrayContaining(['burglar', 'night_watch'])); expect(at(2)).not.toContain('cutpurse'); expect(at(11)).not.toContain('burglar'); expect(at(11).length).toBeGreaterThan(13);
  });
  it('has at least fourteen, and names no codex entry that is not there', async () => {
    const codex = (await import('../src/content/data/codex.json')).default as unknown as { id: string }[], ids = new Set(codex.map((c) => c.id));
    expect(HAPPENINGS.length).toBeGreaterThanOrEqual(14); expect(new Set(HAPPENINGS.map((h) => h.id)).size).toBe(HAPPENINGS.length);
    for (const h of HAPPENINGS) { expect(h.codex.length).toBeLessThanOrEqual(2); for (const c of h.codex) expect(ids.has(c), c).toBe(true); }
  });
});

describe('the traffic by the hour', () => {
  it('is busy by day and thin at night', () => {
    expect(flow('trains', 9)).toBe(1); expect(flow('trains', 1)).toBe(0); expect(flow('trains', 12.5)).toBeLessThan(flow('trains', 10));
    expect(flow('fishers', 6)).toBe(1); expect(flow('fishers', 13)).toBe(0); expect(flow('bricks', 10)).toBe(1); expect(flow('bricks', 20)).toBe(0); expect(flow('boats', 2)).toBeGreaterThan(0);
    expect(herdHour(6)).toBe('out'); expect(herdHour(17)).toBe('in'); expect(herdHour(12)).toBeNull();
    for (let i = 0; i < 9; i++) if (about('trains', i + 1, 10, 6)) expect(about('trains', i, 10, 6)).toBe(true);
  });
});

describe('a donkey train in the lanes', () => {
  it('keeps every beast on open ground, in line and apart, from the gate and the quays to the stores', () => {
    const ends = trainEnds({ city }), heads = ends.filter((e) => e.what === 'gate' || e.what === 'quay'), tails = ends.filter((e) => e.what === 'store' || e.what === 'market');
    expect(heads.length).toBeGreaterThanOrEqual(3); expect(tails.length).toBeGreaterThanOrEqual(4);
    let bad = 0, n = 0;
    for (const a of heads) for (const b of tails) {
      const p = city.findPath(a.p, b.p); expect(p, `${a.what} ${b.what}`).not.toBeNull();
      const T = new Trail(smoothWay(p!.points, city)), q = { x: 0, y: 0, z: 0, yaw: 0 };
      for (let s = 14; s < T.length; s += 2) for (let i = 0; i < 5; i++) { T.at(s - LEADS - i * SPACING, q); n++; if (!city.walkable(q.x, q.z)) bad++; }
    }
    expect(bad / n).toBeLessThan(0.02);
  });
  it('goes round a corner in a 2.5 m lane without a flank in the wall', () => {
    // An L of lane 2.5 m wide: beasts 1.3 m long and 0.8 m across with their loads.
    const lane = { walkable: (x: number, z: number) => (Math.abs(x) <= 1.25 && z >= -1.25 && z < 20) || (Math.abs(z) <= 1.25 && x >= -1.25 && x < 20), heightAt: () => 0 };
    const T = new Trail(smoothWay([{ x: 0, z: 18 }, { x: 0, z: 0 }, { x: 18, z: 0 }], lane));
    for (let s = 1; s < T.length - 1; s += 0.1) { const p = T.at(s), y = T.yaw(s, 0.6); for (const [l, w] of [[0.6, 0.4], [0.6, -0.4], [-0.6, 0.4], [-0.6, -0.4]] as const) { const x = p.x - Math.sin(y) * l + Math.cos(y) * w, z = p.z - Math.cos(y) * l - Math.sin(y) * w; expect(lane.walkable(x, z), `${s.toFixed(1)}: ${x.toFixed(2)},${z.toFixed(2)}`).toBe(true); } }
    for (let s = 6; s < T.length; s += 0.5) { const a = { ...T.at(s) }, b = T.at(s - SPACING); expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(1.7); }
  });
});

describe('boats under way', () => {
  it('have lanes along the canal and the moat, a ferry, and fishing water, all of it wet', () => {
    const lanes = lanesOf({ city }, new WaterWays(city)); expect(lanes.map((l) => l.id)).toEqual(expect.arrayContaining(['canal', 'moat_north', 'moat_south', 'west', 'ferry', 'fish_north']));
    for (const l of lanes) for (let s = 1; s < l.trail.length; s += 2) for (const side of [l.keep, -l.keep]) { const p = l.trail.at(s, undefined, side); expect(city.waterAt(p.x, p.z), `${l.id} ${s} ${side}`).not.toBeNull(); }
    for (const l of lanes.filter((q) => q.up)) expect(l.bank.filter(Boolean).length / l.bank.length, l.id).toBeGreaterThan(0.6);
  });
});

describe('the street in the real city', () => {
  it('a boatman thrown out of his boat swims, and shouts only from dry land', async () => {
    const w = await world(city, city.nearestNode(city.landmark('north_harbour')!.x, city.landmark('north_harbour')!.z), 10); w.street.hush = true; w.step(3);
    const b = w.street.boats!.boats.find((q) => q.lane.id === 'canal')!; w.put(city.nearestNode(b.boat.position.x, b.boat.position.z)); w.step(120);
    expect(b.crew.length).toBe(1); const man = b.crew[0]!.p.npc!; w.boats.board(b.boat.id); let swam = 0, dry = 0;
    for (let i = 0; i < 1380; i++) { w.step(1); const o = w.npcs.orderOf(man.id) as any, q = city.waterAt(man.position.x, man.position.z), deep = q && city.heightAt(man.position.x, man.position.z) < q.level - 0.06; if (deep && i > 3) expect((man as any).once ?? null, 'a gesture over the stroke').toBeNull(); if (i === 20) setReact(w.npcs, man as any, 'angry', 9, w.me.position.x, w.me.position.z); if (deep && i > 3 && (i < 20 || i > 23)) expect((man as any).pose, `step ${i}`).toBe('swim'); if (o.anim === 'swim') swam++; if (o.anim === 'shout') { dry++; expect(deep, 'shouting in the water').toBeFalsy(); } }
    expect(swam).toBeGreaterThan(30); expect(dry).toBeGreaterThan(0);
  }, 60000);
  it('keeps within its people, fills with traffic, and boats never leave the water', async () => {
    const q = city.quays!.find((k) => k.id === 'karum')!, m = q.line[1]!, n = city.nearestNode(m.x + 6, m.z), w = await world(city, n, 9);
    w.street.hush = true; let most = 0, seen = 0, dry = 0, gang = 0, ms = 0;
    for (let i = 0; i < 240; i++) {
      w.step(59); const t = performance.now(); w.step(1); ms = performance.now() - t; most = Math.max(most, w.street.cast.size);
      for (const b of w.street.boats!.boats) { if (b.crew.length) seen++; if (b.gang.length) gang++; if (!city.waterAt(b.boat.position.x, b.boat.position.z)) dry++; }
    }
    void ms; expect(most).toBeLessThanOrEqual(30); expect(seen).toBeGreaterThan(0); expect(dry).toBe(0); expect(gang).toBeGreaterThan(0);
    // Its own cost, apart from the others'.
    const t = performance.now(); for (let i = 0; i < 600; i++) w.street.fixedUpdate(1 / 60); console.log(`happenings ${((performance.now() - t) / 600).toFixed(3)} ms a step, at most ${most} people`);
  }, 120000);
});
