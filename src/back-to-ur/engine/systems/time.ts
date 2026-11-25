// System: waiting (docs/engine/README.md §17.4 "Time and body": wait). Stage 1.
// `wait` passes whole watches. Needs, night fatigue and the other body effects belong to the body
// system (stage 2), which hooks the watch boundaries; wait itself only moves time.

import { MOMENTS_PER_WATCH, splitTime } from "../calendar.ts";
import type { Ctx } from "../context.ts";
import { registerAction } from "../registry.ts";
import { advance } from "../time.ts";
import { passWatches } from "./needs.ts";

/** Push time_passed (stamped with the time reached), then advance, so dawn events follow it. */
export function passTime(ctx: Ctx, moments: number, text: string): void {
  const { day, watch } = splitTime(ctx.state.t + moments);
  ctx.events.push({ type: "time_passed", t: { day, watch }, text, data: { moments } });
  advance(ctx, moments);
}

registerAction("time", {
  type: "wait",
  handler(ctx, { watches }) {
    passWatches(ctx, watches, "wait");
  },
  available: (ctx) => ctx.state.combat === null,
});
