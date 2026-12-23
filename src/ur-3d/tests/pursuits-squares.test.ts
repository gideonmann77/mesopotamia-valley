import { describe, expect, it } from 'vitest';
import { cell, choose, HOME, legalMoves, newGame, ODDS, other, PIECES, play, ROSETTES, shared, throwDice, total, winner, type Position, type Side, type Skill } from '../src/pursuits/squares-rules';
import { mulberry32 } from '../src/core/rng';

const at = (a: number[], b: number[]): Position => ({ men: [[...a, ...Array(PIECES - a.length).fill(0)], [...b, ...Array(PIECES - b.length).fill(0)]] });
/** One whole game; every move of either side is checked against the rules. */
function game(seed: number, skills: [Skill, Skill]) {
  const r = mulberry32(seed); let p = newGame(), s: Side = 0, throws = 0;
  while (winner(p) === null) {
    if (++throws > 5000) return { won: null, throws };
    const n = total(throwDice(r)), legal = legalMoves(p, s, n), m = choose(p, s, n, skills[s], r);
    if (!legal.length) { expect(m).toBeNull(); s = other(s); continue; }
    expect(legal).toContainEqual(m);
    const q = play(p, s, m!); p = q.position;
    for (const side of [0, 1] as const) { const on = p.men[side].filter((x) => x > 0 && x < HOME); expect(new Set(on).size).toBe(on.length); }
    expect(p.men[0].some((x) => shared(x) && p.men[1].includes(x))).toBe(false);
    if (!q.again) s = other(s);
  }
  return { won: winner(p), throws };
}

describe('the Game of Twenty Squares', () => {
  it('has a board of twenty squares, five of them rosettes', () => {
    const all = new Set<string>(), ros = new Set<string>();
    for (const s of [0, 1] as const) for (let i = 1; i <= 14; i++) { const c = cell(s, i), k = `${c.col},${c.row}`; all.add(k); if (ROSETTES.includes(i)) ros.add(k); }
    expect(all.size).toBe(20);
    expect([...ros].sort()).toEqual(['0,0', '0,2', '3,1', '6,0', '6,2']);
  });
  it('throws 0 to 4, two the likeliest', () => {
    const r = mulberry32(3), n = Array(5).fill(0); for (let i = 0; i < 16000; i++) n[total(throwDice(r))]++;
    n.forEach((k, i) => expect(Math.abs(k / 16000 - ODDS[i]!)).toBeLessThan(0.02));
  });
  it('enters by the throw, never onto its own piece, and not with nothing thrown', () => {
    expect(legalMoves(newGame(), 0, 0)).toEqual([]);
    expect(legalMoves(newGame(), 0, 3)).toEqual([{ from: 0, to: 3 }]);
    expect(legalMoves(at([3], []), 0, 3)).toEqual([{ from: 3, to: 6 }]);
  });
  it('takes a piece on the shared row and sends it back to the start', () => {
    const r = play(at([5], [7]), 0, { from: 5, to: 7 });
    expect(r.took).toBe(true); expect(r.position.men[1].every((m) => m === 0)).toBe(true);
    expect(play(at([1], [3]), 0, { from: 1, to: 3 }).took).toBe(false); // each on his own row
  });
  it('gives another throw on a rosette, and safety on the middle one', () => {
    expect(play(at([5], []), 0, { from: 5, to: 8 }).again).toBe(true);
    expect(legalMoves(at([6], [8]), 0, 2).some((m) => m.to === 8)).toBe(false);
  });
  it('bears off only by the exact throw', () => {
    expect(legalMoves(at([13], []), 0, 3).some((m) => m.from === 13)).toBe(false);
    expect(legalMoves(at([13], []), 0, 2)).toContainEqual({ from: 13, to: HOME });
  });
  it('is won when all seven are home', () => {
    const p = at([15, 15, 15, 15, 15, 15, 14], [2]), r = play(p, 0, { from: 14, to: 15 });
    expect(r.won).toBe(true); expect(winner(r.position)).toBe(0); expect(winner(p)).toBeNull();
  });
  it('a thousand games all end, and nobody ever breaks a rule', () => {
    let longest = 0;
    for (let i = 0; i < 1000; i++) { const g = game(i, [(i % 2) as Skill, ((i >> 1) % 2) as Skill]); expect(g.won).not.toBeNull(); longest = Math.max(longest, g.throws); }
    expect(longest).toBeLessThan(1200);
  }, 60000);
  it('the hustler beats the idler most of the time', () => {
    let won = 0; const N = 120;
    for (let i = 0; i < N; i++) { const side = (i % 2) as Side, g = game(9000 + i, side ? [0, 2] : [2, 0]); if (g.won === side) won++; }
    expect(won / N).toBeGreaterThan(0.62);
  }, 60000);
});
