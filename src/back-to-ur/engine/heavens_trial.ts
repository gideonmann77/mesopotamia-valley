// The statistical harness of §22.1: heavens.trial(seed, heaven, measure) runs the real fortune, dream and
// detection threshold functions (systems/fortune.ts rowThreshold, odds() with the heavens modifier) over
// 75 days with a fixed exposure script, on the same stream keys as a game (fortune/<d>/<row>, dream/<d>,
// trade/<d> standing in for trade/<seq>), and counts. Raw draws depend only on (seed, key), so the pool
// computes them once per seed and evaluates every condition and measure on them. Tests and tools only.

import { MOMENTS_PER_DAY } from "./calendar.ts";
import type { ContentIndex } from "./content_index.ts";
import type { Ctx } from "./context.ts";
import { newGame } from "./newgame.ts";
import { odds } from "./odds.ts";
import { stream } from "./rng.ts";
import { exposure } from "./systems/heavens.ts";
import { PLAYER_ROWS, ROWS, rowThreshold } from "./systems/fortune.ts";
import { DOMAIN_IDS } from "./types/content.ts";
import type { GameState, Heaven } from "./types/state.ts";

export const DAYS = 75;
export const MEASURES = ["M1", "M2", "M3", "M4", "M5", "M6"] as const;
export type Measure = (typeof MEASURES)[number];
/** Base rates (bp) of the player's rows (§14.2). */
export const ROW_RATES: Record<string, number> = Object.fromEntries(ROWS.filter((r) => r.row !== "N1").map((r) => [r.row, r.base]));
const MIS_ROWS = ["F1", "F2", "F4", "F8"];

interface Draws {
  fortune: Record<string, number>[]; // [day][row]
  dream: [number, number][]; // [day] occurrence, valence
  trade: number[]; // [day]
}

export function drawsFor(seed: number): Draws {
  const d: Draws = { fortune: [], dream: [], trade: [] };
  for (let day = 0; day < DAYS + 3; day++) {
    const f: Record<string, number> = {};
    for (const row of PLAYER_ROWS) f[row] = stream(seed, `fortune/${day}/${row}`).below(10000);
    d.fortune.push(f);
    const dr = stream(seed, `dream/${day}`);
    d.dream.push([dr.below(10000), dr.below(10000)]);
    d.trade.push(stream(seed, `trade/${day}`).below(10000));
  }
  return d;
}

/** Counts of one measure: events and days in the exposed (numerator) and unexposed (denominator) states. */
export interface Counts {
  num_events: number;
  num_days: number;
  den_events: number;
  den_days: number;
}

function scene(idx: ContentIndex, seed: number, heaven: Heaven): Ctx {
  const s: GameState = structuredClone(newGame(idx, 1, { heaven }).state);
  s.seed = seed;
  s.player.place = s.player.home;
  s.player.district = idx.places.get(s.player.home)?.district ?? s.player.district;
  s.player.worn.cloak = { good: "item.cloak", wear: 100, quality: 1, warmth: 1 }; // no cold-month factor
  s.player.needs = { satiety: 100, thirst: 100, fatigue: 100 };
  return { idx, state: s, events: [] };
}

function atDay(ctx: Ctx, day: number): void {
  ctx.state.t = day * MOMENTS_PER_DAY;
  ctx.state.weather = { day, rain: false, kind: "clear" };
}

function resetExposure(ctx: Ctx): void {
  const f = ctx.state.fortune;
  f.false_oath_days = [];
  f.purified_at = [];
  f.personal_offering_at = [];
  f.kispum_at = [];
}

const upTo = (days: number[], d: number) => days.filter((x) => x <= d);

/** The exposure script of a measure on day d (§22.1 blocks); returns nothing, sets the records. */
function script(ctx: Ctx, m: Measure, d: number): void {
  resetExposure(ctx);
  const f = ctx.state.fortune;
  if (m === "M1") f.false_oath_days = upTo([0, 24, 48, 72], d); // 12-day blocks, exposed on even blocks
  if (m === "M4") f.purified_at = upTo([0, 32, 64], d); // 16-day blocks
  if (m === "M5") f.personal_offering_at = upTo([24, 56], d); // 24 days neglected, then 8 with a recent offering
  if (m === "M6") f.kispum_at = upTo([0, 8, 16, 24, 32, 40, 48, 56, 64, 72], d); // 4-day months, fed on even months
}

function fires(ctx: Ctx, draws: Draws, day: number, row: string): boolean {
  atDay(ctx, day);
  return draws.fortune[day][row] < rowThreshold(ctx, row);
}

