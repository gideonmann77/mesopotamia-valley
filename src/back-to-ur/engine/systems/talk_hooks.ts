// Hooks for the talk topics `news` and `work` (docs/engine/README.md §17.4 talk). They live in a module
// with no imports so that any system may register one without an import cycle through talk.ts.
import type { Ctx } from "../context.ts";

/** Hooks for topic `news` after the player's own deeds (rumours); return true if something was said. */
export const newsHooks: ((ctx: Ctx, person: string) => boolean)[] = [];
/** Hooks for topic `work` (commissions, who would borrow); return true if something was offered or said. */
export const workHooks: ((ctx: Ctx, person: string) => boolean)[] = [];
