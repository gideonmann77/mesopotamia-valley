/**
 * The Game of Twenty Squares. The rules are the reconstruction by I. L. Finkel from a tablet of
 * 177 BCE (BM 33333B), sixteen centuries later than this game: mark *inferred*. Pure.
 *
 * Each player has seven pieces and a road of fourteen squares: four of his own (1–4), eight that
 * both use (5–12), two of his own again (13, 14), and off the board at 15 by the exact throw.
 */
export const ROAD = 14, HOME = 15, PIECES = 7;
/** A rosette gives another throw, and nobody can be taken from the one on the shared row. */
export const ROSETTES: readonly number[] = [4, 8, 14];
export const shared = (p: number) => p >= 5 && p <= 12;
/** Chance of each throw of four tetrahedra with two marked corners each. */
export const ODDS: readonly number[] = [1 / 16, 4 / 16, 6 / 16, 4 / 16, 1 / 16];

export type Side = 0 | 1;
/** Where each player's seven pieces are: 0 not yet entered, 1–14 on the road, 15 home. */
export interface Position { men: [number[], number[]] }
export interface Move { from: number; to: number }

export const newGame = (): Position => ({ men: [Array(PIECES).fill(0), Array(PIECES).fill(0)] });
export const copy = (p: Position): Position => ({ men: [[...p.men[0]], [...p.men[1]]] });
export const other = (s: Side): Side => (s === 0 ? 1 : 0);
export const homeCount = (p: Position, s: Side) => p.men[s].filter((m) => m === HOME).length;
export const winner = (p: Position): Side | null => (homeCount(p, 0) === PIECES ? 0 : homeCount(p, 1) === PIECES ? 1 : null);

export function throwDice(rand: () => number): number[] { return [0, 1, 2, 3].map(() => (rand() < 0.5 ? 0 : 1)); }
export const total = (dice: readonly number[]) => dice.reduce((a, b) => a + b, 0);

/** The different moves open to a side with a throw: pieces on the same square are one choice. */
export function legalMoves(p: Position, s: Side, n: number): Move[] {
  if (n <= 0) return [];
  const mine = p.men[s], theirs = p.men[other(s)], out: Move[] = [];
  for (const from of new Set(mine)) {
    const to = from + n;
    if (from === HOME || to > HOME) continue;
    if (to !== HOME && mine.includes(to)) continue;
    if (to === 8 && theirs.includes(8)) continue; // safe on the rosette
    out.push({ from, to });
  }
  return out.sort((a, b) => b.from - a.from);
}

export interface Played { position: Position; took: boolean; again: boolean; won: boolean }
export function play(p: Position, s: Side, m: Move): Played {
  const q = copy(p), mine = q.men[s], theirs = q.men[other(s)], i = mine.indexOf(m.from);
  if (i < 0) throw new Error(`no piece on ${m.from}`);
  mine[i] = m.to;
  let took = false;
  if (shared(m.to)) { const j = theirs.indexOf(m.to); if (j >= 0) { theirs[j] = 0; took = true; } }
  return { position: q, took, again: ROSETTES.includes(m.to), won: homeCount(q, s) === PIECES };
}

// ── the opponent ──

/** Chance that a piece on `to` is hit by the other side's next throw. */
function danger(p: Position, s: Side, at: number): number {
  if (!shared(at) || at === 8) return 0;
  let d = 0;
  for (const from of new Set(p.men[other(s)])) { const n = at - from; if (n >= 1 && n <= 4 && from < HOME) d += ODDS[n]!; }
  return Math.min(1, d);
}
/** How good a position is for a side, in squares of road. */
export function worth(p: Position, s: Side): number {
  const w = winner(p);
  if (w !== null) return w === s ? 1000 : -1000;
  let v = 0;
  for (const side of [0, 1] as const) {
    let x = 0;
    for (const m of p.men[side]) { x += m === HOME ? 19 : m; if (m === 8) x += 3; if (m > 0 && m < HOME) x += 0.6; x -= danger(p, side, m) * m * 0.8; }
    v += side === s ? x : -x;
  }
  return v;
}
/** Expected worth for `me` when `s` is about to throw, looking `depth` throws ahead. */
function expect(p: Position, s: Side, me: Side, depth: number): number {
  if (depth <= 0 || winner(p) !== null) return worth(p, me);
  let v = 0;
  for (let n = 0; n <= 4; n++) {
    const moves = legalMoves(p, s, n);
    if (!moves.length) { v += ODDS[n]! * expect(p, other(s), me, depth - 1); continue; }
    let best = s === me ? -Infinity : Infinity;
    for (const m of moves) {
      const r = play(p, s, m), q = expect(r.position, r.again ? s : other(s), me, depth - 1);
      best = s === me ? Math.max(best, q) : Math.min(best, q);
    }
    v += ODDS[n]! * best;
  }
  return v;
}
/** 0 plays the first thing he sees half the time; 1 minds the board; 2 looks two throws ahead (the man at the kārum). */
export type Skill = 0 | 1 | 2;
export function choose(p: Position, s: Side, n: number, skill: Skill, rand: () => number): Move | null {
  const moves = legalMoves(p, s, n);
  if (moves.length < 2) return moves[0] ?? null;
  if (skill === 0 && rand() < 0.55) return moves[Math.floor(rand() * moves.length)]!;
  let best = moves[0]!, bv = -Infinity;
  for (const m of moves) {
    const r = play(p, s, m), v = r.won ? 1e6 : expect(r.position, r.again ? s : other(s), s, skill === 2 ? 2 : 0) + (r.again && skill < 2 ? 5 : 0);
    if (v > bv) { bv = v; best = m; }
  }
  return best;
}

// ── where a square lies on the board ──

/** Column 0–7 and row 0–2 of a square of a side's road. His own rows are 0 (side 1) and 2 (side 0). */
export function cell(s: Side, at: number): { col: number; row: number } {
  const own = s === 0 ? 2 : 0;
  if (at <= 4) return { col: 4 - at, row: own };
  if (at <= 12) return { col: at - 5, row: 1 };
  return { col: 20 - at, row: own };
}
