// Test harness for the stage-2b systems: the systems-a fixture world, game start, apply and rejection helpers.
import { expect } from "vitest";
import { systemsIndex } from "../../fixtures/systems-a/world.ts";
import { newGame, apply, ActionRejected, viewOf } from "../../../../src/back-to-ur/engine/index.ts";
import type { GameState } from "../../../../src/back-to-ur/engine/types/state.ts";
import type { GameEvent } from "../../../../src/back-to-ur/engine/types/events.ts";
import type { ActionParams, ActionType } from "../../../../src/back-to-ur/engine/types/actions.ts";
import { absoluteTime, type Watch } from "../../../../src/back-to-ur/engine/calendar.ts";

export const idx = systemsIndex();

/** A fresh game, optionally modified (a private copy). */
export function start(seed = 1, mutate?: (s: GameState) => void): GameState {
  const s = structuredClone(newGame(idx, seed).state);
  mutate?.(s);
  return s;
}

/** Put the player somewhere at a time (direct state setup for tests). */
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

export const types = (events: GameEvent[]) => events.map((e) => e.type);
export const lessons = (events: GameEvent[]) => events.filter((e) => e.type === "lesson").map((e) => String(e.data.lesson));
export const view = (s: GameState) => viewOf(idx, s);

/** Every ledger sums to zero and mirrors the state it shadows (§8.6). */
export function expectLedgerBalanced(s: GameState): void {
  const sum = (o: Record<string, number>) => Object.values(o).reduce((a, b) => a + b, 0);
  expect(sum(s.ledger.silver)).toBe(0);
  expect(sum(s.ledger.barley)).toBe(0);
  expect(s.ledger.silver.player).toBe(s.player.silver_grains);
  expect(s.ledger.silver.player_house ?? 0).toBe(s.player.house_silver_grains);
  const barley = s.inventory.filter((l) => l.good === "good.barley").reduce((a, l) => a + l.qty, 0);
  expect(s.ledger.barley.player ?? 0).toBe(barley);
  for (const [k, v] of Object.entries(s.ledger.silver)) {
    if (k.startsWith("person:")) expect(v, k).toBe(s.people[k.slice(7)].savings_grains);
  }
  for (const [k, v] of Object.entries(s.ledger.barley)) {
    if (k.startsWith("person:")) expect(v, k).toBe(s.people[k.slice(7)].barley_sila);
  }
  for (const v of [...Object.values(s.ledger.silver), ...Object.values(s.ledger.barley)]) expect(Number.isSafeInteger(v)).toBe(true);
}
