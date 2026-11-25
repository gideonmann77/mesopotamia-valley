// The context an action handler or hook works in: the content index, a private copy of the state,
// and the list of events being emitted. Also ActionRejected and per-stream randomness.

import type { ContentIndex } from "./content_index.ts";
import { splitTime } from "./calendar.ts";
import { Rng, stream } from "./rng.ts";
import type { RejectionCode } from "./types/actions.ts";
import type { EventType, GameEvent } from "./types/events.ts";
import type { GameState } from "./types/state.ts";

/** Thrown by a handler to reject an action; the dispatcher discards the working copy (§4). */
export class ActionRejected extends Error {
  code: RejectionCode;
  constructor(code: RejectionCode, message: string) {
    super(message);
    this.code = code;
    this.name = "ActionRejected";
  }
}

export interface Ctx {
  idx: ContentIndex;
  /** the working copy; handlers mutate it freely */
  state: GameState;
  events: GameEvent[];
  /** §17.2 a dry run for the here verbs: time moves but no boundary hook runs (no hidden draw is read) */
  dry?: boolean;
}

/** Emit an event stamped with the current day and watch. `data` holds only player-visible ids and numbers. */
export function emit(ctx: Ctx, type: EventType, text: string, data: GameEvent["data"] = {}): void {
  const { day, watch } = splitTime(ctx.state.t);
  ctx.events.push({ type, t: { day, watch }, text, data });
  // a person's quoted words are what he last said to the player (§17.2 here.person.says); narration is not speech
  const who = (data as { person?: unknown }).person;
  const quoted = type === "said" && typeof who === "string" ? /:\s*"([\s\S]*)"\s*$/.exec(text) : null;
  if (quoted) ctx.state.player.heard_from = { person: who as string, text: quoted[1] };
  // §24.6 people_met: his last words to the player, and the people he spoke of
  const met = typeof who === "string" && type === "said" ? ctx.state.town?.people?.[who] : undefined;
  if (met) {
    if (quoted) met.said = quoted[1];
    const about = (data as { about?: unknown }).about;
    if (typeof about === "string" && about !== who && !met.spoke_of.includes(about)) met.spoke_of.push(about);
  }
}

/** A fresh generator for a stream used once (keys per day or per action, §4). */
export function rngFor(ctx: Ctx, key: string): Rng {
  return stream(ctx.state.seed, key);
}

/**
 * The generator for a named stream (§4) that several actions draw from, resumed where this game left it: draws already taken from
 * the stream are skipped (counted in state.rng, as raw u32 outputs), so a stream used across
 * several actions continues rather than repeating. Most keys are per day or per action and are used once.
 */
export function rngResume(ctx: Ctx, key: string): Rng {
  const used = ctx.state.rng[key] ?? 0;
  const r = stream(ctx.state.seed, key);
  for (let i = 0; i < used; i++) r.u32();
  const counting = Object.create(r) as Rng;
  const base = r.u32.bind(r);
  counting.u32 = () => {
    ctx.state.rng[key] = (ctx.state.rng[key] ?? 0) + 1;
    return base();
  };
  return counting;
}

/** Next id for a counter: lot_1, tab_1, ... */
export function nextId(state: GameState, counter: string, prefix = counter): string {
  const n = (state.counters[counter] ?? 0) + 1;
  state.counters[counter] = n;
  return `${prefix}_${n}`;
}
