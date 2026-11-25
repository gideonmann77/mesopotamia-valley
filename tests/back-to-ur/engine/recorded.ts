// The operator's two recorded sessions of 2026-11-24 (plans/first-day-for-real), replayed on the
// real content as regression fixtures. A recorded action the present rules refuse (an ack of a
// lesson that no longer fires, a step the new rules no longer need) is noted and skipped, so a
// fixture keeps testing what it can after the rules change.
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { loadContent } from "../../../src/back-to-ur/content/loader.ts";
import { ActionRejected, apply, buildIndex, newGame, viewOf } from "../../../src/back-to-ur/engine/index.ts";
import type { GameEvent } from "../../../src/back-to-ur/engine/types/events.ts";
import type { GameState } from "../../../src/back-to-ur/engine/types/state.ts";
import { REAL_CONTENT_DIR } from "../helpers.ts";

export const idx = buildIndex(loadContent(REAL_CONTENT_DIR).content);

export const S1 = "427e3f98daa5773d";
export const S2 = "7a582f6daf4aaf71";

interface Save { seed: number; actions: { type: string; params: Record<string, unknown> }[] }

export function save(id: string): Save {
  return JSON.parse(readFileSync(join(import.meta.dirname, "..", "fixtures", "sessions-2026-11-24", `${id}.json`), "utf8"));
}

export interface Step { i: number; action: { type: string; params: Record<string, unknown> }; events: GameEvent[]; refused?: string; before: GameState; after: GameState }

/** Replay a recorded session up to (not including) action `upTo`; every step's events and states. */
export function replay(id: string, upTo = Infinity, opts: { name?: string } = {}) {
  const s = save(id);
  let { state, events } = newGame(idx, s.seed, opts.name ? { name: opts.name } : {});
  const steps: Step[] = [];
  const opening = events;
  for (let i = 0; i < Math.min(upTo, s.actions.length); i++) {
    const a = s.actions[i];
    const before = state;
    try {
      const r = apply(idx, state, a as never);
      state = r.state;
      steps.push({ i, action: a, events: r.events, before, after: state });
    } catch (e) {
      if (!(e instanceof ActionRejected)) throw e;
      steps.push({ i, action: a, events: [], refused: `${e.code}: ${e.message}`, before, after: state });
    }
  }
  return { state, steps, opening, view: () => viewOf(idx, state) };
}

/** Apply one more action to a state, returning the new state and events (throws on refusal). */
export function act(state: GameState, type: string, params: Record<string, unknown> = {}) {
  return apply(idx, state, { type, params } as never);
}
