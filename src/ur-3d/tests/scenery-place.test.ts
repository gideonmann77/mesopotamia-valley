import { beforeAll, describe, expect, it } from 'vitest';
import { createCityApi, type City } from '../src/city/queries';
import { generatePlan } from '../src/city/plan';
import { fieldAt, isMeadow as cityMeadow } from '../src/city/plan/terrain';
import { arrange, type Arrangement } from '../src/scenery/place';
import { fieldOf, isMeadow, toLocal } from '../src/scenery/site';
import { rng } from '../src/core/rng';

let city: City, a: Arrangement, ms = 0;
beforeAll(() => { city = createCityApi(generatePlan(1740)); const t = performance.now(); a = arrange(city); ms = performance.now() - t; }, 60000);
const put = (m: string) => a.puts.filter((p) => p.model === m);

describe('where scenery stands', () => {
  it('knows the same fields as the city paints', () => {
    const r = rng(3);
    for (let i = 0; i < 5000; i++) { const x = r.range(-1500, 1500), z = r.range(-1500, 1500), f = fieldAt(x, z), g = fieldOf(x, z); expect(g.crop).toBe(f.crop); expect(g.ditch).toBeCloseTo(f.ditch, 6); expect(g.rot).toBe(f.rot); expect(isMeadow(x, z)).toBe(cityMeadow(x, z)); }
  });
  it('is the same every time', () => {
    const b = arrange(createCityApi(generatePlan(1740)));
    expect(b.trees).toEqual(a.trees); expect(b.puts).toEqual(a.puts); expect(b.solids).toEqual(a.solids); expect(b.beds).toEqual(a.beds);
  });
  it('is laid out in good time', () => { console.info('arrange', ms.toFixed(0), 'ms', a.trees.length, a.puts.length, a.solids.length, a.beds.length, a.glows.length, a.planks.length); expect(ms).toBeLessThan(4000); });
  it('stands on dry ground, out of houses', () => {
    const wet = a.trees.filter((t) => city.surfaceAt(t.x, t.z) === 'water').length, bad = a.trees.filter((t) => { const i = city.buildingAt(t.x, t.z); if (i < 0) return false; const b = city.plan.buildings[i]!, l = toLocal(b, t.x, t.z); return !b.court || Math.abs(l.x - b.court.ox) > b.court.hx || Math.abs(l.z - b.court.oz) > b.court.hz; });
    expect(wet).toBe(0); expect(bad).toEqual([]);
    for (const m of ['well', 'hitch', 'midden', 'grain', 'net_rack', 'haystack', 'brick_row', 'boat_frame', 'pedestal', 'threshing']) for (const p of put(m)) {
      if (m === 'hitch' && p.sy) continue; // a roof line's post
      expect(city.buildingAt(p.x, p.z), m).toBe(-1); expect(city.surfaceAt(p.x, p.z), m).not.toBe('water');
    }
  });
  it('leaves every lane 1.2 m clear', () => {
    const { nodes, edges } = city.plan, low = a.solids.filter((s) => { const g = city.heightAt(s.x, s.z); return city.buildingAt(s.x, s.z) < 0 && s.y - s.hy < g + 1.7 && s.y + s.hy > g + 0.15 && !['ground', 'sluice'].includes(s.part); });
    const bad: string[] = [];
    for (const s of low) for (const e of edges) {
      if (e.width > 9) continue; const p = nodes[e.a]!, q = nodes[e.b]!; if (Math.min(p.x, q.x) - 8 > s.x || Math.max(p.x, q.x) + 8 < s.x || Math.min(p.z, q.z) - 8 > s.z || Math.max(p.z, q.z) + 8 < s.z) continue;
      const dx = q.x - p.x, dz = q.z - p.z, L = Math.hypot(dx, dz), t = Math.max(0, Math.min(1, ((s.x - p.x) * dx + (s.z - p.z) * dz) / (L * L))), ox = s.x - p.x - dx * t, oz = s.z - p.z - dz * t, d = Math.hypot(ox, oz);
      const c = Math.cos(s.rot), n = Math.sin(s.rot), ux = d > 0.01 ? ox / d : 0, uz = d > 0.01 ? oz / d : 1, r = s.round ? s.hx : Math.abs(ux * c - uz * n) * s.hx + Math.abs(ux * n + uz * c) * s.hz; // how far it reaches toward the middle
      if (d - r < e.width / 2 && e.width / 2 + d - r < 1.1) bad.push(`${s.part} ${s.x.toFixed(1)},${s.z.toFixed(1)} on ${e.name ?? e.kind} ${e.width.toFixed(1)} d ${d.toFixed(2)} r ${r.toFixed(2)}`);
    }
    expect(bad.length, bad.slice(0, 12).join('\n')).toBe(0);
  });
  it('bridges only roofs that face each other closely', () => {
    expect(a.planks.length).toBeGreaterThan(25);
    for (const p of a.planks) { expect(p.length).toBeLessThanOrEqual(3.5); expect(p.rise).toBeLessThanOrEqual(0.6); expect(p.a).not.toBe(p.b); expect(city.buildingAt(p.at.x, p.at.z)).toBe(-1); }
    expect(new Set(a.planks.map((p) => city.plan.buildings[p.a]!.district)).size).toBeGreaterThanOrEqual(5);
  });
  it('spans the market with shades above head height', () => {
    expect(put('mat_shade').length).toBeGreaterThan(60);
    for (const p of put('mat_shade')) expect(p.y - 0.3 - city.heightAt(p.x, p.z)).toBeGreaterThan(2.4);
  });
  it('grows reeds in shallows and marsh, never in the fairway or on the ways', () => {
    const r = rng(9), w = city.plan.water; let marsh = 0, thick = 0, deep = 0, way = 0;
    for (let i = 0; i < 20000; i++) { const x = r.range(-1450, 1450), z = r.range(-1450, 1450), v = a.site.reeds(x, z); expect(v).toBeGreaterThanOrEqual(0); expect(v).toBeLessThanOrEqual(1); if (a.site.inMarsh(x, z) && !city.waterAt(x, z)) { marsh++; if (v > 0.4) thick++; } if (v > 0) { const b = city.waterAt(x, z); if (b && city.heightAt(x, z) < b.level - 1.1) deep++; if (a.site.way(x, z) < 0) way++; } }
    expect(deep).toBe(0); expect(way).toBe(0); expect(thick / marsh).toBeGreaterThan(0.45); expect(thick / marsh).toBeLessThan(0.95); void w;
    const c = city.plan.water.find((q) => q.id === 'north_harbour')!.outline; let n = 0; for (let i = 0; i < 6000; i++) { const q = c[i % c.length]!, x = q.x + r.range(-40, 40), z = q.z + r.range(-40, 40); if (a.site.reeds(x, z) > 0.4) n++; } expect(n).toBeGreaterThan(80);
  });
  it('keeps to its numbers', () => { expect(a.trees.length).toBeGreaterThan(2500); expect(a.trees.length).toBeLessThan(7000); expect(a.puts.length).toBeLessThan(16000); expect(a.beds.length).toBeGreaterThan(200); expect(a.glows.length).toBeLessThan(4500); /* sites; at most 420 burn at once */ });
});
