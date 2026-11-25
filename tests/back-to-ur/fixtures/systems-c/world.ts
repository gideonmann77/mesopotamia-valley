// Fixture builders for stage 2b part 3 (heavens, fortune, rites, rumours, ending, setup, bot).
// These systems are tested on the REAL content (src/back-to-ur/content/data/), which carries every
// remedy, fortune text, rumour, report and spoiler entry the spec names; this file builds scenes on it
// (a player placed at a place, day and watch with full needs) without touching the earlier fixtures.
import { loadContent } from "../../../../src/back-to-ur/content/loader.ts";
import { apply, buildIndex, newGame, ActionRejected, viewOf, type ContentIndex } from "../../../../src/back-to-ur/engine/index.ts";
import { absoluteTime, type Watch } from "../../../../src/back-to-ur/engine/calendar.ts";
import type { Ctx } from "../../../../src/back-to-ur/engine/context.ts";
import type { GameState, Heaven } from "../../../../src/back-to-ur/engine/types/state.ts";
import type { GameEvent } from "../../../../src/back-to-ur/engine/types/events.ts";
import type { ActionParams, ActionType } from "../../../../src/back-to-ur/engine/types/actions.ts";
import { REAL_CONTENT_DIR } from "../../helpers.ts";

let cached: ContentIndex | null = null;
/** The real content index (built once). */
export function realIndex(): ContentIndex {
  cached ??= buildIndex(loadContent(REAL_CONTENT_DIR).content);
  return cached;
}
export const idx = realIndex();

/** A fresh game on the real content, optionally with a forced heaven (§14.5 override, tests only). */
export function start(seed = 1, heaven?: Heaven): GameState {
  return structuredClone(newGame(idx, seed, heaven ? { heaven } : {}).state);
}

/** Place the player at a place (or street of a district) at a day and watch, needs full. */
export function at(s: GameState, where: { place?: string | null; district?: string; day?: number; watch?: Watch }): GameState {
  if (where.place !== undefined) {
    s.player.place = where.place;
    if (where.place) s.player.district = idx.places.get(where.place)!.district;
  }
  if (where.district) s.player.district = where.district;
  if (where.day !== undefined || where.watch !== undefined) {
    const day = where.day ?? Math.floor(s.t / 36);
    s.t = absoluteTime(day, where.watch ?? "dawn", 0);
    s.weather = { day, rain: false, kind: "clear" };
  }
  s.player.needs = { satiety: 100, thirst: 100, fatigue: 100 };
  return s;
}

export const ctxOf = (s: GameState): Ctx => ({ idx, state: s, events: [] });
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
export const view = (s: GameState) => viewOf(idx, s);

/** Give the player carried goods (balanced against the world for barley). */
export function giveGoods(s: GameState, good: string, qty: number, where: "carried" | "house" = "carried"): void {
  const n = (s.counters.lot ?? 0) + 1;
  s.counters.lot = n;
  s.inventory.push({ lot: `lot_${n}`, good, qty, where, acquired_day: Math.floor(s.t / 36) });
  if (good === "good.barley") {
    s.ledger.barley.player = (s.ledger.barley.player ?? 0) + qty;
    s.ledger.barley.world -= qty;
  }
}

/** Sum of every ledger book (must stay zero, §8.6). */
export const ledgerSums = (s: GameState) => [s.ledger.silver, s.ledger.barley].map((b) => Object.values(b).reduce((a, x) => a + x, 0));
