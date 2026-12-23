import { beforeAll, describe, expect, it, vi } from 'vitest';
import { initRapier } from '../src/physics/world';
import { gateHalf } from '../src/monuments/survey';
import { layRuns, pieces, WALL } from '../src/monuments/wall';
import { LANDING, quayLegs, WATER } from '../src/monuments/water';
import { buttresses, ZIG, ZIG_LEVELS, ZIG_ROUTE } from '../src/monuments/ziggurat';
import { inFrame, monumentWorld } from './monuments-harness';

let w: ReturnType<typeof monumentWorld>;
beforeAll(async () => { await initRapier(); w = monumentWorld(); }, 120000);
vi.setConfig({ testTimeout: 60000 });
const slope = (rise: number, run: number) => (Math.atan2(rise, run) * 180) / Math.PI;
const gate = (id: string) => w.plan.wall.gates.find((g) => g.id === id)!;

describe('the ziggurat', () => {
  it('climbs a hundred steps to exactly the first stage, at a slope a man can run', () => {
    const c = ZIG.central, rise = ZIG_LEVELS[1]! - ZIG_LEVELS[0]!;
    expect(rise).toBeCloseTo(11, 6); expect(rise / 100).toBeGreaterThan(0.09);
    expect(slope(rise, Math.abs(c.to - c.from))).toBeLessThan(35);
    expect(slope(ZIG_LEVELS[2]! - ZIG_LEVELS[1]!, Math.abs(ZIG.upper.to - ZIG.upper.from))).toBeLessThan(35);
    expect(slope(ZIG_LEVELS[3]! - ZIG_LEVELS[2]!, Math.abs(ZIG.last.to - ZIG.last.from))).toBeLessThan(35);
  });
  it('has buttresses at an even pitch near 4.5 m', () => {
    for (const L of [62.5, 43]) { const b = buttresses(L); for (let i = 1; i < b.length; i++) expect(Math.abs(b[i]!.at - b[i - 1]!.at - 4.5)).toBeLessThan(0.8); }
  });
  it('can be run to the top without a jump, and the top holds him', () => {
    const z = w.plan.buildings.find((b) => b.kind === 'ziggurat')!, pts = ZIG_ROUTE.map(([x, , q]) => inFrame(z, x, q)); w.put(pts[0]!.x, 10.1, pts[0]!.z);
    const r = w.go(pts.slice(1)); expect(r, JSON.stringify(r)).toMatchObject({ reached: r.of }); expect(r.y).toBeCloseTo(ZIG_LEVELS[3]!, 0);
  });
  it('can be climbed by either side stair too', () => {
    const z = w.plan.buildings.find((b) => b.kind === 'ziggurat')!, q = -ZIG.s1.hz - ZIG.stairWidth / 2 - 0.35;
    for (const e of [-1, 1]) { const a = inFrame(z, e * (ZIG.side.from + 2), q), b = inFrame(z, e * (ZIG.side.to - 0.5), q); w.put(a.x, 10.1, a.z); const r = w.go([b], { r: 1 }); expect(r.y, JSON.stringify([e, r])).toBeGreaterThan(20.3); }
  });
  it('is reached from the city by both ways up the terrace', () => {
    const z = w.plan.buildings.find((b) => b.kind === 'ziggurat')!;
    for (const [from, to] of [[[94, -60], [70, -60]], [[4, -78], [4, -58]]] as const) { const a = inFrame(z, from[0], from[1]), b = inFrame(z, to[0], to[1]); w.put(a.x, w.city.heightAt(a.x, a.z) + 0.2, a.z); const r = w.go([b]); expect(r, JSON.stringify(r)).toMatchObject({ reached: 1 }); expect(r.y).toBeGreaterThan(9.8); }
  });
});

