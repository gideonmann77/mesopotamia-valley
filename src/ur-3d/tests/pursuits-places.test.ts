import { describe, expect, it } from 'vitest';
import { theCity } from './jobs-fake';
import type { Game } from '../src/core/api';
import { rng } from '../src/core/rng';
import { catchOf } from '../src/pursuits/fishing';
import { courseFrom } from '../src/pursuits/race';
import { findGround } from '../src/pursuits/range';
import { placeBoards } from '../src/pursuits/squares';
import { Bout } from '../src/pursuits/tavern';
import { placeViews } from '../src/pursuits/viewpoints-place';
import { lengthOf } from '../src/pursuits/race-rules';
import { flat, openNear } from '../src/pursuits/util';
import codex from '../src/content/data/codex.json';

const city = theCity(), g = { city } as unknown as Game;
const ids = new Set((codex as { id: string }[]).map((c) => c.id));

describe('where the pursuits are', () => {
  it('has fourteen high places, each above its surroundings', () => {
    const v = placeViews(city);
    expect(v.map((q) => q.id)).toHaveLength(14);
    expect(new Set(v.map((q) => q.id)).size).toBe(14);
    for (const q of v) { expect(q.y - city.heightAt(q.x, q.z), q.id).toBeGreaterThan(-0.5); expect(ids.has(q.codex ?? ''), `${q.id} ${q.codex}`).toBe(true); }
    expect(placeViews(city)).toEqual(v);
  });
  it('has a board in the squares and one at every tavern, and one hustler', () => {
    const b = placeBoards(g), anchors = city.anchors('game_board'), taverns = city.plan.buildings.filter((q) => q.kind === 'tavern');
    for (const a of anchors) expect(b.some((q) => q.id === a.id), a.id).toBe(true);
    for (const t of taverns) expect(b.some((q) => q.id === `board.${t.id}` || anchors.some((a) => a.id === q.id && a.building === t.id)), `tavern ${t.id}`).toBe(true);
    expect(b.filter((q) => q.skill === 2)).toHaveLength(1);
    for (const q of b) { expect(Math.min(...q.stakes)).toBeGreaterThanOrEqual(5); expect(Math.max(...q.stakes)).toBeLessThanOrEqual(60); }
  });
  it('finds a way round the block', () => {
    let n = 0;
    for (const a of city.anchors('game_board')) { const p = openNear(city, a); if (!p) continue; const c = courseFrom(g, { id: a.id, ...p }); if (!c) continue; n++; expect(lengthOf(c)).toBeGreaterThan(160); expect(flat(c[0]!, c[c.length - 1]!)).toBeLessThan(8); }
    expect(n).toBeGreaterThanOrEqual(3);
  });
  it('finds open ground by the rampart', () => { const q = findGround(g)!; expect(q).toBeTruthy(); expect(flat(q.line, q.mark)).toBeCloseTo(15, 0); expect(q.mark.y).toBeGreaterThanOrEqual(q.line.y - 0.3); });
});
describe('timing', () => {
  it('a wrestler who waits for the opening wins; one who heaves at random loses', () => {
    const run = (wise: boolean, strength: number, seed: number) => { const r = rng(seed), b = new Bout(r, strength); let late = 0; for (let i = 0; i < 60 * 120 && !b.result; i++) { late = b.open ? late + 1 : 0; b.step(1 / 60, wise ? late === 15 : i % 30 === 0); } return b.result; };
    for (let s = 1; s < 20; s++) { expect(run(true, 1 + (s % 4), s)).toBe('won'); expect(run(false, 1, s)).toBe('lost'); }
  });
  it('the net rewards the one who waits for the rise', () => {
    const r = rng(3), sum = (late: number) => { let n = 0; for (let i = 0; i < 400; i++) n += catchOf(late, 1, r); return n / 400; };
    expect(sum(0.2)).toBeGreaterThan(sum(0.7)); expect(sum(0.7)).toBeGreaterThan(sum(2) * 3);
  });
});
