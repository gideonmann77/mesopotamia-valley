// Test harness for stage 2b part 2 (commissions, law, standing, combat): the systems-b fixture world.
import { expect } from "vitest";
import { lawIndex } from "../../fixtures/systems-b/world.ts";
import { newGame, apply, ActionRejected, viewOf } from "../../../../src/back-to-ur/engine/index.ts";
import type { GameState } from "../../../../src/back-to-ur/engine/types/state.ts";
import type { GameEvent } from "../../../../src/back-to-ur/engine/types/events.ts";
import type { ActionParams, ActionType } from "../../../../src/back-to-ur/engine/types/actions.ts";
import type { Ctx } from "../../../../src/back-to-ur/engine/context.ts";
import { absoluteTime, type Watch } from "../../../../src/back-to-ur/engine/calendar.ts";

export const idx = lawIndex();

export function start(seed = 1, mutate?: (s: GameState) => void): GameState {
  const s = structuredClone(newGame(idx, seed).state);
  mutate?.(s);
  return s;
}

/** Put the player somewhere at a time (direct state setup for unit tests). */
export function at(s: GameState, where: { district?: string; place?: string | null; day?: number; watch?: Watch; moment?: number }): GameState {
  if (where.place !== undefined) {
    s.player.place = where.place;
    if (where.place) s.player.district = idx.places.get(where.place)!.district;
  }
  if (where.district) s.player.district = where.district;
  if (where.day !== undefined || where.watch !== undefined) {
    const day = where.day ?? Math.floor(s.t / 36);
    s.t = absoluteTime(day, where.watch ?? "dawn", where.moment ?? 0);
    s.weather = { day, rain: false, kind: "clear" };
  }
  s.player.needs = { satiety: 100, thirst: 100, fatigue: 100 };
  return s;
}

export function act<T extends ActionType>(s: GameState, type: T, params: ActionParams[T]): { state: GameState; events: GameEvent[] } {
  return apply(idx, s, { type, params });
}

export function rejectCode<T extends ActionType>(s: GameState, type: T, params: ActionParams[T]): string {
  try {
    apply(idx, s, { type, params });
  } catch (e) {
    if (e instanceof ActionRejected) return e.code;
    throw e;
  }
  throw new Error(`expected ${type} to be rejected`);
}

export const ctxOf = (s: GameState): Ctx => ({ idx, state: s, events: [] });
export const types = (events: GameEvent[]) => events.map((e) => e.type);
export const lessons = (events: GameEvent[]) => events.filter((e) => e.type === "lesson").map((e) => String(e.data.lesson));
export const view = (s: GameState) => viewOf(idx, s);

/** Every ledger sums to zero and mirrors the state it shadows (§8.6). */
export function expectLedgerBalanced(s: GameState): void {
  const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
  expect(sum(s.ledger.silver)).toBe(0);
  expect(sum(s.ledger.barley)).toBe(0);
  expect(s.ledger.silver.player).toBe(s.player.silver_grains);
  for (const [k, v] of Object.entries(s.ledger.silver)) if (k.startsWith("person:")) expect(v, k).toBe(s.people[k.slice(7)].savings_grains);
}

/** Wait whole watches (needs topped up first so the body never interferes). */
export function waitW(s: GameState, watches: number): GameState {
  let out = s;
  let left = watches;
  while (left > 0) {
    const n = Math.min(5, left);
    out.player.needs = { satiety: 100, thirst: 100, fatigue: 100 };
    out = act(out, "wait", { watches: n }).state;
    left -= n;
  }
  return out;
}
