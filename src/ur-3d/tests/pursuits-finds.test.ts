import { describe, expect, it } from 'vitest';
import { theCity } from './jobs-fake';
import { createCityApi } from '../src/city/queries';
import { generatePlan } from '../src/city/plan';
import { placeFinds } from '../src/pursuits/finds-place';
import { FINDS } from '../src/pursuits/finds-data';
import codex from '../src/content/data/codex.json';

describe('the sixty lost things', () => {
  const city = theCity(), spots = placeFinds(city);
  const count = (f: (s: (typeof spots)[number]) => string) => { const m: Record<string, number> = {}; for (const s of spots) m[f(s)] = (m[f(s)] ?? 0) + 1; return m; };
  it('are sixty, and always in the same places', () => {
    expect(spots.length).toBe(60);
    expect(placeFinds(createCityApi(generatePlan(1740)))).toEqual(spots);
    expect(new Set(spots.map((s) => `${s.x.toFixed(1)},${s.z.toFixed(1)}`)).size).toBe(60);
  });
  it('need every way of getting about', () => {
    const c = count((s) => s.route);
    expect(c.roof).toBeGreaterThanOrEqual(18); expect(c.water).toBeGreaterThanOrEqual(5); expect(c.sacred).toBeGreaterThanOrEqual(5); expect(c.ground).toBeGreaterThanOrEqual(12);
  });
  it('are in every district he can stand in', () => {
    const d = new Set(spots.map((s) => s.district));
    for (const q of city.plan.districts) if (q.id !== 'river') expect([...d], q.id).toContain(q.id);
  });
  it('lie on something: a roof, a stage, the ground, never in deep water', () => {
    for (const s of spots) {
      const at = `${s.id} ${s.place}`;
      if (s.place === 'loft' || s.place === 'high_roof') { const b = city.plan.buildings[s.building!]!; expect(s.y, at).toBeCloseTo(city.topAt(s.x, s.z), 1); expect(s.y, at).toBeGreaterThan(b.baseY + b.height - 0.3); }
      else if (s.route === 'ground') expect(Math.abs(s.y - city.heightAt(s.x, s.z)), at).toBeLessThan(2.6);
      else if (s.route === 'water') expect(city.heightAt(s.x, s.z), at).toBeGreaterThan(-1.7);
      else expect(s.y, at).toBeGreaterThan(city.heightAt(s.x, s.z) - 0.3);
    }
  });
  it('are sixty different things, each marked for its evidence, with two sentences', () => {
    const ids = new Set((codex as { id: string }[]).map((e) => e.id));
    expect(FINDS.length).toBe(60); expect(new Set(FINDS.map((f) => f.name)).size).toBe(60); expect(new Set(FINDS.map((f) => f.note)).size).toBe(60);
    for (const f of FINDS) { expect(['attested', 'inferred', 'invented']).toContain(f.mark); expect(f.source.length, f.name).toBeGreaterThan(6); if (f.codex) expect(ids.has(f.codex), f.codex).toBe(true);
      expect(f.note.match(/[.!?]["”’]?(\s|$)/g)?.length ?? 0, f.name).toBeGreaterThanOrEqual(2); expect(f.note.length, f.name).toBeLessThan(260); }
    // Traps of the city bible §10.
    for (const f of FINDS) expect(f.name + f.note).not.toMatch(/camel|coin|chariot|Abraham/i);
  });
});
