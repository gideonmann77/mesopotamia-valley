// Time advance (docs/engine/README.md §5.1–5.2). Every action's cost in moments is applied with
// advance(); each watch and day boundary crossed runs its hooks, in order.

import { MOMENTS_PER_DAY, MOMENTS_PER_WATCH } from "./calendar.ts";
import type { Ctx } from "./context.ts";
import { dawnHookList, watchHookList } from "./registry.ts";

/** Run the dawn hooks (§5.2 order) and then the watch-start hooks. */
export function runDawn(ctx: Ctx): void {
  for (const h of dawnHookList()) h.run(ctx);
  for (const h of watchHookList()) h.run(ctx);
}

export function runWatchStart(ctx: Ctx): void {
  for (const h of watchHookList()) h.run(ctx);
}

/** Advance time by `moments`, running hooks at each boundary crossed. Stops early if the game leaves play. */
export function advance(ctx: Ctx, moments: number): void {
  if (!Number.isSafeInteger(moments) || moments < 0) throw new Error(`advance: bad moments ${moments}`);
  const target = ctx.state.t + moments;
  if (ctx.dry) { ctx.state.t = target; return; }
  while (ctx.state.t < target) {
    const next = (Math.floor(ctx.state.t / MOMENTS_PER_WATCH) + 1) * MOMENTS_PER_WATCH;
    if (next > target) {
      ctx.state.t = target;
      break;
    }
    ctx.state.t = next;
    if (next % MOMENTS_PER_DAY === 0) runDawn(ctx);
    else runWatchStart(ctx);
    if (ctx.state.phase !== "play") break;
  }
}

/** Moments until the next dawn. */
export const momentsToDawn = (t: number) => MOMENTS_PER_DAY - (t % MOMENTS_PER_DAY);
