import { beforeAll, describe, expect, it } from 'vitest';
import type { Anchor, CityPlan, Vec2 } from '../src/core/api';
import { rng } from '../src/core/rng';
import { generatePlan } from '../src/city/plan';
import { City } from '../src/city/queries';
import { CANAL } from '../src/city/plan/data';
import { curve, inside, lerp, dist } from '../src/city/plan/geom';

let plan: CityPlan, city: City;
beforeAll(() => { plan = generatePlan(1740); city = new City(plan); }, 60000);
const depth = (x: number, z: number) => city.depthAt(x, z);
const along = (l: Vec2[], step: number) => l.slice(1).flatMap((b, i) => { const a = l[i]!, n = Math.ceil(dist(a, b) / step); return Array.from({ length: n + 1 }, (_, k) => ({ x: lerp(a.x, b.x, k / n), z: lerp(a.z, b.z, k / n), nx: (b.z - a.z) / dist(a, b), nz: -(b.x - a.x) / dist(a, b) })); });

describe('water', () => {
  it('is reported where the bed is under it, and nowhere else', () => {
    const r = rng(4), bad: string[] = []; let wet = 0;
    for (let i = 0; i < 120000; i++) {
      const w = r.pick(plan.water), q = r.pick(w.outline), x = q.x + r.range(-40, 40), z = q.z + r.range(-40, 40);
      if (Math.abs(x) > 1500 || Math.abs(z) > 1500 || city.buildingAt(x, z) >= 0) continue;
      const got = city.waterAt(x, z), d = -0.8 - city.ground.height(x, z);
      if (got) { wet++; if (d <= 0.05) bad.push(`dry at ${x.toFixed(1)},${z.toFixed(1)} (${got.id}, ${d.toFixed(2)})`); if (Math.abs(depth(x, z) - d) > 1e-6) bad.push('depth'); }
      else { expect(depth(x, z)).toBe(0); if (d > 0.06 && plan.water.some((v) => inside(v.outline, x, z))) bad.push(`missed at ${x.toFixed(1)},${z.toFixed(1)}`); }
    }
    expect(wet).toBeGreaterThan(30000); expect(bad.slice(0, 10)).toEqual([]);
  });
  it('floats a boat from the kārum round the moat to the river, into both harbours and along the whole canal', () => {
    // Cells of 2 m with a metre of water all round them.
    const S = 2, X0 = -460, Z0 = -600, NX = 640, NZ = 780, ok = new Uint8Array(NX * NZ), seen = new Uint8Array(NX * NZ);
    for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) { const x = X0 + i * S, z = Z0 + j * S; let o = 1; for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]] as const) if (depth(x + a, z + b) < 1) o = 0; ok[j * NX + i] = o; }
    const cell = (x: number, z: number) => { let best = -1, bd = 7; for (let j = 0; j < NZ; j++) for (let i = 0; i < NX; i++) if (ok[j * NX + i]) { const d = Math.hypot(X0 + i * S - x, Z0 + j * S - z); if (d < bd) { bd = d; best = j * NX + i; } } return best; };
    const todo = [cell(637, 180)]; expect(todo[0]).toBeGreaterThanOrEqual(0); seen[todo[0]!] = 1;
    while (todo.length) { const c = todo.pop()!, i = c % NX; for (const n of [i > 0 ? c - 1 : -1, i < NX - 1 ? c + 1 : -1, c - NX, c + NX]) if (n >= 0 && n < NX * NZ && ok[n] && !seen[n]) { seen[n] = 1; todo.push(n); } }
    const C = curve(CANAL, 20), goals: Record<string, Vec2> = { 'river to the north': { x: -355, z: -345 }, 'river to the south': { x: 380, z: 905 }, 'north harbour quay': { x: 110, z: -268 }, 'east quay': { x: 235, z: -268 }, 'west harbour quay': { x: 5, z: 285 }, 'canal mouth': { x: 30, z: 640 } };
    C.forEach((q, i) => { if (i % 4 === 0) goals[`canal ${i}`] = q; });
    expect(Object.entries(goals).filter(([, q]) => { const c = cell(q.x, q.z); return c < 0 || !seen[c]; }).map(([k]) => k)).toEqual([]);
  });
  it('is deep along the working quays, though the harbours are half silted', () => {
    const bad: string[] = [];
    for (const q of city.quays) {
      const s = q.landLeft ? -1 : 1, need = q.id.startsWith('north') || q.id === 'karum' ? 2 : 1.5;
      void s;
      for (const p of along(q.line, 3)) { const side = [1, -1].map((k) => Math.max(depth(p.x + p.nx * 5 * k, p.z + p.nz * 5 * k))), k = side[0]! > side[1]! ? 1 : -1; for (const o of [3, 5, 9]) { const d = depth(p.x + p.nx * o * k, p.z + p.nz * o * k); if (d < need && q.line.every((v) => dist(p, v) > 9)) bad.push(`${q.id} ${p.x.toFixed(0)},${p.z.toFixed(0)} +${o}: ${d.toFixed(2)}`); } }
    }
    expect(bad).toEqual([]);
    for (const id of ['north_harbour', 'west_harbour']) {
      const w = plan.water.find((v) => v.id === id)!, r = rng(9); let n = 0, mud = 0;
      for (let i = 0; i < 6000; i++) { const x = r.range(-80, 270), z = r.range(-420, 390); if (!inside(w.outline, x, z)) continue; n++; if (depth(x, z) < 0.5) mud++; }
      expect(mud / n, id).toBeGreaterThan(0.08); expect(mud / n, id).toBeLessThan(0.5);
    }
  });
  it('leaves a channel 8 m wide and 1.5 m deep through both water gates', () => {
    for (const id of ['north_water_gate', 'west_water_gate']) {
      const g = plan.wall.gates.find((v) => v.id === id)!, t = { x: Math.cos(g.rot), z: -Math.sin(g.rot) };
      for (let o = -4; o <= 4; o += 0.5) expect(depth(g.x + t.x * o, g.z + t.z * o), `${id} ${o}`).toBeGreaterThanOrEqual(1.5);
    }
    for (const q of curve(CANAL, 10).slice(1, -1)) expect(depth(q.x, q.z), `canal ${q.x},${q.z}`).toBeGreaterThanOrEqual(1.5);
  });
});

