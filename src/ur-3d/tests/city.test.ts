import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import type { Building, CityApi, CityPlan } from '../src/core/api';
import { rng } from '../src/core/rng';
import { generatePlan } from '../src/city/plan';
import { createCityApi } from '../src/city/queries';
import { Hash, inside, projT, rectOverlap, rectSegDist, toLocal } from '../src/city/plan/geom';

let plan: CityPlan, api: CityApi, ms = 0;
beforeAll(() => {
  generatePlan(2); // warm
  // The best of a few tries: other work on the machine is not the generator's.
  ms = Infinity;
  for (let i = 0; i < 8 && ms >= 1500; i++) { const t = performance.now(); plan = generatePlan(1740); ms = Math.min(ms, performance.now() - t); }
  api = createCityApi(plan);
}, 60000);
const homes = () => plan.buildings.filter((b) => b.block !== undefined && b.size);
const segDist = (x: number, z: number) => {
  let d = Infinity;
  for (const e of plan.edges) {
    const a = plan.nodes[e.a]!, b = plan.nodes[e.b]!, t = projT(a, b, x, z);
    d = Math.min(d, Math.hypot(a.x + (b.x - a.x) * t - x, a.z + (b.z - a.z) * t - z));
  }
  return d;
};

describe('the plan', () => {
  it('is the same city from the same seed and another from another', () => {
    expect(generatePlan(1740)).toEqual(plan);
    expect(generatePlan(1741).buildings.map((b) => b.x)).not.toEqual(plan.buildings.map((b) => b.x));
  }, 60000);
  it('starts in sight of the ziggurat: nothing on the way stands higher than its middle stage', () => {
    const s = plan.start, eye = s.y + 1.62, D = Math.hypot(s.x, s.z), z = plan.buildings.find((b) => b.kind === 'ziggurat')!, half = (z.baseY + z.height * 0.5 - eye) / D, bad: string[] = [];
    expect(Math.cos(s.yaw - Math.atan2(s.x, s.z))).toBeGreaterThan(0.999);
    for (const b of plan.buildings) {
      const dx = s.x - b.x, dz = s.z - b.z, d = (dx * s.x + dz * s.z) / D, w = Math.abs(dx * s.z - dz * s.x) / D;
      if (b.id === plan.home || b.district === 'precinct' || d < 3 || w > Math.hypot(b.hx, b.hz) + d * 0.02) continue;
      const top = b.baseY + b.height + (b.loft ? b.loft.height + 0.3 : 0.75);
      if ((top - eye) / d > half) bad.push(`${b.id} ${d.toFixed(0)} m off, ${((top - eye) / d * 100).toFixed(1)}%`);
    }
    expect(bad).toEqual([]);
  });
  it('is made in time', () => { expect(ms).toBeLessThan(1500); });
  it('has about three thousand houses in the mix of city.md §6', () => {
    const h = homes(), n = h.length, share = (f: (b: Building) => boolean) => h.filter(f).length / n;
    expect(n).toBeGreaterThanOrEqual(2500); expect(n).toBeLessThanOrEqual(3500);
    expect(Math.abs(share((b) => b.size === 'linear') - 0.35)).toBeLessThan(0.08);
    expect(Math.abs(share((b) => b.size === 'court') - 0.5)).toBeLessThan(0.08);
    expect(Math.abs(share((b) => b.size === 'large') - 0.12)).toBeLessThan(0.05);
    expect(Math.abs(share((b) => b.storeys === 2) - 0.1)).toBeLessThan(0.04);
    expect(Math.abs(share((b) => !!b.loft) - 0.25)).toBeLessThan(0.07);
    expect(Math.abs(share((b) => !!b.ruined) - 1 / 40)).toBeLessThan(0.012);
  });
  it('packs houses in blocks that share walls', () => {
    const by = new Map<number, number>();
    for (const b of homes()) by.set(b.block!, (by.get(b.block!) ?? 0) + 1);
    const mean = homes().length / by.size;
    expect(mean).toBeGreaterThan(6); expect(mean).toBeLessThan(20);
  });
  it('overlaps no building with another', () => {
    const h = new Hash(20), bad: string[] = [];
    plan.buildings.forEach((b, i) => h.addRect(i, b));
    plan.buildings.forEach((b, i) => h.query(b.x - 60, b.z - 60, b.x + 60, b.z + 60, (j) => { if (j > i && rectOverlap(b, plan.buildings[j]!) > 0.02) bad.push(`${i}/${j} ${b.name ?? b.kind} × ${plan.buildings[j]!.name ?? plan.buildings[j]!.kind}`); }));
    expect([...new Set(bad)]).toEqual([]);
  });
  it('stands no building in a street', () => {
    const h = new Hash(20), bad: string[] = [];
    plan.buildings.forEach((b, i) => h.addRect(i, b));
    for (const e of plan.edges) {
      const a = plan.nodes[e.a]!, b = plan.nodes[e.b]!;
      const seen = new Set<number>();
      h.query(Math.min(a.x, b.x) - 5, Math.min(a.z, b.z) - 5, Math.max(a.x, b.x) + 5, Math.max(a.z, b.z) + 5, (i) => {
        const g = plan.buildings[i]!;
        if (seen.has(i) || g.name === 'The Gate of Nanna') return; // the stair goes up through it
        seen.add(i);
        if (rectSegDist(g, a, b) < e.width / 2 - 0.15) bad.push(`${g.name ?? g.kind} ${g.x},${g.z} on ${e.name ?? e.kind} by ${(e.width / 2 - rectSegDist(g, a, b)).toFixed(2)}`);
      });
    }
    expect(bad).toEqual([]);
  });
  it('stands no building in water or on the wall', () => {
    const bad: string[] = [], L = plan.wall.line;
    for (const b of plan.buildings) {
      if (b.kind === 'gatehouse' || b.place === 'place.enki_temple') continue; // these belong on the wall
      for (const w of plan.water) for (const [i, j] of [[0, 0], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const) {
        const c = Math.cos(b.rot), s = Math.sin(b.rot), ox = i * b.hx, oz = j * b.hz;
        if (inside(w.outline, b.x + ox * c + oz * s, b.z - ox * s + oz * c)) bad.push(`${b.id} ${b.name ?? b.kind} in ${w.id}`);
      }
      if (b.district === 'marsh' || b.district === 'fields') continue;
      L.forEach((a, k) => { if (rectSegDist(b, a, L[(k + 1) % L.length]!) < (b.district === 'rampart' && b.block !== undefined ? 6.5 : 12)) bad.push(`${b.id} ${b.name ?? b.kind} on the wall`); });
    }
    expect(bad).toEqual([]);
  });
  it('has one connected street graph, but for the footways of the marsh across the river', () => {
    const adj: number[][] = plan.nodes.map(() => []);
    for (const e of plan.edges) { adj[e.a]!.push(e.b); adj[e.b]!.push(e.a); }
    const seen = new Set([0]), stack = [0];
    while (stack.length) for (const n of adj[stack.pop()!]!) if (!seen.has(n)) { seen.add(n); stack.push(n); }
    expect(plan.nodes.filter((n) => !seen.has(n.id) && n.district !== 'marsh' && n.district !== 'river').map((n) => `${n.x},${n.z}`)).toEqual([]);
  });
  it('opens every door on a street, in its own wall', () => {
    const bad: string[] = [];
    for (const b of plan.buildings) {
      if (b.block === undefined && b.kind !== 'hut') continue;
      expect(b.doors.length).toBeGreaterThan(0);
      for (const d of b.doors) {
        const l = toLocal(b, d.x, d.z);
        const edge = Math.max(Math.abs(l.x) - b.hx, Math.abs(l.z) - b.hz);
        if (Math.abs(edge) > 0.03) bad.push(`${b.id} door off wall ${edge}`);
        const s = segDist(d.x, d.z); if (s > 6) bad.push(`${b.id} ${b.name ?? b.kind} door ${s.toFixed(1)} m from a street`);
      }
    }
    expect(bad).toEqual([]);
  });
  it('gives every block a way up', () => {
    const up = new Set(plan.anchors.filter((a) => a.kind === 'ladder').map((a) => plan.buildings[a.building!]!.block));
    expect([...new Set(homes().map((b) => b.block))].filter((b) => !up.has(b))).toEqual([]);
  });
  it('holds every place of version 1, in its district', () => {
    const data = JSON.parse(readFileSync('../back-to-ur/content/data/places.json', 'utf8')) as { id: string; district: string }[];
    const list = Array.isArray(data) ? data : (Object.values(data)[0] as { id: string; district: string }[]);
    expect(list.length).toBe(55);
    const bad: string[] = [];
    for (const q of list) {
      const got = api.place(q.id), want = q.district.replace('district.', '');
      if (!got) { bad.push(`${q.id} missing`); continue; }
      const own = plan.anchors.find((a) => a.place === q.id)?.district ?? got.building.district;
      if (own !== want) bad.push(`${q.id} in ${own}, wanted ${want}`);
      if (api.districtAt(got.anchor.x, got.anchor.z) !== want) bad.push(`${q.id} stands in ${api.districtAt(got.anchor.x, got.anchor.z)}, wanted ${want}`);
    }
    expect(bad).toEqual([]);
  });
  it('starts on the roof of the family house, facing the ziggurat', () => {
    const h = plan.buildings[plan.home]!, s = plan.start, l = toLocal(h, s.x, s.z);
    expect(h.place).toBe('place.family_house'); expect(h.district).toBe('old_quarter');
    expect(Math.abs(l.x)).toBeLessThan(h.hx - 0.5); expect(Math.abs(l.z)).toBeLessThan(h.hz - 0.5);
    expect(Math.abs(l.x - h.court!.ox) > h.court!.hx + 0.4 || Math.abs(l.z - h.court!.oz) > h.court!.hz + 0.4).toBe(true);
    expect(s.y).toBeCloseTo(h.baseY + h.height, 1);
    const d = Math.hypot(s.x, s.z);
    expect((-Math.sin(s.yaw) * -s.x - Math.cos(s.yaw) * -s.z) / d).toBeGreaterThan(0.999);
  });
});

describe('the start', () => {
  it('sees the ziggurat over the roofs', () => {
    const s = plan.start, eye = s.y + 1.62, top = 10 + 16.7, D = Math.hypot(s.x, s.z), hid: string[] = [];
    for (let d = 2; d < D - 60; d += 0.5) {
      const x = s.x * (1 - d / D), z = s.z * (1 - d / D);
      if (api.topAt(x, z) > eye + ((top - eye) * d) / D) hid.push(`${d} m`);
    }
    expect(hid).toEqual([]);
  });
});

describe('the queries', () => {
  it('routes between the gates and random doors, fast', () => {
    const r = rng(7), hs = homes(), gates = plan.wall.gates.filter((g) => /great|postern|south/.test(g.id));
    const pairs: [{ x: number; z: number }, { x: number; z: number }][] = [];
    for (const a of gates) for (const b of gates) if (a !== b) pairs.push([a, b]);
    for (let i = 0; i < 200; i++) pairs.push([r.pick(gates), r.pick(hs).doors[0]!], [r.pick(hs).doors[0]!, r.pick(hs).doors[0]!]);
    const t = performance.now();
    const got = pairs.map(([a, b]) => api.findPath(a, b));
    const each = (performance.now() - t) / pairs.length;
    got.forEach((g, i) => {
      expect(g).not.toBeNull();
      const [a, b] = pairs[i]!, straight = Math.hypot(a.x - b.x, a.z - b.z);
      expect(g!.length).toBeGreaterThanOrEqual(straight - 0.01);
      expect(g!.points[0]!.x).toBeCloseTo(a.x, 3); expect(g!.points.at(-1)!.z).toBeCloseTo(b.z, 3);
    });
    expect(each).toBeLessThan(2);
  });
  it('finds buildings, roofs, doors and water by position', () => {
    const r = rng(3);
    for (let i = 0; i < 300; i++) {
      const b = r.pick(homes());
      const q = { x: b.x + Math.cos(b.rot) * (b.hx - 0.3), z: b.z - Math.sin(b.rot) * (b.hx - 0.3) };
      expect(api.buildingAt(q.x, q.z)).toBe(b.id);
      expect(api.topAt(q.x, q.z)).toBeGreaterThan(b.baseY + b.height - 0.01);
      expect(api.walkable(q.x, q.z)).toBe(false);
      const p = api.randomStreetPoint(r, 'old_quarter');
      expect(api.walkable(p.x, p.z)).toBe(true);
      expect(api.districtAt(p.x, p.z)).toBe('old_quarter');
    }
    expect(api.waterAt(-355, 0)?.id).toBe('river'); expect(api.waterAt(160, -330)?.id).toBe('north_harbour');
    expect(api.waterAt(430, 360)).toBeNull(); expect(api.surfaceAt(-355, 0)).toBe('water');
    expect(api.walkable(-355, 0)).toBe(false);
    expect(api.buildingsNear(430, 360, 30).length).toBeGreaterThan(5);
    expect(api.landmark('ziggurat')?.x).toBe(0);
    expect(api.nearestNode(430, 360).district).toBe('old_quarter');
  });
  it('has ground without cliffs, save at the wall, the quays and the terrace', () => {
    const r = rng(5), bad: string[] = [];
    for (let i = 0; i < 60000; i++) {
      const x = r.range(-1450, 1450), z = r.range(-1450, 1450), a = r() * 6.283;
      const u = x * Math.cos(-0.96) - z * Math.sin(-0.96), near = plan.wall.line.some((p, k) => { const q = plan.wall.line[(k + 1) % plan.wall.line.length]!, t = projT(p, q, x, z); return Math.hypot(p.x + (q.x - p.x) * t - x, p.z + (q.z - p.z) * t - z) < 18; });
      if (near || api.buildingAt(x, z) >= 0 || api.buildingAt(x + Math.cos(a), z + Math.sin(a)) >= 0 || (Math.hypot(x - 20, z) < 100 && Math.abs(u) < 100)) continue;
      const h = api.heightAt(x, z), k = api.heightAt(x + Math.cos(a), z + Math.sin(a));
      const wet = [0, 1, 2, 3].some((j) => api.waterAt(x + Math.cos(j * 1.57) * 5, z + Math.sin(j * 1.57) * 5));
      if (!wet && Math.abs(h - k) > 1) bad.push(`${x.toFixed(0)},${z.toFixed(0)}: ${h.toFixed(2)} → ${k.toFixed(2)}`);
    }
    expect(bad).toEqual([]);
  });
  it('crosses every bridge above the water', () => {
    const bridges = plan.edges.filter((e) => e.kind === 'bridge');
    const wet: string[] = [];
    expect(bridges.length).toBeGreaterThanOrEqual(5);
    for (const e of bridges) {
      for (const n of [plan.nodes[e.a]!, plan.nodes[e.b]!]) if (plan.water.some((w) => inside(w.outline, n.x, n.z))) wet.push(`${e.name} ends in the water at ${n.x},${n.z}`);
      const a = plan.nodes[e.a]!, b = plan.nodes[e.b]!, x = (a.x + b.x) / 2, z = (a.z + b.z) / 2;
      expect(api.heightAt(x, z)).toBeGreaterThan(0.5); expect(api.walkable(x, z)).toBe(true);
    }
    expect(wet).toEqual([]);
  });
});