describe('the wall', () => {
  it('tiles its line with no gap but the gates and breaches', () => {
    const { line, gates, breaches } = w.plan.wall; let checked = 0, bad: string[] = [];
    line.forEach((a, i) => { const b = line[(i + 1) % line.length]!, L = Math.hypot(b.x - a.x, b.z - a.z); for (let t = 0.25; t < L; t += 0.5) {
      const x = a.x + ((b.x - a.x) * t) / L, z = a.z + ((b.z - a.z) * t) / L;
      if (breaches.some((q) => Math.hypot(q.x - x, q.z - z) < q.width / 2 + 16) || gates.some((g) => Math.hypot(g.x - x, g.z - z) < (g.id === 'south_bridge' ? gateHalf(g) + 0.1 : 0))) continue;
      checked++; const y = w.ground(x, 13.6, z); if (!(y > WALL.walk - 0.3)) bad.push(`${x.toFixed(1)},${z.toFixed(1)}:${y.toFixed(1)}`);
    } });
    expect(checked).toBeGreaterThan(5000); expect(bad).toEqual([]);
  });
  it('is cut in pieces that meet end to end', () => {
    for (const r of layRuns(w.city.wallRuns, w.plan.wall.breaches)) { const p = pieces(r); expect(p[0]![0]).toBe(0); expect(p.at(-1)![1]).toBeCloseTo(r.L, 6); for (let i = 1; i < p.length; i++) expect(p[i]![0]).toBe(p[i - 1]![1]); let x = 0; for (const t of r.tops) { expect(t.x0).toBeCloseTo(x, 6); x = t.x1; } expect(x).toBeCloseTo(r.L, 6); }
  });
  it('has towers every 60-80 m on long runs and a stair a man can climb', () => {
    for (const r of layRuns(w.city.wallRuns, w.plan.wall.breaches)) for (let i = 1; i < r.towers.length; i++) { const d = r.towers[i]! - r.towers[i - 1]!; expect(d).toBeGreaterThan(50); expect(d).toBeLessThan(90); }
    expect(slope(WALL.walk - WALL.stair.from, WALL.stair.run)).toBeLessThan(35);
  });
  it('lets him up every stair, and 200 m along the top', () => {
    const runs = layRuns(w.city.wallRuns, w.plan.wall.breaches), bad: unknown[] = []; let n = 0;
    for (const r of runs) for (const f of r.stairs) {
      n++; const z = WALL.half + WALL.stair.width / 2, a = inFrame(r.frame, f.x - f.dir * 1.2, z), b = inFrame(r.frame, f.x + f.dir * (WALL.stair.run + 0.8), z), c = inFrame(r.frame, f.x + f.dir * (WALL.stair.run + 0.8), 0);
      w.put(a.x, 8.4, a.z); const q = w.go([b, c]); if (q.reached < 2 || q.y < 12.8) bad.push([r.frame, f, q]);
    }
    expect(n).toBeGreaterThan(12); expect(bad).toEqual([]);
    // Along the crest over whole runs and their corners, from one breach on.
    let k = runs.findIndex((r) => r.torn[0]), far = 0; const pts: { x: number; z: number }[] = [], f = runs[k]!, s = inFrame(f.frame, 14, 0.3);
    for (; far < 200; k++) { const r = runs[k]!; far += r.L - (pts.length ? 0 : 14); pts.push(inFrame(r.frame, r.L - (r.torn[1] ? 14 : 0.5), 0.3)); if (r.torn[1]) break; }
    expect(far).toBeGreaterThanOrEqual(200); w.put(s.x, 13.2, s.z); const r = w.go(pts, { r: 1.2 }); expect(r, JSON.stringify(r)).toMatchObject({ reached: r.of }); expect(r.low).toBeGreaterThan(12.7);
  });
  it('can be crossed on foot at every breach, both ways', () => {
    for (const b of w.plan.wall.breaches) {
      const run = w.city.wallRuns.reduce((p, q) => { const d = (r: typeof p) => Math.min(Math.hypot(r.a.x - b.x, r.a.z - b.z), Math.hypot(r.b.x - b.x, r.b.z - b.z)); return d(q) < d(p) ? q : p; }), o = run.out;
      for (const s of [1, -1]) { const a = { x: b.x + o.x * 15 * s, z: b.z + o.z * 15 * s }, c = { x: b.x - o.x * 15 * s, z: b.z - o.z * 15 * s }; w.put(a.x, w.city.heightAt(a.x, a.z) + 0.3, a.z); const r = w.go([b, c]); expect(r, JSON.stringify([b, s, r])).toMatchObject({ reached: 2 }); }
    }
  });
});