describe('moorings', () => {
  it('lie on the water\'s edge, with a berth that floats their boat', () => {
    const bad: string[] = [], m = city.anchors('mooring').filter((a: Anchor) => a.berth);
    expect(m.length).toBeGreaterThan(70); expect(city.anchors('mooring').length).toBe(m.length);
    for (const a of m) {
      const b = a.berth!, need = a.what === 'cargo_boat' ? 1.5 : 0.6, d = depth(b.x, b.z);
      if (d < need - 0.02 || Math.abs(d - b.depth) > 0.02) bad.push(`${a.id} ${a.what} berth ${d.toFixed(2)}`);
      let wet = false, dry = false; for (let k = 0; k < 16; k++) for (const o of [0, 1, 2]) { const D = depth(a.x + Math.cos(k * 0.3927) * o, a.z + Math.sin(k * 0.3927) * o); if (D > 0) wet = true; else dry = true; }
      if (!wet || !dry) bad.push(`${a.id} ${a.x},${a.z} not at the edge`);
      if (Math.hypot(a.x - b.x, a.z - b.z) > 9) bad.push(`${a.id} berth too far`);
    }
    expect(bad).toEqual([]);
    expect(m.filter((a) => a.what === 'cargo_boat' && a.district === 'karum').length).toBeGreaterThanOrEqual(5);
    expect(m.filter((a) => a.what === 'cargo_boat' && a.district === 'north_quarter').length).toBeGreaterThanOrEqual(1);
  });
});

describe('the marsh', () => {
  it('has reed causeways to at least half its huts', () => {
    const huts = plan.buildings.filter((b) => b.district === 'marsh' && b.kind === 'reed_hut');
    expect(huts.length).toBeGreaterThan(18);
    const paths = plan.edges.filter((e) => e.kind === 'path'), near = huts.filter((h) => h.doors.some((d) => paths.some((e) => { const a = plan.nodes[e.a]!, b = plan.nodes[e.b]!, t = Math.max(0, Math.min(1, ((d.x - a.x) * (b.x - a.x) + (d.z - a.z) * (b.z - a.z)) / (dist(a, b) ** 2 || 1))); return Math.hypot(lerp(a.x, b.x, t) - d.x, lerp(a.z, b.z, t) - d.z) < 3.5; })));
    expect(near.length / huts.length).toBeGreaterThanOrEqual(0.5);
    const p = city.findPath(near[0]!.doors[0]!, near.at(-1)!.doors[0]!); expect(p).not.toBeNull();
    for (const q of p!.points) expect(city.heightAt(q.x, q.z)).toBeGreaterThan(-0.75);
  });
  it('lets a swimmer out: within 8 m along any bank of the canal there is a way up of less than 48°', () => {
    const o = plan.water.find((w) => w.id === 'canal')!.outline, spots: { x: number; z: number; ok: boolean }[] = [];
    for (let i = 0; i < o.length; i++) {
      const a = o[i]!, b = o[(i + 1) % o.length]!, L = Math.hypot(b.x - a.x, b.z - a.z);
      for (let d = 0; d < L; d += 2) {
        const x = a.x + (b.x - a.x) * d / L, z = a.z + (b.z - a.z) * d / L;
        if (z < -225 || z > 565) continue; // the harbour's end and the mouth under the wall
        let nx = (b.z - a.z) / L, nz = -(b.x - a.x) / L; if (city.ground.waterDist(x + nx * 2, z + nz * 2) < 0) { nx = -nx; nz = -nz; }
        let steep = 0; // where he can stand, 1.2 m down and less; deeper he swims over it
        for (let t = -1; t < 3; t += 0.5) if (city.ground.height(x + nx * t, z + nz * t) > -2) steep = Math.max(steep, (city.ground.height(x + nx * (t + 1), z + nz * (t + 1)) - city.ground.height(x + nx * t, z + nz * t)));
        spots.push({ x, z, ok: steep < Math.tan(48 * Math.PI / 180) });
      }
    }
    const bad = spots.filter((p) => !p.ok && !spots.some((q) => q.ok && Math.hypot(p.x - q.x, p.z - q.z) < 8));
    expect(spots.length).toBeGreaterThan(300);
    expect(bad.slice(0, 5).map((p) => `${p.x.toFixed(0)},${p.z.toFixed(0)}`), `${bad.length} of ${spots.length}`).toEqual([]);
  });
});