/** One seed, one condition, one measure (§22.1). */
export function trial(idx: ContentIndex, seed: number, heaven: Heaven, m: Measure, draws = drawsFor(seed), ctx = scene(idx, seed, heaven)): Counts {
  const c: Counts = { num_events: 0, num_days: 0, den_events: 0, den_days: 0 };
  const add = (exposed: boolean | null, events: number) => {
    if (exposed === null) return;
    if (exposed) {
      c.num_events += events;
      c.num_days++;
    } else {
      c.den_events += events;
      c.den_days++;
    }
  };
  for (let d = 0; d < DAYS; d++) {
    script(ctx, m, d);
    atDay(ctx, d);
    switch (m) {
      case "M1":
        add(exposure.falseOath(ctx), ["F1", "F2", "F4"].filter((r) => fires(ctx, draws, d, r)).length);
        break;
      case "M2":
        add(true, draws.trade[d] < odds(ctx, "trade.false_weights_detected", 1500) ? 1 : 0);
        break;
      case "M3": {
        if (d + 3 >= DAYS + 3) break;
        const [occ, val] = draws.dream[d];
        if (occ >= 3000) break;
        const bad = val < odds(ctx, "dream.bad", 5000);
        let mis = false;
        for (let k = 1; k <= 3 && !mis; k++) for (const r of MIS_ROWS) if (fires(ctx, draws, d + k, r)) mis = true;
        add(bad, mis ? 1 : 0);
        break;
      }
      case "M4":
        add(exposure.purified(ctx), fires(ctx, draws, d, "F1") ? 1 : 0);
        break;
      case "M5": {
        const recent = exposure.offeringRecent(ctx), neglected = exposure.offeringNeglected(ctx);
        add(recent ? true : neglected ? false : null, fires(ctx, draws, d, "F3") ? 1 : 0);
        break;
      }
      case "M6":
        add(!exposure.kispumFed(ctx), ["F4", "F5", "F8"].filter((r) => fires(ctx, draws, d, r)).length);
        break;
    }
  }
  return c;
}

/** Row firings with no exposure set (each condition's neutral state). */
export function rowCounts(idx: ContentIndex, seed: number, heaven: Heaven, draws = drawsFor(seed), ctx = scene(idx, seed, heaven)): Record<string, number> {
  resetExposure(ctx);
  const out: Record<string, number> = {};
  for (let d = 0; d < DAYS; d++) for (const r of PLAYER_ROWS) if (fires(ctx, draws, d, r)) out[r] = (out[r] ?? 0) + 1;
  return out;
}

export interface Pooled {
  measures: Record<Measure, number>;
  rows: Record<string, number>;
}

/** Seeds 1..n pooled per condition: measure ratios (M2: a rate) and row rates per day. */
export function trialPool(idx: ContentIndex, n: number): Record<string, Pooled> {
  const conds: Heaven[] = ["silent", ...DOMAIN_IDS];
  const acc = new Map<string, { m: Record<Measure, Counts>; rows: Record<string, number> }>();
  for (const h of conds) acc.set(h, { m: Object.fromEntries(MEASURES.map((m) => [m, { num_events: 0, num_days: 0, den_events: 0, den_days: 0 }])) as Record<Measure, Counts>, rows: {} });
  for (let seed = 1; seed <= n; seed++) {
    const draws = drawsFor(seed);
    for (const h of conds) {
      const a = acc.get(h)!;
      const ctx = scene(idx, seed, h);
      for (const m of MEASURES) {
        const c = trial(idx, seed, h, m, draws, ctx);
        const t = a.m[m];
        t.num_events += c.num_events;
        t.num_days += c.num_days;
        t.den_events += c.den_events;
        t.den_days += c.den_days;
      }
      for (const [r, k] of Object.entries(rowCounts(idx, seed, h, draws, ctx))) a.rows[r] = (a.rows[r] ?? 0) + k;
    }
  }
  const out: Record<string, Pooled> = {};
  for (const h of conds) {
    const a = acc.get(h)!;
    const measures = {} as Record<Measure, number>;
    for (const m of MEASURES) {
      const t = a.m[m];
      measures[m] = m === "M2" ? t.num_events / t.num_days : t.num_events / t.num_days / (t.den_events / t.den_days);
    }
    const rows: Record<string, number> = {};
    for (const r of PLAYER_ROWS) rows[r] = (a.rows[r] ?? 0) / (n * DAYS);
    out[h] = { measures, rows };
  }
  return out;
}