describe('gates and bridges', () => {
  it('leave every passage clear for a man', () => {
    for (const id of ['great_gate', 'north_postern', 'west_postern', 'south_bridge']) {
      const g = gate(id), half = id === 'great_gate' ? 1.6 : id === 'south_bridge' ? 1.9 : 0.75;
      for (let z = -6; z <= 6; z += 0.4) for (const x of [-half, 0, half]) { const p = inFrame(g, x, z), y = w.ground(p.x, w.city.heightAt(p.x, p.z) + 1.5, p.z); expect(w.physics.capsuleBlocked({ x: p.x, y: y + 0.32, z: p.z }, 0.3, 1.6), `${id} ${x},${z}`).toBe(false); }
      for (const s of [-1, 1]) { const a = inFrame(g, 0, -13 * s), b = inFrame(g, 0, 13 * s); w.put(a.x, w.city.heightAt(a.x, a.z) + 0.3, a.z); const r = w.go([inFrame(g, 0, 0), b]); expect(r, id + JSON.stringify(r)).toMatchObject({ reached: 2 }); }
    }
  });
  it('span their water with a deck at the level given and room for a boat over the big water', () => {
    for (const b of w.city.bridges) for (let i = 0; i <= 20; i++) {
      const t = i / 20, x = b.a.x + (b.b.x - b.a.x) * t, z = b.a.z + (b.b.z - b.a.z) * t, y = b.a.y + (b.b.y - b.a.y) * t;
      expect(w.ground(x, y + 0.6, z), `${b.id} ${t}`).toBeCloseTo(y, 1);
      if (b.water === 'moat' && i === 10) expect(y - 0.16 - WATER).toBeGreaterThan(1.99);
    }
  });
  it('lead from the street through the great gate over the bridge to the quay', () => {
    const g = gate('great_gate'), b = w.city.bridges.reduce((p, q) => (Math.hypot(q.a.x - g.x, q.a.z - g.z) < Math.hypot(p.a.x - g.x, p.a.z - g.z) ? q : p)), a = inFrame(g, 0, 16), far = Math.hypot(b.a.x - g.x, b.a.z - g.z) > Math.hypot(b.b.x - g.x, b.b.z - g.z), [p, q] = far ? [b.b, b.a] : [b.a, b.b], L = Math.hypot(q.x - p.x, q.z - p.z), on = { x: q.x + ((q.x - p.x) / L) * 6, z: q.z + ((q.z - p.z) / L) * 6 };
    w.put(a.x, w.city.heightAt(a.x, a.z) + 0.3, a.z); const r = w.go([inFrame(g, 0, 0), inFrame(g, 0, -10), p, q, on]); expect(r, JSON.stringify(r)).toMatchObject({ reached: 5 });
  });
  it('carry the wall-walk across the towers and the high walks', () => {
    for (const id of ['great_gate', 'north_water_gate', 'west_water_gate', 'canal_mouth', 'north_postern', 'west_postern']) { const g = gate(id), h = gateHalf(g) + 5, a = inFrame(g, -h, 0), b = inFrame(g, h, 0); w.put(a.x, 13.2, a.z); const r = w.go([b]); expect(r, id + JSON.stringify(r)).toMatchObject({ reached: 1 }); expect(r.low, id).toBeGreaterThan(12.7); }
  });
});

describe('quays', () => {
  it('have landings no more than 40 m apart that a swimmer can come out on', () => {
    const bad: unknown[] = []; let n = 0;
    for (const q of w.city.quays) for (const leg of quayLegs(q, (x, z) => w.city.heightAt(x, z))) {
      for (let i = 1; i < leg.steps.length; i++) expect(leg.steps[i]! - leg.steps[i - 1]!).toBeLessThan(40);
      leg.steps.forEach((x, i) => { const d = i % 2 ? -1 : 1, a = inFrame(leg.frame, x - d * 3.4, -LANDING.width / 2), b = inFrame(leg.frame, x + d * 2.4, -LANDING.width / 2), c = inFrame(leg.frame, x + d * 2.6, 1); n++; w.put(a.x, Math.max(WATER - 1.2, w.city.heightAt(a.x, a.z) + 0.1), a.z); const r = w.go([b, c]); if (r.reached < 2 || r.y < leg.tiers[0]!.y - 0.1) bad.push([q.id, x, r]); });
    }
    expect(n).toBeGreaterThan(8); expect(bad).toEqual([]);
  });
});

describe('the plan\'s people in the temples', () => {
  it('have their beds and work on open floor, not in the masonry', () => {
    const bad = w.plan.anchors.filter((a) => a.building !== undefined && w.survey.taken.has(a.building) && (a.kind === 'bed' || a.kind === 'work') && w.plan.buildings[a.building]!.court)
      .filter((a) => w.physics.capsuleBlocked({ x: a.x, y: a.y + 0.45, z: a.z }, 0.25, 1.1)).map((a) => `${w.plan.buildings[a.building!]!.place} ${a.kind}/${a.what} ${a.y.toFixed(1)}`);
    expect(bad).toEqual([]);
  });
});
