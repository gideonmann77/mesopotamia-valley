import { beforeAll, describe, expect, it } from 'vitest';
import type { Building, CityPlan } from '../src/core/api';
import { generatePlan } from '../src/city/plan';
import { City } from '../src/city/queries';
import { carve, overlap, type Block, type Void } from '../src/houses/carve';
import { design, mine, type Ctx, type House } from '../src/houses/design';
import { farMesh, nearMesh } from '../src/houses/build';
import { contextOf, preparePlan } from '../src/houses/system';
import { Out } from '../src/houses/mesh';

let plan: CityPlan, city: City, ctx: Ctx, list: Building[], houses: House[];
beforeAll(() => {
  plan = generatePlan(1740); city = new City(plan); ctx = contextOf(city, plan); preparePlan(plan, ctx);
  list = plan.buildings.filter(mine); houses = list.map((b) => design(b, ctx));
}, 60000);
const tell = (h: House) => `${h.b.id} ${h.b.kind} ${h.b.place ?? ''}`;

describe('carving', () => {
  const k: Block = { x0: 0, x1: 6, z0: 0, z1: 5, bottom: -1, top: 3.4, slab: 0.3 };
  const room: Void = { x0: 1, x1: 5, z0: 1, z1: 4, lo: 0, hi: 3.1 }, door: Void = { x0: 2, x1: 3, z0: 0, z1: 1, lo: 0.2, hi: 2.2 };
  it('leaves the doorway clear and everything else shut, without overlaps', () => {
    const { solids } = carve(k, [room, door]);
    const solid = (x: number, y: number, z: number) => solids.filter((s) => x > s.x0 && x < s.x1 && y > s.y0 && y < s.y1 && z > s.z0 && z < s.z1).length;
    for (let x = 0.05; x < 6; x += 0.1) for (let z = 0.05; z < 5; z += 0.1) for (let y = -0.95; y < 3.4; y += 0.15) {
      const inRoom = x > 1 && x < 5 && z > 1 && z < 4 && y < 3.1, inDoor = x > 2 && x < 3 && z < 1 && y > 0.2 && y < 2.2;
      if (inRoom && y < 0) continue;
      expect(solid(x, y, z), `${x},${y},${z}`).toBe(inRoom || inDoor ? 0 : 1);
    }
  });
  it('opens the outer wall only at the door', () => {
    const c = carve(k, [room, door]), front = c.outer.filter((o) => o.side === 0);
    expect(front.some((o) => o.a < 2.5 && o.b > 2.5 && o.y0 < 1 && o.y1 > 1)).toBe(false);
    expect(front.some((o) => o.a < 2.5 && o.b > 2.5 && o.y0 >= 2.2 - 1e-6)).toBe(true);
  });
  it('leaves the roof off a court', () => {
    const c = carve(k, [{ ...room, hi: Infinity }]);
    expect(c.roof.some((r) => r.x0 < 3 && r.x1 > 3 && r.z0 < 2.5 && r.z1 > 2.5)).toBe(false);
  });
});

