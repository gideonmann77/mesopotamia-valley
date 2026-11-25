// apply(state, action) (docs/engine/README.md §4, §17.4). Order of checks:
// unknown_action → game_over / wrong_phase → bad_params → detained / in_combat → handler.
// (`stale` is checked by the server against expect_seq before apply is called.)
// A rejection throws ActionRejected and leaves the input state untouched: the handler works on a copy.

import type { ContentIndex } from "./content_index.ts";
import { ActionRejected, type Ctx } from "./context.ts";
import { fireTrigger } from "./lessons.ts";
import { checkParams } from "./params.ts";
import { actionDef, afterActionList } from "./registry.ts";
import { ACTION_TYPES, DETAINED_ACTIONS, FLIGHT_ACTIONS, GRIEVOUS_ACTIONS, type ActionType, type RawAction } from "./types/actions.ts";
import type { GameEvent } from "./types/events.ts";
import type { GameState } from "./types/state.ts";

const KNOWN = new Set<string>(ACTION_TYPES);

/** Phase and situation gates shared by apply and actions_available. Returns a rejection or null. */
export function gate(state: GameState, type: ActionType): ActionRejected | null {
  if (state.phase === "ended") return new ActionRejected("game_over", "the game is over");
  const flightAction = FLIGHT_ACTIONS.includes(type);
  if (state.phase === "flight" && !flightAction) return new ActionRejected("wrong_phase", `${type} is not possible during the flight`);
  if (state.phase === "play" && flightAction && type !== "ack_lesson") return new ActionRejected("wrong_phase", `${type} is only possible during the flight`);
  if (state.player.detained && !DETAINED_ACTIONS.includes(type)) return new ActionRejected("detained", "you are detained");
  if (state.combat && state.combat.outcome === "ongoing" && type !== "stance" && type !== "ack_lesson") {
    return new ActionRejected("in_combat", "in combat only a stance is possible");
  }
  // §7.5: a grievous condition allows only rest, wait, sleep, talk, rite, seek_healer (no code is specified; `refused`)
  if (state.player.conditions.some((c) => c.kind === "grievous") && !GRIEVOUS_ACTIONS.includes(type)) {
    return new ActionRejected("refused", "you are too badly hurt for that");
  }
  return null;
}

/** The lesson trigger a rejection is the occasion of (§16), or null. */
function refusalTrigger(idx: ContentIndex, state: GameState, type: ActionType, params: Record<string, unknown>, code: string): string | null {
  // §16: a trade is never a refused attempt; an overloaded purchase is said plainly and refused
  if (code === "overloaded") return type === "buy" || type === "sell" ? null : "first_overloaded";
  if (type === "enter" && code === "closed" && idx.places.get(String(params.place))?.kind === "house" && params.place !== state.player.home) return "first_search_attempt";
  return null;
}

export function apply(idx: ContentIndex, state: GameState, action: RawAction, opts: { dry?: boolean } = {}): { state: GameState; events: GameEvent[] } {
  if (!action || typeof action.type !== "string" || !KNOWN.has(action.type)) {
    throw new ActionRejected("unknown_action", `unknown action ${JSON.stringify(action?.type)}`);
  }
  const type = action.type as ActionType;
  if (state.phase === "ended") throw new ActionRejected("game_over", "the game is over");
  const bad = checkParams(type, action.params);
  if (bad) throw new ActionRejected("bad_params", bad);
  const g = gate(state, type);
  if (g) throw g;
  let ctx: Ctx = { idx, state: structuredClone(state), events: [], dry: opts.dry };
  const params = (action.params ?? {}) as Record<string, unknown>;
  // §17.2 a dry run (the here verbs) only asks whether the action would be taken and what it costs
  if (opts.dry) { actionDef(type).handler(ctx, params as never); return { state: ctx.state, events: ctx.events }; }
  try {
    actionDef(type).handler(ctx, params as never);
  } catch (e) {
    // §4, §16: a refusal that is the occasion of a lesson not yet fired is a refused attempt:
    // the world is unchanged and no time passes, but the trigger fires (its `lesson` event says why)
    const trigger = e instanceof ActionRejected ? refusalTrigger(idx, state, type, params, e.code) : null;
    if (!trigger || state.lessons.fired.includes(trigger)) throw e;
    ctx = { idx, state: structuredClone(state), events: [] };
    fireTrigger(ctx, trigger);
  }
  for (const h of afterActionList()) h.run(ctx, type, params, state);
  ctx.state.seq += 1;
  ctx.state.last_action = { type, seq: ctx.state.seq };
  return { state: ctx.state, events: ctx.events };
}