describe('every house of the city', () => {
  it('has rooms with size, inside the plot, apart from one another', () => {
    const bad: string[] = [];
    for (const h of houses) for (const [i, r] of h.rooms.entries()) {
      if (!(r.x1 - r.x0 > 0.02 && r.z1 - r.z0 > 0.02 && r.hi > r.lo)) bad.push(`${tell(h)} thin ${r.kind} ${JSON.stringify(r)}`);
      if (r.x0 < -h.b.hx - 1e-6 || r.x1 > h.b.hx + 1e-6 || r.z0 < -h.b.hz - 1e-6 || r.z1 > h.b.hz + 1e-6) bad.push(`${tell(h)} outside ${r.kind}`);
      for (const q of h.rooms.slice(i + 1)) if (overlap(r, q, -1e-3)) bad.push(`${tell(h)} ${r.kind} on ${q.kind}`);
    }
    expect(bad.slice(0, 12), `${bad.length} bad`).toEqual([]);
  });
  it('lets one walk from the street to every room, a man wide', () => {
    const bad: string[] = [], S = 0.07, R = 0.3;
    for (const h of houses) {
      if (!h.walk || h.b.kind === 'reed_hut') continue;
      // Free floor on a fine grid, furniture and flights in the way, then drawn in by the body's radius.
      const nx = Math.ceil((2 * h.b.hx) / S), nz = Math.ceil((2 * h.b.hz) / S), free = new Uint8Array(nx * nz), X = (i: number) => -h.b.hx + (i + 0.5) * S, Z = (j: number) => -h.b.hz + (j + 0.5) * S;
      const mark = (q: { x0: number; x1: number; z0: number; z1: number }, v: number, pad = 0) => { for (let j = Math.max(0, Math.ceil((q.z0 - pad + h.b.hz) / S - 0.5)); j < nz && Z(j) < q.z1 + pad; j++) for (let i = Math.max(0, Math.ceil((q.x0 - pad + h.b.hx) / S - 0.5)); i < nx && X(i) < q.x1 + pad; i++) free[j * nx + i] = v; };
      for (const r of h.rooms) if (r.lo < 1.3 && !(h.hatch && r.lo > 0.85 && r.lo === h.hatch.y0)) mark(r, 1, 1e-4);
      for (const f of h.fixes) if (f.solid && f.y1 > 0.45 && f.y0 < 1.5) mark(f, 0);
      for (const t of h.turned) if (t.solid) mark({ x0: t.x - t.solid[0], x1: t.x + t.solid[0], z0: t.z - t.solid[0], z1: t.z + t.solid[0] }, 0);
      for (const r of h.ramps) if (Math.abs(r.y1 - r.y0) > 2) { const m = 0.15, x = r.x0 + (r.x1 - r.x0) * m, z = r.z0 + (r.z1 - r.z0) * m, ax = Math.abs(r.x1 - r.x0) > 0.1; mark({ x0: Math.min(x, r.x1) - (ax ? 0 : r.w / 2), x1: Math.max(x, r.x1) + (ax ? 0 : r.w / 2), z0: Math.min(z, r.z1) - (ax ? r.w / 2 : 0), z1: Math.max(z, r.z1) + (ax ? r.w / 2 : 0) }, 0); }
      const k = Math.floor(R / S), body = new Uint8Array(nx * nz), d = h.doors[0]!;
      // Blocked cells counted from the corner, to test a body's square at once.
      const W = nx + 1, sum = new Int32Array(W * (nz + 1)); for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) sum[(j + 1) * W + i + 1] = sum[j * W + i + 1]! + sum[(j + 1) * W + i]! - sum[j * W + i]! + (free[j * nx + i] || X(i) > h.b.hx || Z(j) > h.b.hz ? 0 : 1);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const x0 = Math.max(0, i - k), x1 = Math.min(nx, i + k + 1), z0 = Math.max(0, j - k), z1 = Math.min(nz, j + k + 1); body[j * nx + i] = sum[z1 * W + x1]! - sum[z0 * W + x1]! - sum[z1 * W + x0]! + sum[z0 * W + x0]! ? 0 : 1; }
      const at = (x: number, z: number) => Math.min(nz - 1, Math.max(0, Math.round((z + h.b.hz) / S - 0.5))) * nx + Math.min(nx - 1, Math.max(0, Math.round((x + h.b.hx) / S - 0.5)));
      const start = d.side === 0 ? at(d.mid, 0.3 - h.b.hz) : d.side === 2 ? at(d.mid, h.b.hz - 0.3) : d.side === 1 ? at(h.b.hx - 0.3, d.mid) : at(0.3 - h.b.hx, d.mid), seen = new Uint8Array(nx * nz), todo = [start]; seen[start] = 1;
      if (!body[start]) bad.push(`${tell(h)}: door blocked`);
      while (todo.length) { const c = todo.pop()!, i = c % nx; for (const n of [i > 0 ? c - 1 : -1, i < nx - 1 ? c + 1 : -1, c - nx, c + nx]) if (n >= 0 && n < nx * nz && body[n] && !seen[n]) { seen[n] = 1; todo.push(n); } }
      const kinds = new Map<string, boolean>();
      h.rooms.forEach((r, n) => {
        if (r.kind === 'pass' || r.kind === 'door' || r.x1 - r.x0 < 0.95 || r.z1 - r.z0 < 0.95) return;
        let hit = false; for (let z = r.z0 + 0.05; z < r.z1 && !hit; z += S) for (let x = r.x0 + 0.05; x < r.x1 && !hit; x += S) if (seen[at(x, z)]) hit = true;
        // The pieces of a room cut round its stair count as one.
        const key = h.ramps.some((q) => q.y1 > 2) && (r.kind === 'reception') ? 'stair room' : `${r.kind} ${n}`; kinds.set(key, (kinds.get(key) ?? false) || hit);
      });
      const lost = [...kinds].filter(([, v]) => !v).map(([q]) => q);
      if (lost.length) bad.push(`${tell(h)}: ${lost}`);
    }
    expect(bad.slice(0, 12), `${bad.length} bad`).toEqual([]);
  }, 60000);
  it('hides the court from the street: the inner door stands out of line', () => {
    const o = houses.filter((h) => h.walk && h.court && h.offset !== null).map((h) => h.offset!);
    expect(o.filter((v) => v >= 0.9).length / o.length).toBeGreaterThan(0.8);
  });
  it('has stairs that reach the roof, inside the plot, at a slope one can climb', () => {
    const up = houses.flatMap((h) => h.ramps.filter((r) => Math.abs(r.y1 - r.y0) > 2).map((r) => ({ h, r })));
    expect(up.length).toBeGreaterThan(80);
    for (const { h, r } of up) { expect(Math.max(r.y0, r.y1)).toBeCloseTo(h.H, 5); const run = Math.hypot(r.x1 - r.x0, r.z1 - r.z0); expect(Math.atan2(r.y1 - r.y0, run) * 57.3, tell(h)).toBeLessThan(49); }
  });
  it('gives every two-storey court a ladder, and every block a way up from the street', () => {
    for (const h of houses) if (h.court && h.b.storeys === 2 && h.b.kind !== 'ruin') expect(h.ladders.some((l) => l.y0 === 0), tell(h)).toBe(true);
    const by = new Set<number>(), blocks = new Set<number>();
    for (const h of houses) if (h.b.block !== undefined && h.b.kind !== 'ruin') { blocks.add(h.b.block); if (h.gaps.length || h.fixes.some((f) => f.part === 'stack')) by.add(h.b.block); }
    expect(by.size / blocks.size).toBeGreaterThan(0.97);
  });
  it('comes out the same every time', () => {
    for (const i of [3, 400, 1200, 2500]) { const a = new Out(), b = new Out(); nearMesh(design(list[i]!, ctx), a, ctx); nearMesh(design(list[i]!, ctx), b, ctx); expect(a.tris).toBe(b.tris); expect([...a.get('plaster').pos.subarray(0, 300)]).toEqual([...b.get('plaster').pos.subarray(0, 300)]); }
  });
  it('keeps to its triangle budget and makes no broken vertices', () => {
    let t0 = performance.now(); const far = new Out(); for (const h of houses) farMesh(h, far, ctx); const farMs = performance.now() - t0;
    const by: Record<string, number[]> = {}; t0 = performance.now();
    const o = new Out(); let last = 0;
    for (const h of houses) { nearMesh(h, o, ctx); const n = o.tris - last; last = o.tris; (by[h.walk ? 'walk' : 'shut'] ??= []).push(n); }
    const ms = performance.now() - t0, stat = (a: number[]) => { a.sort((p, q) => p - q); return { n: a.length, mean: Math.round(a.reduce((p, q) => p + q, 0) / a.length), max: a[a.length - 1]! }; };
    console.log('far', Math.round(far.tris), `${farMs.toFixed(0)} ms`, 'near', stat(by.shut!), stat(by.walk!), `${ms.toFixed(0)} ms`, Object.fromEntries([...o.bufs].map(([m, b]) => [m, Math.round(b.ni / 3)])));
    for (const u of [far, o]) for (const [m, b] of u.bufs) for (let i = 0; i < b.nv * 3; i++) if (!Number.isFinite(b.pos[i]!)) throw new Error(`NaN in ${m}`);
    expect(far.tris / houses.length).toBeLessThan(180); expect(stat(by.shut!).mean).toBeLessThan(1300); expect(stat(by.walk!).mean).toBeLessThan(3200);
  }, 60000);
});
